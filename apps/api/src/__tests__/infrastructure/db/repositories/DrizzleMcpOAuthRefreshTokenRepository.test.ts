import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { user } from '#src/infrastructure/db/schema.js';
import { DrizzleMcpOAuthRefreshTokenRepository } from '#src/infrastructure/db/repositories/DrizzleMcpOAuthRefreshTokenRepository.js';

const hashOf = (seed: string) => createHash('sha256').update(seed).digest('hex');

describe('DrizzleMcpOAuthRefreshTokenRepository', () => {
  let db: TestDb;
  let repository: DrizzleMcpOAuthRefreshTokenRepository;

  beforeEach(async () => {
    db = await createTestDb();
    repository = new DrizzleMcpOAuthRefreshTokenRepository({ db: db.db });
    await db.db.insert(user).values([
      { id: 'user-1', email: 'a@example.com', passwordHash: 'hash' },
      { id: 'user-2', email: 'b@example.com', passwordHash: 'hash' },
    ]);
  });

  afterEach(() => db.cleanup());

  const create = (id: string, userId: string, familyId: string) =>
    repository.create({
      id,
      tokenHash: hashOf(id),
      familyId,
      clientId: 'client-1',
      userId,
      scope: 'read',
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
    });

  it('revokes every live refresh token of one user across grants (JEF-747)', async () => {
    await create('rt-1', 'user-1', 'grant-1');
    await create('rt-2', 'user-1', 'grant-2');
    await create('rt-3', 'user-2', 'grant-3');
    const earlier = new Date('2026-08-19T10:00:00.000Z');
    await repository.revokeFamily('grant-2', earlier);

    const later = new Date('2026-08-19T12:00:00.000Z');
    await repository.revokeAllForUser('user-1', later);

    const [first, second, other] = await Promise.all(
      ['rt-1', 'rt-2', 'rt-3'].map((id) => repository.findByTokenHash(hashOf(id))),
    );
    expect(first?.revokedAt).toEqual(later);
    // Already revoked: keeps its original timestamp.
    expect(second?.revokedAt).toEqual(earlier);
    expect(other?.revokedAt).toBeNull();
  });
});
