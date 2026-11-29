import type { IOwnerLock } from '#src/use-cases/ports/IOwnerLock.js';
import type { ITransactionManager } from '#src/use-cases/ports/ITransactionManager.js';
import { runInTransaction } from '#src/use-cases/runInTransaction.js';

/**
 * What a capped create needs to count and insert atomically (JEF-704). Both
 * are optional, like `transactionManager` elsewhere, so mock-repository unit
 * tests need neither; DI always provides both.
 */
export interface OwnerLockDeps {
  transactionManager?: ITransactionManager;
  ownerLock?: IOwnerLock;
}

/**
 * Runs `fn` in a transaction that first locks the user's row, so the count
 * and the insert inside `fn` cannot interleave with another create for the
 * same user. `fn` must count through a `count*` repository method, not a
 * cached list.
 */
export function withUserLock<T>(
  deps: OwnerLockDeps,
  userId: string,
  fn: () => Promise<T>,
): Promise<T> {
  return runInTransaction(deps.transactionManager, async () => {
    await deps.ownerLock?.lockUser(userId);
    return fn();
  });
}

/** `withUserLock` for caps counted per application. */
export function withApplicationLock<T>(
  deps: OwnerLockDeps,
  applicationId: string,
  fn: () => Promise<T>,
): Promise<T> {
  return runInTransaction(deps.transactionManager, async () => {
    await deps.ownerLock?.lockApplication(applicationId);
    return fn();
  });
}
