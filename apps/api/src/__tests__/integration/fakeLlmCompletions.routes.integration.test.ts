import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildTestApp, type TestApp } from './helpers/buildTestApp.js';
import { ENV, LLM_PROVIDER_MODE } from '#src/infrastructure/config/constants.js';
import {
  COMPANY_BRIEFING_PROMPT_TASK,
  CV_IMPORT_PROMPT_TASK,
  MOCK_INTERVIEW_PROMPT_TASK,
} from '#src/use-cases/constants.js';
import { companyBriefingPrompt } from '#src/use-cases/prompts/companyBriefing.js';
import { polishDraftPrompt } from '#src/use-cases/prompts/polishDraft.js';
import {
  resumeMatchPrompt,
  resumeMatchResponseSchema,
} from '#src/use-cases/prompts/resumeMatch.js';
import { resumePrompt } from '#src/use-cases/prompts/resume.js';
import {
  GUIDE_CHAT_CHANGE_REQUEST,
  GUIDE_CHAT_NOTE,
  GUIDE_CHAT_QUESTION,
} from '#src/http/routes/fakeLlmGuideReplies.js';
import { formatToolResultForModel } from '#src/use-cases/chat/chatAssembly.js';
import { assertGrounded } from '#src/use-cases/resume/resumeGrounding.js';
import { educations } from '#src/seed/data/educations.js';
import { workExperiences } from '#src/seed/data/workExperiences.js';

describe('fake LLM completions route — LLM_PROVIDER_MODE=fake', () => {
  let testApp: TestApp;
  const originalMode = process.env[ENV.LLM_PROVIDER_MODE];

  beforeAll(async () => {
    process.env[ENV.LLM_PROVIDER_MODE] = LLM_PROVIDER_MODE.FAKE;
    testApp = await buildTestApp();
  });

  afterAll(async () => {
    if (originalMode === undefined) delete process.env[ENV.LLM_PROVIDER_MODE];
    else process.env[ENV.LLM_PROVIDER_MODE] = originalMode;
    await testApp.cleanup();
  });

  it('replies with an SSE-framed stream when the request carries tools (chat, JEF-239)', async () => {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/llm-test/fake/chat/completions',
      payload: {
        model: 'fake-model',
        messages: [{ role: 'user', content: 'hi' }],
        stream: true,
        tools: [{ type: 'function', function: { name: 'list_applications' } }],
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/event-stream');
    expect(res.body).toContain('Fake assistant reply for e2e testing.');
    expect(res.body.trim().endsWith('data: [DONE]')).toBe(true);
  });

  it('replies with practice questions for the practice question prompt (JEF-393)', async () => {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/llm-test/fake/chat/completions',
      payload: {
        model: 'fake-model',
        messages: [
          { role: 'system', content: `You are a coach. ${MOCK_INTERVIEW_PROMPT_TASK.QUESTIONS}.` },
          { role: 'user', content: 'Write 3 practice questions' },
        ],
      },
    });

    const content = JSON.parse(res.json().choices[0].message.content);
    expect(content.questions).toHaveLength(3);
  });

  it('replies with a CV profile for the CV import prompt (JEF-461)', async () => {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/llm-test/fake/chat/completions',
      payload: {
        model: 'fake-model',
        messages: [
          {
            role: 'system',
            content: `You are a parser. Your task is to ${CV_IMPORT_PROMPT_TASK}.`,
          },
          { role: 'user', content: 'Jane Doe, Senior Engineer at Acme Corp' },
        ],
      },
    });

    const content = JSON.parse(res.json().choices[0].message.content);
    expect(content.workExperiences[0]).toMatchObject({
      company: 'Acme Corp',
      title: 'Senior Engineer',
      startDate: '2020-03',
      endDate: 'Present',
    });
    expect(content.educations).toHaveLength(1);
    expect(content.skills.map((s: { name: string }) => s.name)).toContain('TypeScript');
  });

  it('replies with a plain-text answer for the practice answer prompt (JEF-393)', async () => {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/llm-test/fake/chat/completions',
      payload: {
        model: 'fake-model',
        messages: [
          { role: 'system', content: `You are a coach. ${MOCK_INTERVIEW_PROMPT_TASK.ANSWER}.` },
          { role: 'user', content: 'Interview question: why us?' },
        ],
      },
    });

    const content: string = res.json().choices[0].message.content;
    expect(content.length).toBeGreaterThan(10);
    expect(() => JSON.parse(content)).toThrow();
  });

  it('replies with cited talking points for the talking points prompt (JEF-394)', async () => {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/llm-test/fake/chat/completions',
      payload: {
        model: 'fake-model',
        messages: [
          {
            role: 'system',
            content: `You are a coach. ${MOCK_INTERVIEW_PROMPT_TASK.TALKING_POINTS}.`,
          },
          { role: 'user', content: 'Interview question: why us?' },
        ],
      },
    });

    const content = JSON.parse(res.json().choices[0].message.content);
    expect(content.points.length).toBeGreaterThan(0);
    for (const entry of content.points) {
      expect(entry.point).toBeTruthy();
      expect(entry.source).toBeTruthy();
    }
  });

  it('replies with the canned resume JSON when the request carries no tools (complete)', async () => {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/llm-test/fake/chat/completions',
      payload: {
        model: 'fake-model',
        messages: [{ role: 'user', content: 'tailor this resume' }],
        max_tokens: 2048,
      },
    });

    expect(res.statusCode).toBe(200);
    const content = JSON.parse(res.json().choices[0].message.content);
    expect(content.experience[0]).toMatchObject({ company: 'Acme Corp', title: 'Senior Engineer' });
    expect(content.education[0]).toMatchObject({ institution: 'State University' });
  });

  const complete = async (messages: Array<{ role: string; content: unknown }>): Promise<string> => {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/llm-test/fake/chat/completions',
      payload: { model: 'fake-model', messages },
    });
    return res.json().choices[0].message.content;
  };

  it('replies with a resume match the use case can read (JEF-714)', async () => {
    const content = await complete(
      resumeMatchPrompt.build({ jobDescription: 'Full stack role', resumeText: 'React, Node.js' }),
    );

    const parsed = resumeMatchResponseSchema.parse(JSON.parse(content));
    expect(parsed.matchPercentage).toBeGreaterThan(0);
    expect(parsed.matchedKeywords?.length).toBeGreaterThan(0);
    expect(parsed.missingKeywords?.length).toBeGreaterThan(0);
  });

  it('matches and polishes the generated demo resume against what it says (JEF-715)', async () => {
    const resumeText =
      'Software Engineer who built and maintained a SaaS dashboard and a customer-facing web app, working with React, Node.js and PostgreSQL.';
    const content = await complete(
      resumeMatchPrompt.build({ jobDescription: 'Full stack role', resumeText }),
    );

    const parsed = resumeMatchResponseSchema.parse(JSON.parse(content));
    expect(parsed.matchedKeywords).toContain('SaaS');
    expect(parsed.matchedKeywords).not.toContain('GraphQL');
    expect(parsed.missingKeywords).toContain('GraphQL');

    const polished = await complete(
      polishDraftPrompt.build({
        type: 'resume',
        text: resumeText,
        instructions: null,
        customAiPrompt: null,
      }),
    );
    expect(polished.startsWith('## Summary')).toBe(true);
  });

  it("replies with a resume grounded in the demo account's profile (JEF-715)", async () => {
    const content = await complete(
      resumePrompt.build({
        app: { company: 'TechCorp', role: 'Full Stack Developer' },
        profileText: workExperiences.map((w) => `${w.title}, ${w.company}`).join('\n'),
        applicationContext: '',
        crossApplicationContext: '',
        customAiPrompt: null,
      }),
    );

    const resume = JSON.parse(content);
    expect(resume.experience[0].company).toBe(workExperiences[0]!.company);
    expect(() =>
      assertGrounded(resume, {
        workExperiences,
        educations,
        skills: [],
        certifications: [],
        languages: [],
        projects: [],
        awards: [],
      } as unknown as Parameters<typeof assertGrounded>[1]),
    ).not.toThrow();
  });

  it('keeps the e2e reply for other requests that carry the demo profile', async () => {
    const content = await complete([
      { role: 'system', content: 'You are a professional cover letter writer.' },
      { role: 'user', content: 'Junior Developer, Digital Agency Co.' },
    ]);

    expect(JSON.parse(content).summary).toBe('Experienced engineer.');
  });

  it('replies with a markdown company briefing (JEF-716)', async () => {
    const messages = companyBriefingPrompt.build({
      app: { company: 'TechCorp', role: 'Full Stack Developer' },
      customAiPrompt: null,
    });
    expect(JSON.stringify(messages)).toContain(COMPANY_BRIEFING_PROMPT_TASK);

    const content = await complete(messages);

    expect(content.startsWith('## Company overview')).toBe(true);
    expect(content).toContain('## Talking points');
  });

  describe('the assistant guide conversation (JEF-729)', () => {
    const APPLICATIONS = {
      items: [
        { id: 'app-shop', company: 'Shopify', role: 'Staff Engineer' },
        { id: 'app-tech', company: 'TechCorp', role: 'Full Stack Developer' },
      ],
    };
    const toolRound = (name: string, result: unknown) => [
      { role: 'assistant', content: '' },
      { role: 'tool', content: formatToolResultForModel(name, result) },
    ];

    /** One chat round, read back the way the OpenAI-compatible adapter reads it. */
    const chat = async (userMessage: string, after: unknown[] = []) => {
      const res = await testApp.app.inject({
        method: 'POST',
        url: '/llm-test/fake/chat/completions',
        payload: {
          model: 'fake-model',
          messages: [{ role: 'user', content: userMessage }, ...after],
          stream: true,
          tools: [{ type: 'function', function: { name: 'list_applications' } }],
        },
      });
      const delta = JSON.parse(res.body.split('\n\n')[0]!.replace(/^data: /, '')).choices[0].delta;
      const call = delta.tool_calls?.[0]?.function;
      return {
        content: delta.content as string | undefined,
        tool: call?.name as string | undefined,
        args: call ? JSON.parse(call.arguments) : undefined,
      };
    };

    it('lists the interviewing applications before answering the question', async () => {
      const first = await chat(GUIDE_CHAT_QUESTION);
      expect(first).toMatchObject({ tool: 'list_applications', args: { status: 'interviewing' } });

      const answer = await chat(GUIDE_CHAT_QUESTION, toolRound('list_applications', APPLICATIONS));
      expect(answer.tool).toBeUndefined();
      expect(answer.content).toContain('**Shopify**: Staff Engineer');
      expect(answer.content).toContain('**TechCorp**: Full Stack Developer');
    });

    it('proposes a note on the TechCorp application, then says it needs confirming', async () => {
      expect((await chat(GUIDE_CHAT_CHANGE_REQUEST)).tool).toBe('list_applications');

      const listed = toolRound('list_applications', APPLICATIONS);
      expect(await chat(GUIDE_CHAT_CHANGE_REQUEST, listed)).toMatchObject({
        tool: 'create_note',
        args: { applicationId: 'app-tech', content: GUIDE_CHAT_NOTE },
      });

      const reply = await chat(GUIDE_CHAT_CHANGE_REQUEST, [
        ...listed,
        ...toolRound('create_note', { status: 'proposed', proposalId: 'p1' }),
      ]);
      expect(reply.tool).toBeUndefined();
      expect(reply.content).toContain('Confirm');
    });

    it.each([
      ['there is no TechCorp application', toolRound('list_applications', { items: [] })],
      ['the tool failed', toolRound('list_applications', { error: 'Tool call failed' })],
      ['the note was refused', toolRound('create_note', { error: 'Tool call failed' })],
    ])('falls back to the e2e reply when %s', async (_case, after) => {
      expect(await chat(GUIDE_CHAT_CHANGE_REQUEST, after)).toMatchObject({
        content: 'Fake assistant reply for e2e testing.',
        tool: undefined,
      });
    });

    it('keeps the e2e reply for a message that only resembles the guide', async () => {
      expect(await chat(`${GUIDE_CHAT_QUESTION} Please.`)).toMatchObject({
        content: 'Fake assistant reply for e2e testing.',
        tool: undefined,
      });
    });

    it('looks only at the newest user message', async () => {
      const reply = await chat(GUIDE_CHAT_CHANGE_REQUEST, [{ role: 'user', content: 'hi' }]);
      expect(reply.content).toBe('Fake assistant reply for e2e testing.');
    });
  });
});
