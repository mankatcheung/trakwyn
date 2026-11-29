import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createTestDb, type TestDb } from '#src/__tests__/helpers/createTestDb.js';
import type { DrizzleDb } from '#src/infrastructure/db/client.js';
import {
  apiToken,
  award,
  certification,
  education,
  language,
  project,
  shareLink,
  skill,
  user,
  workExperience,
} from '#src/infrastructure/db/schema.js';
import { DrizzleSkillRepository } from '#src/infrastructure/db/repositories/DrizzleSkillRepository.js';
import { DrizzleEducationRepository } from '#src/infrastructure/db/repositories/DrizzleEducationRepository.js';
import { DrizzleWorkExperienceRepository } from '#src/infrastructure/db/repositories/DrizzleWorkExperienceRepository.js';
import { DrizzleLanguageRepository } from '#src/infrastructure/db/repositories/DrizzleLanguageRepository.js';
import { DrizzleProjectRepository } from '#src/infrastructure/db/repositories/DrizzleProjectRepository.js';
import { DrizzleAwardRepository } from '#src/infrastructure/db/repositories/DrizzleAwardRepository.js';
import { DrizzleCertificationRepository } from '#src/infrastructure/db/repositories/DrizzleCertificationRepository.js';
import { DrizzleApiTokenRepository } from '#src/infrastructure/db/repositories/DrizzleApiTokenRepository.js';
import { DrizzleShareLinkRepository } from '#src/infrastructure/db/repositories/DrizzleShareLinkRepository.js';

/** The database counts the content caps read inside the owner lock (JEF-704). */
interface Case {
  name: string;
  repo: (db: DrizzleDb) => { countByUserId(userId: string): Promise<number> };
  insert: (db: DrizzleDb, id: string, userId: string) => Promise<unknown>;
}

const start = new Date('2020-01-01T00:00:00Z');

const cases: Case[] = [
  {
    name: 'skills',
    repo: (db) => new DrizzleSkillRepository({ db }),
    insert: (db, id, userId) => db.insert(skill).values({ id, userId, name: id }),
  },
  {
    name: 'education',
    repo: (db) => new DrizzleEducationRepository({ db }),
    insert: (db, id, userId) =>
      db.insert(education).values({ id, userId, institution: id, startDate: start }),
  },
  {
    name: 'work experience',
    repo: (db) => new DrizzleWorkExperienceRepository({ db }),
    insert: (db, id, userId) =>
      db.insert(workExperience).values({ id, userId, company: id, title: id, startDate: start }),
  },
  {
    name: 'languages',
    repo: (db) => new DrizzleLanguageRepository({ db }),
    insert: (db, id, userId) => db.insert(language).values({ id, userId, name: id }),
  },
  {
    name: 'projects',
    repo: (db) => new DrizzleProjectRepository({ db }),
    insert: (db, id, userId) => db.insert(project).values({ id, userId, name: id }),
  },
  {
    name: 'awards',
    repo: (db) => new DrizzleAwardRepository({ db }),
    insert: (db, id, userId) => db.insert(award).values({ id, userId, title: id }),
  },
  {
    name: 'certifications',
    repo: (db) => new DrizzleCertificationRepository({ db }),
    insert: (db, id, userId) => db.insert(certification).values({ id, userId, name: id }),
  },
  {
    name: 'API tokens',
    repo: (db) => new DrizzleApiTokenRepository({ db }),
    insert: (db, id, userId) => db.insert(apiToken).values({ id, userId, name: id, tokenHash: id }),
  },
  {
    name: 'share links',
    repo: (db) => new DrizzleShareLinkRepository({ db }),
    insert: (db, id, userId) =>
      db.insert(shareLink).values({ id, userId, name: id, tokenHash: id }),
  },
];

describe('countByUserId (JEF-704)', () => {
  let testDb: TestDb;

  beforeAll(async () => {
    testDb = await createTestDb();
    await testDb.db.insert(user).values([
      { id: 'u1', email: 'u1@t.com', passwordHash: 'h' },
      { id: 'u2', email: 'u2@t.com', passwordHash: 'h' },
    ]);
  });

  afterAll(() => testDb.cleanup());

  it.each(cases)('$name: counts only the user’s own rows, and 0 for none', async (c) => {
    const repo = c.repo(testDb.db);
    expect(await repo.countByUserId('u1')).toBe(0);
    await c.insert(testDb.db, `${c.name}-a`, 'u1');
    await c.insert(testDb.db, `${c.name}-b`, 'u1');
    await c.insert(testDb.db, `${c.name}-c`, 'u2');
    expect(await repo.countByUserId('u1')).toBe(2);
    expect(await repo.countByUserId('u2')).toBe(1);
  });
});
