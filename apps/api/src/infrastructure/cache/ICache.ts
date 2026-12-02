/** Sized to a slow fetch; without them the defaults suit a database read. */
export interface StampedeOptions {
  /** How long the populate-lock lasts if its holder never releases it. */
  lockTtlMs?: number;
  /**
   * How long a concurrent miss waits for the lock holder before fetching
   * itself. Not a limit on joining a call already in progress on the same
   * instance, which lasts as long as that call does.
   */
  maxWaitMs?: number;
}

/**
 * Cache-aside port implemented by both MemoryCache (per-instance, dev/test)
 * and RedisCache (shared across instances, production — see JEF-127).
 *
 * There's a single read primitive, `getOrSet`, rather than separate
 * `get`/`set` methods: every read-through call site in this codebase always
 * follows a miss with a set of the same fetched value, and folding that into
 * one method is what lets an implementation guard against cache stampedes
 * (only one caller actually invokes `fetch` on a miss; concurrent callers
 * for the same key wait for its result instead of all hitting the DB).
 *
 * How long a caller waits is only right for a fetch of about that length, so
 * a slow one passes its own `StampedeOptions` (JEF-709).
 */
export interface ICache {
  getOrSet<T>(
    key: string,
    fetch: () => Promise<T>,
    ttlMs?: number,
    stampede?: StampedeOptions,
  ): Promise<T>;
  delete(key: string): Promise<void>;
  deleteByPrefix(prefix: string): Promise<void>;
}
