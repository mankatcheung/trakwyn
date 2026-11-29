import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import { DrizzleTransactionManager } from '#src/infrastructure/db/DrizzleTransactionManager.js';
import type { ICache } from '#src/infrastructure/cache/ICache.js';
import { MemoryCache } from '#src/infrastructure/cache/MemoryCache.js';
import { CachedApiTokenRepository } from '#src/infrastructure/db/repositories/CachedApiTokenRepository.js';
import { CachedUserRepository } from '#src/infrastructure/db/repositories/CachedUserRepository.js';
import { CachedApplicationRepository } from '#src/infrastructure/db/repositories/CachedApplicationRepository.js';
import { CachedDocumentRepository } from '#src/infrastructure/db/repositories/CachedDocumentRepository.js';
import { CachedNoteRepository } from '#src/infrastructure/db/repositories/CachedNoteRepository.js';
import { CachedContactRepository } from '#src/infrastructure/db/repositories/CachedContactRepository.js';
import { CachedInterviewRoundRepository } from '#src/infrastructure/db/repositories/CachedInterviewRoundRepository.js';
import { CachedInterviewQuestionRepository } from '#src/infrastructure/db/repositories/CachedInterviewQuestionRepository.js';
import { CachedMockInterviewQuestionRepository } from '#src/infrastructure/db/repositories/CachedMockInterviewQuestionRepository.js';
import { CachedEducationRepository } from '#src/infrastructure/db/repositories/CachedEducationRepository.js';
import { CachedWorkExperienceRepository } from '#src/infrastructure/db/repositories/CachedWorkExperienceRepository.js';
import { CachedSkillRepository } from '#src/infrastructure/db/repositories/CachedSkillRepository.js';
import { CachedNotificationRepository } from '#src/infrastructure/db/repositories/CachedNotificationRepository.js';

/**
 * JEF-699: every decorator write clears its cache entries only once the
 * ambient transaction commits, never on rollback, and straight away outside
 * one. The JEF-694 deletes and revocations are covered in `runAfterCommit.test.ts`.
 */

/** One row that satisfies every lookup and write the decorators make. */
const ROW = {
  id: 'id-1',
  userId: 'user-1',
  applicationId: 'app-1',
  interviewRoundId: 'round-1',
  email: 'a@b.com',
};

/** An inner repository whose every method resolves to `ROW`. */
function fakeRepository(): never {
  return new Proxy(
    {},
    { get: (_target, prop) => (prop === 'then' ? undefined : vi.fn().mockResolvedValue(ROW)) },
  ) as never;
}

function spyCache(): ICache & { evictions: () => number } {
  const del = vi.fn().mockResolvedValue(undefined);
  const delByPrefix = vi.fn().mockResolvedValue(undefined);
  return {
    getOrSet: (_key, fetch) => fetch(),
    delete: del,
    deleteByPrefix: delByPrefix,
    evictions: () => del.mock.calls.length + delByPrefix.mock.calls.length,
  };
}

type Write = [name: string, act: (cache: ICache) => Promise<unknown>];

const user = (cache: ICache) =>
  new CachedUserRepository({ drizzleUserRepository: fakeRepository(), cache });
const application = (cache: ICache) =>
  new CachedApplicationRepository({ drizzleApplicationRepository: fakeRepository(), cache });
const document = (cache: ICache) =>
  new CachedDocumentRepository({
    drizzleDocumentRepository: fakeRepository(),
    drizzleApplicationRepository: fakeRepository(),
    cache,
  });
const note = (cache: ICache) =>
  new CachedNoteRepository({ drizzleNoteRepository: fakeRepository(), cache });
const contact = (cache: ICache) =>
  new CachedContactRepository({ drizzleContactRepository: fakeRepository(), cache });
const round = (cache: ICache) =>
  new CachedInterviewRoundRepository({ drizzleInterviewRoundRepository: fakeRepository(), cache });
const question = (cache: ICache) =>
  new CachedInterviewQuestionRepository({
    drizzleInterviewQuestionRepository: fakeRepository(),
    interviewRoundRepository: fakeRepository(),
    cache,
  });
const mockQuestion = (cache: ICache) =>
  new CachedMockInterviewQuestionRepository({
    drizzleMockInterviewQuestionRepository: fakeRepository(),
    interviewRoundRepository: fakeRepository(),
    cache,
  });
const education = (cache: ICache) =>
  new CachedEducationRepository({ drizzleEducationRepository: fakeRepository(), cache });
const workExperience = (cache: ICache) =>
  new CachedWorkExperienceRepository({ drizzleWorkExperienceRepository: fakeRepository(), cache });
const skill = (cache: ICache) =>
  new CachedSkillRepository({ drizzleSkillRepository: fakeRepository(), cache });
const notification = (cache: ICache) =>
  new CachedNotificationRepository({ drizzleNotificationRepository: fakeRepository(), cache });

const anyData = ROW as never;
const at = new Date();

const WRITES: Write[] = [
  [
    'CachedApiTokenRepository.create',
    (c) =>
      new CachedApiTokenRepository({
        drizzleApiTokenRepository: fakeRepository(),
        cache: c,
      }).create(anyData),
  ],
  ['CachedUserRepository.create', (c) => user(c).create(anyData)],
  ['CachedUserRepository.update', (c) => user(c).update('id-1', {})],
  ['CachedUserRepository.delete', (c) => user(c).delete('id-1')],
  ['CachedUserRepository.reserveAiCredits', (c) => user(c).reserveAiCredits('user-1', 1, 10, at)],
  ['CachedUserRepository.releaseAiCredits', (c) => user(c).releaseAiCredits('user-1', 1, at)],
  [
    'CachedUserRepository.updateLastDigestSentAt',
    (c) => user(c).updateLastDigestSentAt('id-1', at),
  ],
  ['CachedApplicationRepository.create', (c) => application(c).create(anyData)],
  ['CachedApplicationRepository.update', (c) => application(c).update('id-1', anyData)],
  [
    'CachedApplicationRepository.reorderBoard',
    (c) => application(c).reorderBoard('user-1', 'APPLIED' as never, ['id-1']),
  ],
  ['CachedApplicationRepository.delete', (c) => application(c).delete('id-1')],
  ['CachedApplicationRepository.softDelete', (c) => application(c).softDelete('id-1', at)],
  ['CachedApplicationRepository.restore', (c) => application(c).restore('id-1')],
  [
    'CachedApplicationRepository.updateReminderSentAt',
    (c) => application(c).updateReminderSentAt('id-1', at),
  ],
  ['CachedDocumentRepository.create', (c) => document(c).create(anyData)],
  ['CachedDocumentRepository.delete', (c) => document(c).delete('id-1', 'app-1')],
  ['CachedNoteRepository.create', (c) => note(c).create(anyData)],
  ['CachedNoteRepository.update', (c) => note(c).update('id-1', 'text')],
  ['CachedNoteRepository.delete', (c) => note(c).delete('id-1', 'app-1')],
  ['CachedContactRepository.create', (c) => contact(c).create(anyData)],
  ['CachedContactRepository.update', (c) => contact(c).update('id-1', anyData)],
  ['CachedContactRepository.delete', (c) => contact(c).delete('id-1', 'app-1')],
  ['CachedInterviewRoundRepository.create', (c) => round(c).create(anyData)],
  ['CachedInterviewRoundRepository.update', (c) => round(c).update('id-1', anyData)],
  [
    'CachedInterviewRoundRepository.updatePushNotificationSentAt',
    (c) => round(c).updatePushNotificationSentAt('id-1', at),
  ],
  ['CachedInterviewRoundRepository.delete', (c) => round(c).delete('id-1', 'app-1')],
  ['CachedInterviewQuestionRepository.create', (c) => question(c).create(anyData)],
  ['CachedInterviewQuestionRepository.delete', (c) => question(c).delete('id-1')],
  ['CachedMockInterviewQuestionRepository.create', (c) => mockQuestion(c).create(anyData)],
  ['CachedMockInterviewQuestionRepository.delete', (c) => mockQuestion(c).delete('id-1')],
  ['CachedEducationRepository.create', (c) => education(c).create(anyData)],
  ['CachedEducationRepository.update', (c) => education(c).update('id-1', anyData)],
  ['CachedEducationRepository.delete', (c) => education(c).delete('id-1', 'user-1')],
  ['CachedWorkExperienceRepository.create', (c) => workExperience(c).create(anyData)],
  ['CachedWorkExperienceRepository.update', (c) => workExperience(c).update('id-1', anyData)],
  ['CachedWorkExperienceRepository.delete', (c) => workExperience(c).delete('id-1', 'user-1')],
  ['CachedSkillRepository.create', (c) => skill(c).create(anyData)],
  ['CachedSkillRepository.update', (c) => skill(c).update('id-1', anyData)],
  ['CachedSkillRepository.delete', (c) => skill(c).delete('id-1', 'user-1')],
  ['CachedNotificationRepository.create', (c) => notification(c).create(anyData)],
  [
    'CachedNotificationRepository.markManyReadForUser',
    (c) => notification(c).markManyReadForUser('user-1', ['id-1'], true),
  ],
];

describe('cache eviction after commit (JEF-699)', () => {
  let testDb: TestDb;
  let tm: DrizzleTransactionManager;

  beforeAll(async () => {
    testDb = await createTestDb();
    tm = new DrizzleTransactionManager({ db: testDb.db });
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  describe.each(WRITES)('%s', (_name, act) => {
    it('evicts straight away outside a transaction', async () => {
      const cache = spyCache();

      await act(cache);

      expect(cache.evictions()).toBeGreaterThan(0);
    });

    it('waits for the commit inside a transaction', async () => {
      const cache = spyCache();

      await tm.run(async () => {
        await act(cache);
        expect(cache.evictions()).toBe(0);
      });

      expect(cache.evictions()).toBeGreaterThan(0);
    });

    it('evicts nothing on rollback', async () => {
      const cache = spyCache();

      await expect(
        tm.run(async () => {
          await act(cache);
          throw new Error('simulated failure');
        }),
      ).rejects.toThrow('simulated failure');

      expect(cache.evictions()).toBe(0);
    });
  });

  it('drops a user cached again by email while a password change was uncommitted', async () => {
    const before = { ...ROW, passwordHash: 'old' };
    const after = { ...ROW, passwordHash: 'new' };
    const inner = {
      findByEmail: vi.fn().mockResolvedValueOnce(before).mockResolvedValue(after),
      update: vi.fn().mockResolvedValue(after),
    };
    const repo = new CachedUserRepository({
      drizzleUserRepository: inner as never,
      cache: new MemoryCache(),
    });

    await tm.run(async () => {
      await repo.update('id-1', { passwordHash: 'new' });
      // A login reads the still-committed row and caches the old hash.
      await repo.findByEmail('a@b.com');
    });

    await expect(repo.findByEmail('a@b.com')).resolves.toMatchObject({ passwordHash: 'new' });
  });
});
