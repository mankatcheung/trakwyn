import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { DrizzleUserRepository } from '#src/infrastructure/db/repositories/DrizzleUserRepository.js';
import { user } from '#src/infrastructure/db/schema.js';

describe('DrizzleUserRepository.findPage', () => {
  let testDb: TestDb;
  let repo: DrizzleUserRepository;

  beforeEach(async () => {
    testDb = await createTestDb();
    repo = new DrizzleUserRepository({ db: testDb.db });
  });

  afterEach(async () => {
    await testDb.cleanup();
  });

  it('paginates newest users first with stable cursor tie-breaking and totalCount', async () => {
    const t1 = new Date('2026-01-01T00:00:00.000Z');
    const t2 = new Date('2026-01-02T00:00:00.000Z');
    const t3 = new Date('2026-01-03T00:00:00.000Z');

    await repo.create({ id: 'u1', email: 'one@example.com', name: 'One' });
    await repo.create({ id: 'u2', email: 'two@example.com', name: 'Two' });
    await repo.create({ id: 'u3', email: 'three@example.com', name: 'Three' });
    await repo.create({ id: 'u4', email: 'four@example.com', name: null });

    await testDb.db.update(user).set({ createdAt: t1 }).where(eq(user.id, 'u1'));
    await testDb.db.update(user).set({ createdAt: t2 }).where(eq(user.id, 'u2'));
    await testDb.db.update(user).set({ createdAt: t2 }).where(eq(user.id, 'u3'));
    await testDb.db.update(user).set({ createdAt: t3 }).where(eq(user.id, 'u4'));

    const page1 = await repo.findPage({ limit: 2 });
    expect(page1.totalCount).toBe(4);
    expect(page1.hasNextPage).toBe(true);
    expect(page1.items.map((u) => u.id)).toEqual(['u4', 'u3']);

    const page2 = await repo.findPage({ cursor: 'u3', limit: 2 });
    expect(page2.totalCount).toBe(4);
    expect(page2.hasNextPage).toBe(false);
    expect(page2.items.map((u) => u.id)).toEqual(['u2', 'u1']);
  });

  it('returns an empty page when the cursor does not match any user', async () => {
    await repo.create({ id: 'u1', email: 'one@example.com', name: 'One' });

    const page = await repo.findPage({ cursor: 'nonexistent', limit: 10 });
    expect(page).toEqual({ items: [], hasNextPage: false, totalCount: 1 });
  });

  it('persists role updates and reads role via findRoleById', async () => {
    const created = await repo.create({ id: 'u1', email: 'one@example.com' });
    expect(created.role).toBe('user');
    expect(await repo.findRoleById('u1')).toBe('user');
    expect(await repo.findRoleById('missing')).toBeNull();

    const updated = await repo.update('u1', { role: 'admin' });
    expect(updated.role).toBe('admin');

    const reloaded = await repo.findById('u1');
    expect(reloaded?.role).toBe('admin');
    expect(await repo.findRoleById('u1')).toBe('admin');
  });
});
