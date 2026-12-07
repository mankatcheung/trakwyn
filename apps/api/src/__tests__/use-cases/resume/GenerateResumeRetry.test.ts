import { describe, expect, it, vi } from 'vitest';
import { GenerateResumeUseCase } from '#src/use-cases/resume/GenerateResumeUseCase.js';
import { makeDocumentDraftRepository } from '#src/__tests__/helpers/mocks/documents.js';
import { makeLogger, makeRateLimiter } from '#src/__tests__/helpers/mocks/infrastructure.js';
import { makeApplication, makeApplicationRepository } from '#src/__tests__/helpers/mocks/jobs.js';
import { makeLLMProvider, makeLLMProviderFactory } from '#src/__tests__/helpers/mocks/llm.js';
import { makeNoteRepository } from '#src/__tests__/helpers/mocks/notes.js';
import {
  makeAwardRepository,
  makeCertificationRepository,
  makeEducation,
  makeEducationRepository,
  makeLanguageRepository,
  makeProjectRepository,
  makeSkill,
  makeSkillRepository,
  makeWorkExperience,
  makeWorkExperienceRepository,
} from '#src/__tests__/helpers/mocks/profile.js';
import { makeUser, makeUserRepository } from '#src/__tests__/helpers/mocks/user.js';
import { AiResponseInvalidError } from '#src/use-cases/errors/DomainError.js';

const WHOLE = {
  summary: 'Engineer.',
  experience: [{ company: 'Acme', title: 'Engineer', period: '2020 – 2022', bullets: ['Built'] }],
  education: [{ institution: 'State University', qualification: 'BSc' }],
  skills: [{ category: 'Languages', items: ['TypeScript'] }],
};
// The reply Gemma gave once (JEF-734): experience, then nothing.
const NO_EDUCATION_OR_SKILLS = { summary: WHOLE.summary, experience: WHOLE.experience };

function setup(replies: Array<{ content: string; truncated?: boolean }>) {
  const llmProvider = makeLLMProvider();
  const complete = vi.mocked(llmProvider.complete);
  for (const reply of replies) complete.mockResolvedValueOnce({ usage: null, ...reply });
  const logger = makeLogger();
  const useCase = new GenerateResumeUseCase({
    llmProviderFactory: makeLLMProviderFactory({
      forUser: vi.fn().mockResolvedValue(llmProvider),
    }),
    applicationRepository: makeApplicationRepository({
      findById: vi.fn().mockResolvedValue(makeApplication({ userId: 'user-1' })),
    }),
    userRepository: makeUserRepository({ findById: vi.fn().mockResolvedValue(makeUser()) }),
    workExperienceRepository: makeWorkExperienceRepository({
      findAllByUserId: vi
        .fn()
        .mockResolvedValue([makeWorkExperience({ company: 'Acme', title: 'Engineer' })]),
    }),
    educationRepository: makeEducationRepository({
      findAllByUserId: vi
        .fn()
        .mockResolvedValue([makeEducation({ institution: 'State University' })]),
    }),
    skillRepository: makeSkillRepository({
      findAllByUserId: vi.fn().mockResolvedValue([makeSkill({ name: 'TypeScript' })]),
    }),
    certificationRepository: makeCertificationRepository(),
    languageRepository: makeLanguageRepository(),
    projectRepository: makeProjectRepository(),
    awardRepository: makeAwardRepository(),
    generateResumeRateLimiter: makeRateLimiter(),
    noteRepository: makeNoteRepository({ findAllByApplicationId: vi.fn().mockResolvedValue([]) }),
    documentDraftRepository: makeDocumentDraftRepository(),
    logger,
  });
  const run = () => useCase.execute({ userId: 'user-1', applicationId: 'app-1' });
  return { run, complete, logger };
}

describe('GenerateResumeUseCase retrying a reply it cannot read (JEF-734)', () => {
  it('asks once more when a reply leaves out education and skills, and returns the whole one', async () => {
    const { run, complete, logger } = setup([
      { content: JSON.stringify(NO_EDUCATION_OR_SKILLS) },
      { content: JSON.stringify(WHOLE) },
    ]);

    const resume = await run();

    expect(complete).toHaveBeenCalledTimes(2);
    expect(complete.mock.calls[1][0]).toEqual(complete.mock.calls[0][0]);
    expect(resume.education).toHaveLength(1);
    expect(logger.info).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ event: 'resume.reply.retried' }),
    );
  });

  it('retries only once, then gives the same error as before', async () => {
    const { run, complete } = setup([{ content: 'not json' }, { content: 'still not json' }]);

    await expect(run()).rejects.toBeInstanceOf(AiResponseInvalidError);
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it('does not retry a reply that was cut off, since the same input runs out of room again', async () => {
    const { run, complete } = setup([{ content: '{"summary":"Eng', truncated: true }]);

    await expect(run()).rejects.toThrow(/ran out of room/);
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('does not retry a readable reply that names an employer the user never entered', async () => {
    const invented = {
      ...WHOLE,
      experience: [{ company: 'Globex', title: 'Engineer', bullets: [] }],
    };
    const { run, complete } = setup([{ content: JSON.stringify(invented) }]);

    await expect(run()).rejects.toBeInstanceOf(AiResponseInvalidError);
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('makes one call for a reply that is whole the first time', async () => {
    const { run, complete, logger } = setup([{ content: JSON.stringify(WHOLE) }]);

    await run();

    expect(complete).toHaveBeenCalledTimes(1);
    expect(logger.info).not.toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ event: 'resume.reply.retried' }),
    );
  });
});
