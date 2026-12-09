import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { user } from '#src/infrastructure/db/schema.js';
import { DrizzlePushSubscriptionRepository } from '#src/infrastructure/db/repositories/DrizzlePushSubscriptionRepository.js';

describe('DrizzlePushSubscriptionRepository', () => {
  let db: TestDb;
  let repository: DrizzlePushSubscriptionRepository;

  beforeEach(async () => {
    db = await createTestDb();
    repository = new DrizzlePushSubscriptionRepository({
      db: db.db,
      generateId: () => 'generated',
    });
    await db.db.insert(user).values([
      { id: 'user-1', email: 'a@example.com', passwordHash: 'hash' },
      { id: 'user-2', email: 'b@example.com', passwordHash: 'hash' },
    ]);
  });

  afterEach(() => db.cleanup());

  const subscribe = (id: string, userId: string, endpoint: string) =>
    repository.upsert({ id, userId, provider: 'web', endpoint, p256dh: 'k', auth: 'a' });

  it("deletes the caller's own subscription by endpoint (JEF-749)", async () => {
    await subscribe('sub-1', 'user-1', 'https://push.example.com/one');

    await repository.deleteByUserIdAndEndpoint('user-1', 'https://push.example.com/one');

    expect(await repository.findByUserId('user-1')).toHaveLength(0);
  });

  it("leaves another user's subscription alone, even for the same endpoint", async () => {
    await subscribe('sub-1', 'user-1', 'https://push.example.com/one');

    await repository.deleteByUserIdAndEndpoint('user-2', 'https://push.example.com/one');

    expect(await repository.findByUserId('user-1')).toHaveLength(1);
  });
});
