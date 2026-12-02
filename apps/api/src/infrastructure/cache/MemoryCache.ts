import { CACHE } from '#src/infrastructure/config/constants.js';
import type { ICache } from './ICache.js';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Per-process, in-memory implementation of ICache. Used for local dev and
 * tests. Not coherent across multiple processes/instances — that's what
 * RedisCache is for in production (see JEF-127).
 */
export class MemoryCache implements ICache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  // Single-flight: concurrent getOrSet calls for the same key on a miss
  // share one in-flight fetch instead of each hitting the DB. In production
  // CoalescingCache does this in front of RedisCache, whose lock covers other
  // instances; MemoryCache has it built in and is not wrapped (JEF-710).
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(ttlMs: number = CACHE.DEFAULT_TTL_MS, maxEntries: number = CACHE.MEMORY_MAX_ENTRIES) {
    if (!Number.isInteger(maxEntries) || maxEntries < 1) {
      throw new Error('maxEntries must be a positive integer');
    }
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  async getOrSet<T>(key: string, fetch: () => Promise<T>, ttlMs = this.ttlMs): Promise<T> {
    const entry = this.store.get(key);
    if (entry) {
      if (Date.now() <= entry.expiresAt) {
        // LRU touch: re-insert so this key counts as most-recently-used and
        // is the last candidate for eviction (JEF-130).
        this.store.delete(key);
        this.store.set(key, entry);
        return entry.value as T;
      }
      this.store.delete(key);
    }

    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    const promise = fetch()
      .then((value) => {
        this.set(key, { value, expiresAt: Date.now() + ttlMs });
        return value;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });
    this.inFlight.set(key, promise);
    return promise;
  }

  private set(key: string, entry: CacheEntry<unknown>): void {
    this.store.set(key, entry);
    this.evictIfOverCapacity();
  }

  private evictIfOverCapacity(): void {
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest === undefined) break;
      this.store.delete(oldest);
    }
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  /** Removes all entries whose key starts with the given prefix. */
  async deleteByPrefix(prefix: string): Promise<void> {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) this.store.delete(key);
    }
  }

  /** Test-only convenience — not part of ICache (Redis has no cheap equivalent). */
  clear(): void {
    this.store.clear();
  }

  /** Test-only convenience — not part of ICache (Redis has no cheap equivalent). */
  get size(): number {
    return this.store.size;
  }
}
