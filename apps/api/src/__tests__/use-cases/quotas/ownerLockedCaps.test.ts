import { describe, it, expect, vi } from 'vitest';
import { CONTENT_LIMITS } from '#src/use-cases/constants.js';
import type { IOwnerLock } from '#src/use-cases/ports/IOwnerLock.js';
import type { ITransactionManager } from '#src/use-cases/ports/ITransactionManager.js';
import { CreateSkillUseCase } from '#src/use-cases/skill/CreateSkillUseCase.js';
import { CreateEducationUseCase } from '#src/use-cases/education/CreateEducationUseCase.js';
import { CreateWorkExperienceUseCase } from '#src/use-cases/workExperience/CreateWorkExperienceUseCase.js';
import { CreateLanguageUseCase } from '#src/use-cases/language/CreateLanguageUseCase.js';
import { CreateProjectUseCase } from '#src/use-cases/project/CreateProjectUseCase.js';
import { CreateAwardUseCase } from '#src/use-cases/award/CreateAwardUseCase.js';
import { CreateCertificationUseCase } from '#src/use-cases/certification/CreateCertificationUseCase.js';
import { CreateApiTokenUseCase } from '#src/use-cases/apiTokens/CreateApiTokenUseCase.js';
import { CreateShareLinkUseCase } from '#src/use-cases/shareLinks/CreateShareLinkUseCase.js';
import { CreateContactUseCase } from '#src/use-cases/contacts/CreateContactUseCase.js';
import { CreateOfferUseCase } from '#src/use-cases/offers/CreateOfferUseCase.js';
import { RegisterPushSubscriptionUseCase } from '#src/use-cases/push/RegisterPushSubscriptionUseCase.js';
import { RegisterExpoPushTokenUseCase } from '#src/use-cases/push/RegisterExpoPushTokenUseCase.js';
import { ImportCvProfileUseCase } from '#src/use-cases/profile/ImportCvProfileUseCase.js';
import {
  makeAwardRepository,
  makeCertificationRepository,
  makeEducationRepository,
  makeLanguageRepository,
  makeProjectRepository,
  makeSkillRepository,
  makeWorkExperienceRepository,
} from '#src/__tests__/helpers/mocks/profile.js';
import { makeApiToken, makeApiTokenRepository } from '#src/__tests__/helpers/mocks/apiTokens.js';
import { makeShareLink, makeShareLinkRepository } from '#src/__tests__/helpers/mocks/shareLinks.js';
import { makeContact, makeContactRepository } from '#src/__tests__/helpers/mocks/contacts.js';
import { makeOffer, makeOfferRepository } from '#src/__tests__/helpers/mocks/offers.js';
import { makeApplication, makeApplicationRepository } from '#src/__tests__/helpers/mocks/jobs.js';
import {
  makePushSubscription,
  makePushSubscriptionRepository,
} from '#src/__tests__/helpers/mocks/push.js';
import { makeEntitlementService } from '#src/__tests__/helpers/mocks/plans.js';
import { makeUser, makeUserRepository } from '#src/__tests__/helpers/mocks/user.js';

/**
 * JEF-704: every count-then-insert cap runs lock, count, check and insert in
 * one transaction, in that order. The fakes write each step into `log`, with
 * the transaction as `begin`/`commit`, so the order is what is asserted.
 */
function recorder() {
  const log: string[] = [];
  const transactionManager: ITransactionManager = {
    run: async <T>(fn: () => Promise<T>): Promise<T> => {
      log.push('begin');
      const result = await fn();
      log.push('commit');
      return result;
    },
  };
  const ownerLock: IOwnerLock = {
    lockUser: vi.fn(async (id: string) => void log.push(`lock user ${id}`)),
    lockApplication: vi.fn(async (id: string) => void log.push(`lock application ${id}`)),
  };
  const step =
    <T>(name: string, value: T) =>
    async (): Promise<T> => {
      log.push(name);
      return value;
    };
  return { log, transactionManager, ownerLock, step };
}

type Recorder = ReturnType<typeof recorder>;

interface Case {
  name: string;
  /** Builds the use case with `count` existing rows and returns how to run it. */
  build: (r: Recorder, count: number) => () => Promise<unknown>;
  limit: number;
  lock: string;
}

const USER = 'user-1';
const APP = 'app-1';

const profileCase = <R>(
  name: string,
  limit: number,
  makeRepo: (overrides: Record<string, unknown>) => R,
  make: (repo: R, r: Recorder) => { execute: (input: never) => Promise<unknown> },
  input: Record<string, unknown>,
): Case => ({
  name,
  limit,
  lock: `lock user ${USER}`,
  build: (r, count) => {
    const repo = makeRepo({
      countByUserId: vi.fn(r.step('count', count)),
      create: vi.fn(r.step('insert', { id: 'new', userId: USER })),
    });
    const useCase = make(repo, r);
    return () => useCase.execute({ userId: USER, ...input } as never);
  },
});

const base = (r: Recorder) => ({
  transactionManager: r.transactionManager,
  ownerLock: r.ownerLock,
  generateId: () => 'new',
});

const cases: Case[] = [
  profileCase(
    'skills',
    CONTENT_LIMITS.SKILLS_PER_USER,
    makeSkillRepository,
    (skillRepository, r) => new CreateSkillUseCase({ ...base(r), skillRepository }),
    { name: 'Go' },
  ),
  profileCase(
    'education',
    CONTENT_LIMITS.EDUCATIONS_PER_USER,
    makeEducationRepository,
    (educationRepository, r) => new CreateEducationUseCase({ ...base(r), educationRepository }),
    { institution: 'State', startDate: new Date('2012-01-01') },
  ),
  profileCase(
    'work experience',
    CONTENT_LIMITS.WORK_EXPERIENCES_PER_USER,
    makeWorkExperienceRepository,
    (workExperienceRepository, r) =>
      new CreateWorkExperienceUseCase({ ...base(r), workExperienceRepository }),
    { company: 'Acme', title: 'Engineer', startDate: new Date('2020-01-01') },
  ),
  profileCase(
    'languages',
    CONTENT_LIMITS.LANGUAGES_PER_USER,
    makeLanguageRepository,
    (languageRepository, r) => new CreateLanguageUseCase({ ...base(r), languageRepository }),
    { name: 'French' },
  ),
  profileCase(
    'projects',
    CONTENT_LIMITS.PROJECTS_PER_USER,
    makeProjectRepository,
    (projectRepository, r) => new CreateProjectUseCase({ ...base(r), projectRepository }),
    { name: 'CLI' },
  ),
  profileCase(
    'awards',
    CONTENT_LIMITS.AWARDS_PER_USER,
    makeAwardRepository,
    (awardRepository, r) => new CreateAwardUseCase({ ...base(r), awardRepository }),
    { title: 'Best' },
  ),
  profileCase(
    'certifications',
    CONTENT_LIMITS.CERTIFICATIONS_PER_USER,
    makeCertificationRepository,
    (certificationRepository, r) =>
      new CreateCertificationUseCase({ ...base(r), certificationRepository }),
    { name: 'AWS' },
  ),
  {
    name: 'API tokens',
    limit: CONTENT_LIMITS.API_TOKENS_PER_USER,
    lock: `lock user ${USER}`,
    build: (r, count) => {
      const apiTokenRepository = makeApiTokenRepository({
        countByUserId: vi.fn(r.step('count', count)),
        create: vi.fn(r.step('insert', makeApiToken())),
      });
      const useCase = new CreateApiTokenUseCase({ ...base(r), apiTokenRepository });
      return () => useCase.execute({ userId: USER, name: 'CLI' });
    },
  },
  {
    name: 'share links',
    limit: CONTENT_LIMITS.SHARE_LINKS_PER_USER,
    lock: `lock user ${USER}`,
    build: (r, count) => {
      const shareLinkRepository = makeShareLinkRepository({
        countByUserId: vi.fn(r.step('count', count)),
        create: vi.fn(r.step('insert', makeShareLink())),
      });
      const useCase = new CreateShareLinkUseCase({
        ...base(r),
        entitlementService: makeEntitlementService(),
        shareLinkRepository,
      });
      return () => useCase.execute({ userId: USER, name: 'Mentor' });
    },
  },
  {
    name: 'contacts (per application)',
    limit: CONTENT_LIMITS.CONTACTS_PER_APPLICATION,
    lock: `lock application ${APP}`,
    build: (r, count) => {
      const useCase = new CreateContactUseCase({
        ...base(r),
        applicationRepository: makeApplicationRepository({
          findById: vi.fn().mockResolvedValue(makeApplication({ id: APP, userId: USER })),
        }),
        contactRepository: makeContactRepository({
          countByApplicationId: vi.fn(r.step('count', count)),
          create: vi.fn(r.step('insert', makeContact())),
        }),
      });
      return () => useCase.execute({ userId: USER, applicationId: APP, name: 'Sam' });
    },
  },
  {
    name: 'offers (per application)',
    limit: CONTENT_LIMITS.OFFERS_PER_APPLICATION,
    lock: `lock application ${APP}`,
    build: (r, count) => {
      const useCase = new CreateOfferUseCase({
        transactionManager: r.transactionManager,
        ownerLock: r.ownerLock,
        entitlementService: makeEntitlementService(),
        applicationRepository: makeApplicationRepository({
          findById: vi.fn().mockResolvedValue(makeApplication({ id: APP, userId: USER })),
        }),
        offerRepository: makeOfferRepository({
          countByApplicationId: vi.fn(r.step('count', count)),
          create: vi.fn(r.step('insert', makeOffer())),
        }),
      });
      return () => useCase.execute({ userId: USER, applicationId: APP, baseSalary: 1 } as never);
    },
  },
  {
    name: 'browser push subscriptions',
    limit: CONTENT_LIMITS.PUSH_SUBSCRIPTIONS_PER_USER,
    lock: `lock user ${USER}`,
    build: (r, count) => {
      const existing = Array.from({ length: count }, (_, i) =>
        makePushSubscription({ id: `w${i}`, endpoint: `https://push/${i}`, provider: 'web' }),
      );
      const useCase = new RegisterPushSubscriptionUseCase({
        ...base(r),
        pushSubscriptionRepository: makePushSubscriptionRepository({
          findByUserId: vi.fn(r.step('count', existing)),
          upsert: vi.fn(r.step('insert', makePushSubscription())),
        }),
      });
      return () =>
        useCase.execute({ userId: USER, endpoint: 'https://push/new', p256dh: 'k', auth: 'a' });
    },
  },
  {
    name: 'mobile push tokens',
    limit: CONTENT_LIMITS.EXPO_PUSH_TOKENS_PER_USER,
    lock: `lock user ${USER}`,
    build: (r, count) => {
      const existing = Array.from({ length: count }, (_, i) =>
        makePushSubscription({
          id: `x${i}`,
          endpoint: `ExponentPushToken[${i}]`,
          provider: 'expo',
        }),
      );
      const useCase = new RegisterExpoPushTokenUseCase({
        ...base(r),
        pushSubscriptionRepository: makePushSubscriptionRepository({
          findByUserId: vi.fn(r.step('count', existing)),
          upsert: vi.fn(r.step('insert', makePushSubscription())),
        }),
      });
      return () => useCase.execute({ userId: USER, token: 'ExponentPushToken[new]' });
    },
  },
];

describe('capped creates take the owner lock before counting (JEF-704)', () => {
  it.each(cases)('$name: lock, count and insert run in one transaction', async (c) => {
    const r = recorder();
    await c.build(r, c.limit - 1)();
    expect(r.log).toEqual(['begin', c.lock, 'count', 'insert', 'commit']);
  });

  it.each(cases)('$name: at the cap, refuses after the lock and inserts nothing', async (c) => {
    const r = recorder();
    const error = await c
      .build(r, c.limit)()
      .catch((e: unknown) => e);
    expect((error as { code?: string }).code).toBe('QUOTA_EXCEEDED');
    expect(r.log).toEqual(['begin', c.lock, 'count']);
  });
});

describe('CV import counts inside its transaction, after the lock (JEF-704)', () => {
  const build = (skillsHave: number) => {
    const r = recorder();
    const section = <R>(make: (o: Record<string, unknown>) => R, have = 0): R =>
      make({
        countByUserId: vi.fn(r.step('count', have)),
        create: vi.fn(r.step('insert', {})),
      });
    const userRepository = makeUserRepository({
      findById: vi.fn().mockResolvedValue(makeUser()),
    });
    const useCase = new ImportCvProfileUseCase({
      ...base(r),
      workExperienceRepository: section(makeWorkExperienceRepository),
      educationRepository: section(makeEducationRepository),
      skillRepository: section(makeSkillRepository, skillsHave),
      certificationRepository: section(makeCertificationRepository),
      languageRepository: section(makeLanguageRepository),
      projectRepository: section(makeProjectRepository),
      awardRepository: section(makeAwardRepository),
      userRepository,
    });
    const run = () =>
      useCase.execute({
        userId: USER,
        workExperiences: [],
        educations: [],
        skills: [{ name: 'Go' }],
      });
    return { r, run };
  };

  it('locks the user, then counts every section, then writes, all in one transaction', async () => {
    const { r, run } = build(0);
    await run();
    expect(r.log).toEqual([
      'begin',
      `lock user ${USER}`,
      ...Array(7).fill('count'),
      'insert',
      'commit',
    ]);
  });

  it('refuses inside the transaction, before any write', async () => {
    const { r, run } = build(CONTENT_LIMITS.SKILLS_PER_USER);
    const error = await run().catch((e: unknown) => e);
    expect((error as { code?: string }).code).toBe('QUOTA_EXCEEDED');
    expect(r.log).not.toContain('insert');
    expect(r.log.slice(0, 2)).toEqual(['begin', `lock user ${USER}`]);
  });
});
