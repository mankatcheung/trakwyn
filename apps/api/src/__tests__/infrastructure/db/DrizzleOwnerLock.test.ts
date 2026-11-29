import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { DrizzleOwnerLock } from '#src/infrastructure/db/DrizzleOwnerLock.js';
import { DrizzleTransactionManager } from '#src/infrastructure/db/DrizzleTransactionManager.js';
import { getClient } from '#src/infrastructure/db/transactionContext.js';
import { DrizzleSkillRepository } from '#src/infrastructure/db/repositories/DrizzleSkillRepository.js';
import { CachedSkillRepository } from '#src/infrastructure/db/repositories/CachedSkillRepository.js';
import { MemoryCache } from '#src/infrastructure/cache/MemoryCache.js';
import { CreateSkillUseCase } from '#src/use-cases/skill/CreateSkillUseCase.js';
import { CONTENT_LIMITS } from '#src/use-cases/constants.js';
import { jobApplication, skill, user } from '#src/infrastructure/db/schema.js';

/**
 * A row lock writes the locking transaction's id into the row's `xmax`, so
 * `xmax` equal to the current transaction's id shows this transaction holds
 * it. PGlite is one connection, so a second transaction cannot be shown
 * waiting; Postgres's own `FOR NO KEY UPDATE` semantics do that part.
 */
async function lockedByMe(
  db: TestDb['db'],
  table: 'User' | 'JobApplication',
  id: string,
): Promise<boolean> {
  const result = (await getClient(db).execute(
    sql`select xmax::text = (pg_current_xact_id()::text::bigint % 4294967296)::text as mine
        from ${sql.identifier(table)} where id = ${id}`,
  )) as unknown as { rows: Array<{ mine: boolean }> };
  return result.rows[0]?.mine === true;
}

describe('DrizzleOwnerLock (JEF-704)', () => {
  let testDb: TestDb;
  let lock: DrizzleOwnerLock;
  let tm: DrizzleTransactionManager;

  beforeAll(async () => {
    testDb = await createTestDb();
    lock = new DrizzleOwnerLock();
    tm = new DrizzleTransactionManager({ db: testDb.db });
    await testDb.db.insert(user).values({ id: 'u1', email: 'u1@t.com', passwordHash: 'h' });
    await testDb.db
      .insert(jobApplication)
      .values({ id: 'app-1', userId: 'u1', company: 'Acme', role: 'Eng', status: 'applied' });
  });

  afterAll(() => testDb.cleanup());

  it('locks the user row for the rest of the transaction', async () => {
    await tm.run(async () => {
      expect(await lockedByMe(testDb.db, 'User', 'u1')).toBe(false);
      await lock.lockUser('u1');
      expect(await lockedByMe(testDb.db, 'User', 'u1')).toBe(true);
    });
  });

  it('locks the application row for the rest of the transaction', async () => {
    await tm.run(async () => {
      expect(await lockedByMe(testDb.db, 'JobApplication', 'app-1')).toBe(false);
      await lock.lockApplication('app-1');
      expect(await lockedByMe(testDb.db, 'JobApplication', 'app-1')).toBe(true);
    });
  });

  it('can be taken again once the transaction has ended', async () => {
    await tm.run(() => lock.lockUser('u1'));
    await expect(tm.run(() => lock.lockUser('u1'))).resolves.toBeUndefined();
  });

  it('refuses to run outside a transaction, where it would protect nothing', async () => {
    await expect(lock.lockUser('u1')).rejects.toThrow(/inside ITransactionManager.run/);
    await expect(lock.lockApplication('app-1')).rejects.toThrow(/inside ITransactionManager.run/);
  });

  it('a capped create counts the database, not a stale cached list', async () => {
    const cache = new MemoryCache();
    const drizzleSkillRepository = new DrizzleSkillRepository({ db: testDb.db });
    const skillRepository = new CachedSkillRepository({ drizzleSkillRepository, cache });
    const useCase = new CreateSkillUseCase({
      skillRepository,
      transactionManager: tm,
      ownerLock: lock,
      generateId: (() => {
        let n = 0;
        return () => `new-${n++}`;
      })(),
    });

    // One below the cap, and the list is cached at that size.
    const belowCap = CONTENT_LIMITS.SKILLS_PER_USER - 1;
    await testDb.db
      .insert(skill)
      .values(
        Array.from({ length: belowCap }, (_, i) => ({ id: `s${i}`, userId: 'u1', name: `S${i}` })),
      );
    expect(await skillRepository.findAllByUserId('u1')).toHaveLength(belowCap);

    // Another writer reaches the cap without the cached list noticing, as when a
    // read re-caches the old list between that writer's eviction and its commit.
    await testDb.db.insert(skill).values({ id: 'racer', userId: 'u1', name: 'Racer' });
    expect(await skillRepository.findAllByUserId('u1')).toHaveLength(belowCap);

    const error = await useCase.execute({ userId: 'u1', name: 'Over' }).catch((e: unknown) => e);
    expect((error as { code?: string }).code).toBe('QUOTA_EXCEEDED');
    const stored = await testDb.db.select().from(skill).where(eq(skill.userId, 'u1'));
    expect(stored).toHaveLength(CONTENT_LIMITS.SKILLS_PER_USER);
  });
});
