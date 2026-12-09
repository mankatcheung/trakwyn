import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { user } from '#src/infrastructure/db/schema.js';
import { DrizzleMcpOAuthClientRepository } from '#src/infrastructure/db/repositories/DrizzleMcpOAuthClientRepository.js';
import { DrizzleMcpOAuthAuthorizationCodeRepository } from '#src/infrastructure/db/repositories/DrizzleMcpOAuthAuthorizationCodeRepository.js';

const hashOf = (seed: string) => createHash('sha256').update(seed).digest('hex');
const HOUR_MS = 60 * 60 * 1000;

describe('DrizzleMcpOAuthAuthorizationCodeRepository.expirePendingForUser (JEF-747)', () => {
  let db: TestDb;
  let repository: DrizzleMcpOAuthAuthorizationCodeRepository;

  beforeEach(async () => {
    db = await createTestDb();
    repository = new DrizzleMcpOAuthAuthorizationCodeRepository({ db: db.db });
    await db.db.insert(user).values([
      { id: 'user-1', email: 'a@example.com', passwordHash: 'hash' },
      { id: 'user-2', email: 'b@example.com', passwordHash: 'hash' },
    ]);
    await new DrizzleMcpOAuthClientRepository({ db: db.db }).create({
      id: 'client-1',
      name: 'test client',
      redirectUris: ['https://client.example/cb'],
    });
  });

  afterEach(() => db.cleanup());

  const create = (id: string, userId: string, expiresAt = new Date(Date.now() + HOUR_MS)) =>
    repository.create({
      id,
      codeHash: hashOf(id),
      familyId: `family-${id}`,
      clientId: 'client-1',
      userId,
      redirectUri: 'https://client.example/cb',
      scope: 'read',
      codeChallenge: 'challenge',
      codeChallengeMethod: 'S256',
      expiresAt,
    });

  it("expires the user's pending codes at now, and leaves them unconsumed", async () => {
    await create('code-1', 'user-1');
    const now = new Date();

    await repository.expirePendingForUser('user-1', now);

    const code = await repository.findByCodeHash(hashOf('code-1'));
    expect(code?.expiresAt.getTime()).toBe(now.getTime());
    expect(code?.consumedAt).toBeNull();
  });

  it("leaves another user's codes, consumed codes and already-expired codes alone", async () => {
    const otherExpiry = new Date(Date.now() + HOUR_MS);
    await create('other', 'user-2', otherExpiry);
    await create('used', 'user-1');
    const consumedAt = new Date();
    await repository.consume('used', consumedAt);
    const pastExpiry = new Date(Date.now() - HOUR_MS);
    await create('old', 'user-1', pastExpiry);

    await repository.expirePendingForUser('user-1', new Date());

    expect((await repository.findByCodeHash(hashOf('other')))?.expiresAt.getTime()).toBe(
      otherExpiry.getTime(),
    );
    expect((await repository.findByCodeHash(hashOf('used')))?.consumedAt?.getTime()).toBe(
      consumedAt.getTime(),
    );
    expect((await repository.findByCodeHash(hashOf('old')))?.expiresAt.getTime()).toBe(
      pastExpiry.getTime(),
    );
  });
});
