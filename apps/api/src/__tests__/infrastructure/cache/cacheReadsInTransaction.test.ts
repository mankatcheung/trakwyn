import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { MemoryCache } from '#src/infrastructure/cache/MemoryCache.js';
import { TransactionAwareCache } from '#src/infrastructure/cache/TransactionAwareCache.js';
import { DrizzleTransactionManager } from '#src/infrastructure/db/DrizzleTransactionManager.js';
import { CachedUserRepository } from '#src/infrastructure/db/repositories/CachedUserRepository.js';
import { DrizzleUserRepository } from '#src/infrastructure/db/repositories/DrizzleUserRepository.js';

/**
 * JEF-706: a cached repository read inside a real transaction neither calls the
 * cache (production's is Redis, over the network) nor writes into it, so a
 * rollback cannot leave an uncommitted row cached.
 */
describe('cached reads inside a transaction (JEF-706)', () => {
  let testDb: TestDb;
  let transactions: DrizzleTransactionManager;

  beforeAll(async () => {
    testDb = await createTestDb();
    transactions = new DrizzleTransactionManager({ db: testDb.db });
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  async function setUp(id: string) {
    const inner = new MemoryCache();
    const reads = vi.spyOn(inner, 'getOrSet');
    const drizzleUserRepository = new DrizzleUserRepository({ db: testDb.db });
    await drizzleUserRepository.create({ id, email: `${id}@example.com`, name: 'Before' });
    const users = new CachedUserRepository({
      drizzleUserRepository,
      cache: new TransactionAwareCache({ inner }),
    });
    return { users, reads };
  }

  it('returns the database row without touching the cache', async () => {
    const { users, reads } = await setUp('reader');

    const found = await transactions.run(() => users.findById('reader'));

    expect(found?.name).toBe('Before');
    expect(reads).not.toHaveBeenCalled();
  });

  it('caches nothing from a transaction that rolls back', async () => {
    const { users } = await setUp('rolled-back');

    await expect(
      transactions.run(async () => {
        await users.update('rolled-back', { name: 'Never committed' });
        expect((await users.findById('rolled-back'))?.name).toBe('Never committed');
        throw new Error('simulated failure');
      }),
    ).rejects.toThrow('simulated failure');

    expect((await users.findById('rolled-back'))?.name).toBe('Before');
  });

  it('caches reads outside a transaction as before', async () => {
    const { users, reads } = await setUp('outside');

    await users.findById('outside');

    expect(reads).toHaveBeenCalledTimes(1);
  });
});
