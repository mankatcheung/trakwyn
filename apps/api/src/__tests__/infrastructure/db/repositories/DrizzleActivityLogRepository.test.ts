import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { DrizzleActivityLogRepository } from '#src/infrastructure/db/repositories/DrizzleActivityLogRepository.js';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { user, jobApplication, activityLog } from '#src/infrastructure/db/schema.js';

describe('DrizzleActivityLogRepository', () => {
  let db: TestDb;
  let repo: DrizzleActivityLogRepository;

  beforeAll(async () => {
    db = await createTestDb();
    repo = new DrizzleActivityLogRepository({ db: db.db });
    await db.db.insert(user).values({ id: 'u1', email: 'u@t.com', passwordHash: 'h' });
    await db.db.insert(jobApplication).values({
      id: 'app-1',
      userId: 'u1',
      company: 'Acme',
      role: 'Eng',
      status: 'draft',
    });
  });

  afterAll(() => db.cleanup());

  beforeEach(async () => {
    await db.db.delete(activityLog);
  });

  describe('append', () => {
    it('persists a log entry and returns the entity', async () => {
      const log = await repo.append({
        id: 'log-1',
        applicationId: 'app-1',
        actorId: 'u1',
        eventType: 'note_added',
        payload: JSON.stringify({ noteId: 'note-1' }),
      });

      expect(log.id).toBe('log-1');
      expect(log.applicationId).toBe('app-1');
      expect(log.actorId).toBe('u1');
      expect(log.eventType).toBe('note_added');
      expect(log.payload).toBe(JSON.stringify({ noteId: 'note-1' }));
      expect(log.createdAt).toBeInstanceOf(Date);
    });
  });

  describe('findAllByApplicationId', () => {
    it('returns all logs for the application ordered newest first', async () => {
      await db.db.insert(activityLog).values({
        id: 'log-1',
        applicationId: 'app-1',
        actorId: 'u1',
        eventType: 'note_added',
        payload: '{}',
        createdAt: new Date('2024-01-01T00:00:00Z'),
      });
      await db.db.insert(activityLog).values({
        id: 'log-2',
        applicationId: 'app-1',
        actorId: 'u1',
        eventType: 'status_changed',
        payload: '{}',
        createdAt: new Date('2024-01-02T00:00:00Z'),
      });

      const logs = await repo.findAllByApplicationId('app-1');
      expect(logs).toHaveLength(2);
      expect(logs[0].id).toBe('log-2');
      expect(logs[1].id).toBe('log-1');
    });

    it('returns an empty array when there are no logs', async () => {
      expect(await repo.findAllByApplicationId('app-1')).toHaveLength(0);
    });
  });

  describe('findAllByUserId', () => {
    it('returns all logs across every application owned by the user, ordered oldest first', async () => {
      await db.db.insert(jobApplication).values({
        id: 'app-2',
        userId: 'u1',
        company: 'Globex',
        role: 'Eng',
        status: 'draft',
      });
      await db.db.insert(activityLog).values({
        id: 'log-1',
        applicationId: 'app-1',
        actorId: 'u1',
        eventType: 'status_changed',
        payload: '{}',
        createdAt: new Date('2024-01-02T00:00:00Z'),
      });
      await db.db.insert(activityLog).values({
        id: 'log-2',
        applicationId: 'app-2',
        actorId: 'u1',
        eventType: 'status_changed',
        payload: '{}',
        createdAt: new Date('2024-01-01T00:00:00Z'),
      });

      const logs = await repo.findAllByUserId('u1');
      expect(logs.map((l) => l.id)).toEqual(['log-2', 'log-1']);
    });

    it("does not return another user's logs", async () => {
      await db.db.insert(user).values({ id: 'u2', email: 'u2@t.com', passwordHash: 'h' });
      await db.db.insert(jobApplication).values({
        id: 'app-3',
        userId: 'u2',
        company: 'Initech',
        role: 'Eng',
        status: 'draft',
      });
      await db.db.insert(activityLog).values({
        id: 'log-3',
        applicationId: 'app-3',
        actorId: 'u2',
        eventType: 'status_changed',
        payload: '{}',
      });

      const logs = await repo.findAllByUserId('u1');
      expect(logs.find((l) => l.id === 'log-3')).toBeUndefined();
    });
  });
  describe('findPageByApplicationId', () => {
    const logRow = (id: string, createdAt: string, applicationId = 'app-1') => ({
      id,
      applicationId,
      actorId: 'u1',
      eventType: 'note_added',
      payload: '{}',
      createdAt: new Date(createdAt),
    });

    it('returns the newest entries first, up to the limit, and says there is more', async () => {
      await db.db
        .insert(activityLog)
        .values([
          logRow('log-1', '2024-01-01T00:00:00Z'),
          logRow('log-2', '2024-01-02T00:00:00Z'),
          logRow('log-3', '2024-01-03T00:00:00Z'),
        ]);

      const page = await repo.findPageByApplicationId('app-1', { limit: 2 });

      expect(page.items.map((l) => l.id)).toEqual(['log-3', 'log-2']);
      expect(page.hasNextPage).toBe(true);
    });

    it('says there is no more when the entries fit in the page, exactly or with room to spare', async () => {
      await db.db
        .insert(activityLog)
        .values([logRow('log-1', '2024-01-01T00:00:00Z'), logRow('log-2', '2024-01-02T00:00:00Z')]);

      const exact = await repo.findPageByApplicationId('app-1', { limit: 2 });
      const roomy = await repo.findPageByApplicationId('app-1', { limit: 5 });

      expect(exact).toEqual({ items: expect.any(Array), hasNextPage: false });
      expect(exact.items).toHaveLength(2);
      expect(roomy.hasNextPage).toBe(false);
      expect(roomy.items).toHaveLength(2);
    });

    it('continues after the cursor entry with the next older ones', async () => {
      await db.db
        .insert(activityLog)
        .values([
          logRow('log-1', '2024-01-01T00:00:00Z'),
          logRow('log-2', '2024-01-02T00:00:00Z'),
          logRow('log-3', '2024-01-03T00:00:00Z'),
          logRow('log-4', '2024-01-04T00:00:00Z'),
        ]);

      const first = await repo.findPageByApplicationId('app-1', { limit: 2 });
      const second = await repo.findPageByApplicationId('app-1', {
        limit: 2,
        cursor: first.items[first.items.length - 1].id,
      });

      expect(first.items.map((l) => l.id)).toEqual(['log-4', 'log-3']);
      expect(second.items.map((l) => l.id)).toEqual(['log-2', 'log-1']);
      expect(second.hasNextPage).toBe(false);
    });

    it('walks entries that share a createdAt without repeating or skipping any', async () => {
      const sameInstant = '2024-03-01T12:00:00Z';
      await db.db
        .insert(activityLog)
        .values(['log-a', 'log-b', 'log-c', 'log-d', 'log-e'].map((id) => logRow(id, sameInstant)));

      const seen: string[] = [];
      let cursor: string | undefined;
      for (let guard = 0; guard < 10; guard += 1) {
        const page = await repo.findPageByApplicationId('app-1', { limit: 2, cursor });
        seen.push(...page.items.map((l) => l.id));
        if (!page.hasNextPage) break;
        cursor = page.items[page.items.length - 1].id;
      }

      // Newest first within the tie is by id, descending, so it is stable.
      expect(seen).toEqual(['log-e', 'log-d', 'log-c', 'log-b', 'log-a']);
    });

    it('only returns entries of the requested application', async () => {
      await db.db.insert(jobApplication).values({
        id: 'app-page-other',
        userId: 'u1',
        company: 'Hooli',
        role: 'Eng',
        status: 'draft',
      });
      await db.db
        .insert(activityLog)
        .values([
          logRow('log-mine', '2024-01-01T00:00:00Z'),
          logRow('log-theirs', '2024-01-02T00:00:00Z', 'app-page-other'),
        ]);

      const page = await repo.findPageByApplicationId('app-1', { limit: 10 });

      expect(page.items.map((l) => l.id)).toEqual(['log-mine']);
    });

    it('returns an empty page for a cursor that does not exist, rather than starting over', async () => {
      await db.db.insert(activityLog).values([logRow('log-1', '2024-01-01T00:00:00Z')]);

      const page = await repo.findPageByApplicationId('app-1', {
        limit: 10,
        cursor: 'no-such-log',
      });

      expect(page).toEqual({ items: [], hasNextPage: false });
    });

    it("returns an empty page for a cursor that is another application's entry", async () => {
      await db.db
        .insert(activityLog)
        .values([
          logRow('log-mine', '2024-01-01T00:00:00Z'),
          logRow('log-theirs', '2024-01-02T00:00:00Z', 'app-page-other'),
        ])
        .onConflictDoNothing();

      const page = await repo.findPageByApplicationId('app-1', { limit: 10, cursor: 'log-theirs' });

      expect(page).toEqual({ items: [], hasNextPage: false });
    });

    it('returns an empty page when the application has no entries', async () => {
      expect(await repo.findPageByApplicationId('app-1', { limit: 10 })).toEqual({
        items: [],
        hasNextPage: false,
      });
    });
  });
});
