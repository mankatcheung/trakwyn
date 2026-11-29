import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { DrizzleUserRepository } from '#src/infrastructure/db/repositories/DrizzleUserRepository.js';
import { DrizzleTransactionManager } from '#src/infrastructure/db/DrizzleTransactionManager.js';
import { getClient } from '#src/infrastructure/db/transactionContext.js';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { user } from '#src/infrastructure/db/schema.js';

/**
 * The locking reads the billing webhook uses (JEF-701). PGlite has one
 * connection, so a second transaction cannot be shown waiting; instead the test
 * reads the row's `xmax`, which `select … for update` sets to the locking
 * transaction's id and a plain select leaves at 0.
 */
describe('DrizzleUserRepository locking reads (JEF-701)', () => {
  let db: TestDb;
  let repo: DrizzleUserRepository;
  let tm: DrizzleTransactionManager;

  beforeAll(async () => {
    db = await createTestDb();
    repo = new DrizzleUserRepository({ db: db.db });
    tm = new DrizzleTransactionManager({ db: db.db });
  });

  afterAll(() => db.cleanup());

  beforeEach(async () => {
    await db.db.delete(user);
    await repo.create({ id: 'u1', email: 'a@b.com' });
    await repo.update('u1', { billingCustomerId: 'cus-1' });
  });

  /** True when the current transaction holds the row lock on user `id`. */
  const lockedByThisTransaction = async (id: string): Promise<boolean> => {
    const [row] = await getClient(db.db)
      .select({
        locked: sql<boolean>`xmax::text = (pg_current_xact_id()::xid)::text`,
      })
      .from(user)
      .where(eq(user.id, id));
    return row!.locked;
  };

  describe('findByIdForUpdate', () => {
    it('returns the user and locks its row for the transaction', async () => {
      await tm.run(async () => {
        expect(await lockedByThisTransaction('u1')).toBe(false);
        const found = await repo.findByIdForUpdate('u1');
        expect(found?.id).toBe('u1');
        expect(found?.billingCustomerId).toBe('cus-1');
        expect(await lockedByThisTransaction('u1')).toBe(true);
      });
    });

    it('returns null for an unknown id', async () => {
      await tm.run(async () => {
        expect(await repo.findByIdForUpdate('missing')).toBeNull();
      });
    });

    it('lets the transaction write the row it locked', async () => {
      await tm.run(async () => {
        await repo.findByIdForUpdate('u1');
        await repo.update('u1', { plan: 'pro', planSource: 'pass' });
      });
      expect((await repo.findById('u1'))?.plan).toBe('pro');
    });
  });

  describe('findByBillingCustomerIdForUpdate', () => {
    it('returns the user and locks its row for the transaction', async () => {
      await tm.run(async () => {
        const found = await repo.findByBillingCustomerIdForUpdate('cus-1');
        expect(found?.id).toBe('u1');
        expect(await lockedByThisTransaction('u1')).toBe(true);
      });
    });

    it('returns null for an unknown customer', async () => {
      await tm.run(async () => {
        expect(await repo.findByBillingCustomerIdForUpdate('cus-missing')).toBeNull();
      });
    });
  });

  it('a plain read takes no lock', async () => {
    await tm.run(async () => {
      await repo.findById('u1');
      await repo.findByBillingCustomerId('cus-1');
      expect(await lockedByThisTransaction('u1')).toBe(false);
    });
  });
});
