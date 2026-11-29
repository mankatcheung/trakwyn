import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { nanoid } from 'nanoid';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { DrizzleTransactionManager } from '#src/infrastructure/db/DrizzleTransactionManager.js';
import { DrizzleApplicationRepository } from '#src/infrastructure/db/repositories/DrizzleApplicationRepository.js';
import { DrizzleActivityLogRepository } from '#src/infrastructure/db/repositories/DrizzleActivityLogRepository.js';
import { user } from '#src/infrastructure/db/schema.js';
import { UpdateApplicationUseCase } from '#src/use-cases/jobs/UpdateApplicationUseCase.js';
import { BulkUpdateApplicationsUseCase } from '#src/use-cases/jobs/BulkUpdateApplicationsUseCase.js';
import { BulkAddTagToApplicationsUseCase } from '#src/use-cases/jobs/BulkAddTagToApplicationsUseCase.js';

/**
 * JEF-696: a bulk call is all or nothing. The items used to run with
 * `Promise.all` inside the transaction, so when one failed the transaction
 * rolled back while the others were still running, and their later writes
 * committed on their own. This runs the real use cases, repositories and
 * transaction manager on real (PGlite) Postgres, with one bad id among good
 * ones, and checks that nothing persisted.
 */
describe('bulk application transactions (JEF-696)', () => {
  let testDb: TestDb;
  let tm: DrizzleTransactionManager;
  let applications: DrizzleApplicationRepository;
  let bulkUpdate: BulkUpdateApplicationsUseCase;
  let bulkTag: BulkAddTagToApplicationsUseCase;

  beforeAll(async () => {
    testDb = await createTestDb();
    const { db } = testDb;
    tm = new DrizzleTransactionManager({ db });
    applications = new DrizzleApplicationRepository({ db });
    const updateApplicationUseCase = new UpdateApplicationUseCase({
      applicationRepository: applications,
      activityLogRepository: new DrizzleActivityLogRepository({ db }),
      generateId: nanoid,
      transactionManager: tm,
    });
    bulkUpdate = new BulkUpdateApplicationsUseCase({
      updateApplicationUseCase,
      transactionManager: tm,
    });
    bulkTag = new BulkAddTagToApplicationsUseCase({
      applicationRepository: applications,
      updateApplicationUseCase,
      generateId: nanoid,
      transactionManager: tm,
    });
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  async function seed(count: number): Promise<{ userId: string; ids: string[] }> {
    const userId = nanoid();
    await testDb.db
      .insert(user)
      .values({ id: userId, email: `${userId}@example.com`, passwordHash: 'hash' });
    const ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const id = nanoid();
      await applications.create({
        id,
        userId,
        company: `Company ${i}`,
        role: 'Engineer',
        status: 'draft',
        applicationLimit: null,
      });
      ids.push(id);
    }
    return { userId, ids };
  }

  async function snapshot(ids: string[]) {
    const rows = await Promise.all(ids.map((id) => applications.findById(id)));
    return rows.map((app) => ({
      starred: app?.starred,
      status: app?.status,
      tags: app?.tags,
    }));
  }

  it('bulk update with a missing id among good ones changes nothing', async () => {
    const { userId, ids } = await seed(3);
    const before = await snapshot(ids);

    await expect(
      bulkUpdate.execute({
        userId,
        applicationIds: ['missing', ...ids],
        starred: true,
        status: 'applied',
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    expect(await snapshot(ids)).toEqual(before);
  });

  it('bulk update with another user’s id among good ones changes nothing', async () => {
    const { userId, ids } = await seed(3);
    const { ids: foreign } = await seed(1);
    const before = await snapshot(ids);

    await expect(
      bulkUpdate.execute({ userId, applicationIds: [...ids, foreign[0]!], starred: true }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    expect(await snapshot(ids)).toEqual(before);
  });

  it('bulk update applies every item when all ids are good', async () => {
    const { userId, ids } = await seed(3);

    const result = await bulkUpdate.execute({ userId, applicationIds: ids, starred: true });

    expect(result.map((app) => app.id)).toEqual(ids);
    expect((await snapshot(ids)).every((app) => app.starred === true)).toBe(true);
  });

  it('bulk tag with a missing id among good ones changes nothing', async () => {
    const { userId, ids } = await seed(3);
    const before = await snapshot(ids);

    await expect(
      bulkTag.execute({ userId, applicationIds: ['missing', ...ids], tag: 'urgent' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    expect(await snapshot(ids)).toEqual(before);
  });

  it('bulk tag applies the tag to every item when all ids are good', async () => {
    const { userId, ids } = await seed(3);

    const result = await bulkTag.execute({ userId, applicationIds: ids, tag: 'urgent' });

    expect(result.map((app) => app.id)).toEqual(ids);
    const after = await snapshot(ids);
    expect(after.every((app) => app.tags?.includes('urgent'))).toBe(true);
  });
});
