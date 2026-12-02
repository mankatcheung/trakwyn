import { describe, expect, it, vi } from 'vitest';
import type { ICache } from '#src/infrastructure/cache/ICache.js';
import { TransactionAwareCache } from '#src/infrastructure/cache/TransactionAwareCache.js';
import type { DrizzleTransaction } from '#src/infrastructure/db/client.js';
import { txStorage } from '#src/infrastructure/db/transactionContext.js';

/** The cache only asks whether a transaction is ambient, never what it is. */
const inTransaction = <T>(fn: () => Promise<T>): Promise<T> =>
  txStorage.run({} as DrizzleTransaction, fn);

function makeCache() {
  const inner = {
    getOrSet: vi.fn().mockResolvedValue('cached'),
    delete: vi.fn().mockResolvedValue(undefined),
    deleteByPrefix: vi.fn().mockResolvedValue(undefined),
  } satisfies ICache;
  return { inner, cache: new TransactionAwareCache({ inner }) };
}

describe('TransactionAwareCache (JEF-706)', () => {
  it('reads through the inner cache outside a transaction, with the same TTL and stampede budget', async () => {
    const { inner, cache } = makeCache();
    const fetch = vi.fn().mockResolvedValue('from-db');

    const stampede = { lockTtlMs: 2000, maxWaitMs: 1500 };

    await expect(cache.getOrSet('key', fetch, 1000, stampede)).resolves.toBe('cached');

    expect(inner.getOrSet).toHaveBeenCalledWith('key', fetch, 1000, stampede);
  });

  it('goes straight to the source inside a transaction', async () => {
    const { inner, cache } = makeCache();

    await expect(inTransaction(() => cache.getOrSet('key', async () => 'from-db'))).resolves.toBe(
      'from-db',
    );

    expect(inner.getOrSet).not.toHaveBeenCalled();
  });

  it('passes evictions through, inside a transaction or not', async () => {
    const { inner, cache } = makeCache();

    await cache.delete('a');
    await inTransaction(() => cache.deleteByPrefix('b'));

    expect(inner.delete).toHaveBeenCalledWith('a');
    expect(inner.deleteByPrefix).toHaveBeenCalledWith('b');
  });
});
