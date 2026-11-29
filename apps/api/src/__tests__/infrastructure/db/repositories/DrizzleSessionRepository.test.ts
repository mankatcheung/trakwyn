import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { DrizzleSessionRepository } from '#src/infrastructure/db/repositories/DrizzleSessionRepository.js';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { eq } from 'drizzle-orm';
import { user, session } from '#src/infrastructure/db/schema.js';

describe('DrizzleSessionRepository', () => {
  let db: TestDb;
  let repo: DrizzleSessionRepository;

  beforeAll(async () => {
    db = await createTestDb();
    repo = new DrizzleSessionRepository({ db: db.db });
  });

  afterAll(() => db.cleanup());

  beforeEach(async () => {
    await db.db.delete(session);
    await db.db.delete(user);
    await db.db.insert(user).values({ id: 'user-1', email: 'a@b.com', passwordHash: 'hashed' });
  });

  const futureExpiry = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  describe('create', () => {
    it('persists a session and returns the entity', async () => {
      const expiresAt = futureExpiry();
      const s = await repo.create({
        id: 'session-1',
        userId: 'user-1',
        userAgent: 'Mozilla/5.0',
        ipAddress: '10.0.0.1',
        deviceLabel: null,
        location: null,
        expiresAt,
        currentRefreshTokenId: 'refresh-token-1',
      });

      expect(s.id).toBe('session-1');
      expect(s.userId).toBe('user-1');
      expect(s.userAgent).toBe('Mozilla/5.0');
      expect(s.ipAddress).toBe('10.0.0.1');
      expect(s.expiresAt).toEqual(expiresAt);
      expect(s.revokedAt).toBeNull();
      expect(s.createdAt).toBeInstanceOf(Date);
      expect(s.lastUsedAt).toBeInstanceOf(Date);
    });
  });

  describe('findById / findByIdAndUserId', () => {
    it('returns the session when it exists', async () => {
      await repo.create({
        id: 'session-1',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });

      expect((await repo.findById('session-1'))?.id).toBe('session-1');
      expect((await repo.findByIdAndUserId('session-1', 'user-1'))?.id).toBe('session-1');
    });

    it('returns null when the session belongs to a different user', async () => {
      await repo.create({
        id: 'session-1',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });

      expect(await repo.findByIdAndUserId('session-1', 'someone-else')).toBeNull();
    });

    it('returns null when the session does not exist', async () => {
      expect(await repo.findById('missing')).toBeNull();
    });
  });

  describe('findActiveByUserId', () => {
    it('excludes revoked sessions', async () => {
      await repo.create({
        id: 'active',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });
      await repo.create({
        id: 'revoked',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });
      await repo.revoke('revoked');

      const active = await repo.findActiveByUserId('user-1');

      expect(active.map((s) => s.id)).toEqual(['active']);
    });

    it('excludes expired sessions', async () => {
      await repo.create({
        id: 'expired',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: new Date(Date.now() - 1000),
        currentRefreshTokenId: 'refresh-token-1',
      });

      const active = await repo.findActiveByUserId('user-1');

      expect(active).toHaveLength(0);
    });

    it('does not return sessions belonging to other users', async () => {
      await db.db.insert(user).values({ id: 'user-2', email: 'c@d.com', passwordHash: 'hashed' });
      await repo.create({
        id: 'other-user-session',
        userId: 'user-2',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });

      expect(await repo.findActiveByUserId('user-1')).toHaveLength(0);
    });
  });

  describe('touch', () => {
    it('updates lastUsedAt and expiresAt', async () => {
      await repo.create({
        id: 'session-1',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });
      const newExpiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

      await repo.touch('session-1', newExpiresAt);

      const updated = await repo.findById('session-1');
      expect(updated?.expiresAt).toEqual(newExpiresAt);
    });
  });

  describe('rotateRefreshToken', () => {
    it('updates the current/previous token ids, rotation timestamp, and expiresAt', async () => {
      await repo.create({
        id: 'session-1',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });
      const newExpiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      const previousRotatedAt = new Date();

      const rotated = await repo.rotateRefreshToken('session-1', {
        expectedCurrentRefreshTokenId: 'refresh-token-1',
        currentRefreshTokenId: 'refresh-token-2',
        previousRefreshTokenId: 'refresh-token-1',
        previousRotatedAt,
        expiresAt: newExpiresAt,
      });

      expect(rotated).toBe(true);
      const updated = await repo.findById('session-1');
      expect(updated?.currentRefreshTokenId).toBe('refresh-token-2');
      expect(updated?.previousRefreshTokenId).toBe('refresh-token-1');
      expect(updated?.previousRotatedAt).toEqual(previousRotatedAt);
      expect(updated?.expiresAt).toEqual(newExpiresAt);
    });

    it('returns false and changes nothing when the expected current token id is stale', async () => {
      await repo.create({
        id: 'session-1',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });
      const firstRotatedAt = new Date();
      const firstExpiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      // Two refreshes both read refresh-token-1; the first one wins.
      await repo.rotateRefreshToken('session-1', {
        expectedCurrentRefreshTokenId: 'refresh-token-1',
        currentRefreshTokenId: 'winner-token',
        previousRefreshTokenId: 'refresh-token-1',
        previousRotatedAt: firstRotatedAt,
        expiresAt: firstExpiresAt,
      });
      const before = await repo.findById('session-1');

      const rotated = await repo.rotateRefreshToken('session-1', {
        expectedCurrentRefreshTokenId: 'refresh-token-1',
        currentRefreshTokenId: 'loser-token',
        previousRefreshTokenId: 'refresh-token-1',
        previousRotatedAt: new Date(Date.now() + 1000),
        expiresAt: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
      });

      expect(rotated).toBe(false);
      expect(await repo.findById('session-1')).toEqual(before);
      expect(before?.currentRefreshTokenId).toBe('winner-token');
    });

    it('matches a null current token id for a legacy session, and only once', async () => {
      await repo.create({
        id: 'session-1',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });
      await db.db
        .update(session)
        .set({ currentRefreshTokenId: null })
        .where(eq(session.id, 'session-1'));
      const data = {
        expectedCurrentRefreshTokenId: null,
        previousRefreshTokenId: 'legacy-jti',
        previousRotatedAt: new Date(),
        expiresAt: futureExpiry(),
      };

      const first = await repo.rotateRefreshToken('session-1', {
        ...data,
        currentRefreshTokenId: 'adopted-token',
      });
      const second = await repo.rotateRefreshToken('session-1', {
        ...data,
        currentRefreshTokenId: 'other-token',
      });

      expect(first).toBe(true);
      expect(second).toBe(false);
      expect((await repo.findById('session-1'))?.currentRefreshTokenId).toBe('adopted-token');
    });
  });

  describe('revoke', () => {
    it('sets revokedAt', async () => {
      await repo.create({
        id: 'session-1',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });

      await repo.revoke('session-1');

      const updated = await repo.findById('session-1');
      expect(updated?.revokedAt).toBeInstanceOf(Date);
    });
  });

  describe('revokeAllForUserExcept', () => {
    it('revokes all sessions for the user except the given one', async () => {
      await repo.create({
        id: 'keep',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });
      await repo.create({
        id: 'revoke-me',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });

      await repo.revokeAllForUserExcept('user-1', 'keep');

      const active = await repo.findActiveByUserId('user-1');
      expect(active.map((s) => s.id)).toEqual(['keep']);
    });

    it('does not affect sessions belonging to other users', async () => {
      await db.db.insert(user).values({ id: 'user-2', email: 'c@d.com', passwordHash: 'hashed' });
      await repo.create({
        id: 'mine',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });
      await repo.create({
        id: 'theirs',
        userId: 'user-2',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });

      await repo.revokeAllForUserExcept('user-1', 'mine');

      expect(await repo.findActiveByUserId('user-2')).toHaveLength(1);
    });
  });

  describe('revokeAllForUser', () => {
    it('revokes every session for the user, including the most recently used one', async () => {
      await repo.create({
        id: 'session-a',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });
      await repo.create({
        id: 'session-b',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });

      await repo.revokeAllForUser('user-1');

      expect(await repo.findActiveByUserId('user-1')).toHaveLength(0);
    });

    it('does not affect sessions belonging to other users', async () => {
      await db.db.insert(user).values({ id: 'user-2', email: 'c@d.com', passwordHash: 'hashed' });
      await repo.create({
        id: 'mine',
        userId: 'user-1',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });
      await repo.create({
        id: 'theirs',
        userId: 'user-2',
        userAgent: null,
        ipAddress: null,
        deviceLabel: null,
        location: null,
        expiresAt: futureExpiry(),
        currentRefreshTokenId: 'refresh-token-1',
      });

      await repo.revokeAllForUser('user-1');

      expect(await repo.findActiveByUserId('user-2')).toHaveLength(1);
    });
  });
});
