import { eq } from 'drizzle-orm';
import type { IOwnerLock } from '#src/use-cases/ports/IOwnerLock.js';
import type { DrizzleTransaction } from './client.js';
import { jobApplication, user } from './schema.js';
import { txStorage } from './transactionContext.js';

/**
 * Row locks for the count-then-insert caps (JEF-704).
 *
 * `FOR NO KEY UPDATE` rather than `FOR UPDATE`: it conflicts with itself, so
 * two capped creates for the same owner run one after the other, but not with
 * the `FOR KEY SHARE` lock a foreign-key check takes, so inserting a child row
 * of the same user or application elsewhere is never held up by it.
 *
 * Outside a transaction the lock would be released as soon as the statement
 * ends and protect nothing, so that is refused rather than ignored. It needs
 * no `db` of its own for the same reason: only the ambient transaction will do.
 */
export class DrizzleOwnerLock implements IOwnerLock {
  async lockUser(userId: string): Promise<void> {
    await this.transaction()
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, userId))
      .for('no key update');
  }

  async lockApplication(applicationId: string): Promise<void> {
    await this.transaction()
      .select({ id: jobApplication.id })
      .from(jobApplication)
      .where(eq(jobApplication.id, applicationId))
      .for('no key update');
  }

  private transaction(): DrizzleTransaction {
    const tx = txStorage.getStore();
    if (!tx) {
      throw new Error('DrizzleOwnerLock must be called inside ITransactionManager.run');
    }
    return tx;
  }
}
