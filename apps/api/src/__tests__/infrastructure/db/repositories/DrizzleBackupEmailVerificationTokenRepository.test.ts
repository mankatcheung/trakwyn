import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { DrizzleBackupEmailVerificationTokenRepository } from '#src/infrastructure/db/repositories/DrizzleBackupEmailVerificationTokenRepository.js';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { user, backupEmailVerificationToken } from '#src/infrastructure/db/schema.js';

describe('DrizzleBackupEmailVerificationTokenRepository', () => {
  let db: TestDb;
  let repo: DrizzleBackupEmailVerificationTokenRepository;

  beforeAll(async () => {
    db = await createTestDb();
    repo = new DrizzleBackupEmailVerificationTokenRepository({ db: db.db });
  });

  afterAll(() => db.cleanup());

  beforeEach(async () => {
    await db.db.delete(backupEmailVerificationToken);
    await db.db.delete(user);
    await db.db.insert(user).values({ id: 'user-1', email: 'a@b.com', passwordHash: 'hashed' });
    await repo.create({
      id: 'backup-1',
      userId: 'user-1',
      tokenHash: 'hash-1',
      newBackupEmail: 'backup@b.com',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
  });

  describe('markUsed', () => {
    it('sets usedAt and returns true the first time', async () => {
      expect(await repo.markUsed('backup-1')).toBe(true);

      const found = await repo.findByTokenHash('hash-1');
      expect(found?.usedAt).toBeInstanceOf(Date);
    });

    it('returns false and keeps the first usedAt once the token is spent', async () => {
      await repo.markUsed('backup-1');
      const firstUsedAt = (await repo.findByTokenHash('hash-1'))?.usedAt;

      expect(await repo.markUsed('backup-1')).toBe(false);
      expect((await repo.findByTokenHash('hash-1'))?.usedAt).toEqual(firstUsedAt);
    });

    it('returns false for an unknown id', async () => {
      expect(await repo.markUsed('missing')).toBe(false);
    });
  });
});
