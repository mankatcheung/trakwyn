import type { ICache, StampedeOptions } from '#src/infrastructure/cache/ICache.js';
import { txStorage } from '#src/infrastructure/db/transactionContext.js';

interface Deps {
  inner: ICache;
}

/**
 * Reads skip the cache while a database transaction is open (JEF-706).
 *
 * Production's cache is Redis over the network, so a read inside a transaction
 * holds its connection and row locks for as long as Redis takes to answer or
 * to give up. It could also cache what the transaction itself wrote and then
 * rolled back. Evictions pass through: callers already defer theirs with
 * `runAfterCommit`.
 */
export class TransactionAwareCache implements ICache {
  private readonly inner: ICache;

  constructor({ inner }: Deps) {
    this.inner = inner;
  }

  getOrSet<T>(
    key: string,
    fetch: () => Promise<T>,
    ttlMs?: number,
    stampede?: StampedeOptions,
  ): Promise<T> {
    return txStorage.getStore() ? fetch() : this.inner.getOrSet(key, fetch, ttlMs, stampede);
  }

  delete(key: string): Promise<void> {
    return this.inner.delete(key);
  }

  deleteByPrefix(prefix: string): Promise<void> {
    return this.inner.deleteByPrefix(prefix);
  }
}
