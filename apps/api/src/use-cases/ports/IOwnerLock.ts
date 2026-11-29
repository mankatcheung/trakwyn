/**
 * Serialises the writers that count an owner's rows and then insert one
 * against a cap (JEF-704). Without it, parallel creates all pass the count and
 * all insert, so a script can go well past `CONTENT_LIMITS`.
 *
 * Call it first inside `runInTransaction`, then count, check and insert in the
 * same callback: the lock is held until that transaction ends, so the next
 * writer for the same owner counts only after this one has committed. The
 * count must come from the database (a `count*` method), never a cached list,
 * or the lock protects nothing.
 */
export interface IOwnerLock {
  /** Locks the user's row, for caps counted per user. */
  lockUser(userId: string): Promise<void>;
  /** Locks the application's row, for caps counted per application. */
  lockApplication(applicationId: string): Promise<void>;
}
