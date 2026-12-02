import type { ICache, StampedeOptions } from './ICache.js';

interface Deps {
  inner: ICache;
}

/**
 * Concurrent `getOrSet` calls for one key on this instance share one call to
 * the inner cache (JEF-710). In front of RedisCache that returns the value as
 * soon as it is ready instead of every caller polling Redis for it, and keeps
 * one fetch per key while Redis is down. Other instances are not covered: that
 * is RedisCache's lock. MemoryCache already does this itself.
 *
 * A caller that joined a call that then fails runs its own `fetch` instead of
 * receiving that error: a fetch can depend on who asked (a posting parse uses
 * the requesting user's AI key), and one user's failure is not another's.
 *
 * Entries are keyed on the cache key alone, since callers that share a key
 * agree on the TTL and stampede budget.
 *
 * A joiner waits as long as the shared call takes, as with MemoryCache:
 * `maxWaitMs` bounds only the wait for another instance's lock. So a call that
 * never settles holds its key here until the key is evicted, and what `fetch`
 * calls needs its own timeout.
 */
export class CoalescingCache implements ICache {
  private readonly inner: ICache;
  private readonly inFlight = new Map<string, Promise<unknown>>();

  constructor({ inner }: Deps) {
    this.inner = inner;
  }

  async getOrSet<T>(
    key: string,
    fetch: () => Promise<T>,
    ttlMs?: number,
    stampede?: StampedeOptions,
  ): Promise<T> {
    const call = () => this.inner.getOrSet(key, fetch, ttlMs, stampede);

    const joined = this.inFlight.get(key) as Promise<T> | undefined;
    // The retry is not coalesced: each joiner's own fetch may succeed or fail.
    if (joined) return joined.catch(call);

    const started: Promise<T> = call().finally(() => {
      // An eviction may have replaced this entry with a newer call's.
      if (this.inFlight.get(key) === started) this.inFlight.delete(key);
    });
    this.inFlight.set(key, started);
    return started;
  }

  async delete(key: string): Promise<void> {
    await this.evicting(
      (candidate) => candidate === key,
      () => this.inner.delete(key),
    );
  }

  async deleteByPrefix(prefix: string): Promise<void> {
    await this.evicting(
      (candidate) => candidate.startsWith(prefix),
      () => this.inner.deleteByPrefix(prefix),
    );
  }

  /**
   * Drops matching entries so a later caller does not join a call that may
   * have read the old value: once before the eviction, and again after it for
   * calls that started while it was still on its way.
   */
  private async evicting(
    matches: (key: string) => boolean,
    evict: () => Promise<void>,
  ): Promise<void> {
    const drop = () => {
      for (const key of this.inFlight.keys()) {
        if (matches(key)) this.inFlight.delete(key);
      }
    };

    drop();
    try {
      await evict();
    } finally {
      drop();
    }
  }
}
