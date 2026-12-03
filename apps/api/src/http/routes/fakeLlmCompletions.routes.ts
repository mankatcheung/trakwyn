import type { RouteDefinition } from '#src/http/ports/RouteDefinition.js';
import { ROUTES } from '#src/http/constants.js';
import {
  fakeGuideChatTurn,
  fakeGuideReply,
  type FakeChatTurn,
} from '#src/http/routes/fakeLlmGuideReplies.js';
import {
  CV_IMPORT_PROMPT_TASK,
  MOCK_INTERVIEW_PROMPT_TASK,
  POLISH_DRAFT_PROMPT_TASK,
  POSTING_REQUIREMENTS_PROMPT_TASK,
} from '#src/use-cases/constants.js';

const FAKE_CHAT_REPLY = 'Fake assistant reply for e2e testing.';

const FAKE_POSTING_REQUIREMENTS = {
  mustHave: [
    '3+ years of professional software development',
    'Experience running services in production',
  ],
  niceToHave: ['Experience mentoring other engineers'],
  keywords: ['TypeScript', 'PostgreSQL', 'Kubernetes', 'CI/CD'],
  seniority: 'Senior',
};

const FAKE_MOCK_QUESTIONS = {
  questions: [
    'Tell me about a system you designed that had to scale.',
    'How do you decide between shipping fast and paying down technical debt?',
    'Describe a time you disagreed with a teammate and how you resolved it.',
  ],
};
const FAKE_TALKING_POINTS = {
  points: [
    { point: 'Mention the distributed systems you built', source: 'Senior Engineer at Acme Corp' },
    { point: 'Describe shipping the billing platform', source: 'Software Engineer at Globex' },
  ],
};
const FAKE_MOCK_ANSWER =
  'I would start by clarifying the goal, then walk through the trade-offs I weighed and what I learned.';

const FAKE_POLISHED_DRAFT =
  '# Polished draft\n\nA tighter, clearer version of your text, with the same facts.';

/** What the CV import (JEF-461) reads out of any CV in dev and e2e: two roles, one degree, three skills. */
const FAKE_CV_PROFILE = {
  contact: {
    phone: '+44 20 7946 0958',
    location: 'London, UK',
    links: ['https://www.linkedin.com/in/demo-user'],
  },
  workExperiences: [
    {
      company: 'Acme Corp',
      title: 'Senior Engineer',
      location: 'Remote',
      startDate: '2020-03',
      endDate: 'Present',
      description: 'Built distributed systems.',
    },
    {
      company: 'Globex',
      title: 'Software Engineer',
      location: 'London',
      startDate: '2016-06',
      endDate: '2020-02',
      description: 'Shipped the billing platform.',
    },
  ],
  educations: [
    {
      institution: 'State University',
      degree: 'BS',
      field: 'Computer Science',
      startDate: '2012-09',
      endDate: '2016-05',
      description: null,
    },
  ],
  skills: [
    { name: 'TypeScript', category: 'Language', proficiency: 'expert' },
    { name: 'PostgreSQL', category: 'Database', proficiency: null },
    { name: 'Communication', category: 'Soft skill', proficiency: null },
  ],
};

/**
 * The OpenAI streaming chunk shape `OpenAICompatibleLLMProvider.
 * completeWithToolsStream()` parses (JEF-239) — one delta chunk carrying the
 * whole canned reply or one whole tool call, then a finish chunk, then the
 * `[DONE]` sentinel. Sent as a single `.send()` body rather than genuinely
 * streamed in pieces: this fake endpoint stays on the
 * `RouteDefinition`/`IHttpResponse` abstraction (a real SSE endpoint needs
 * incremental raw-response writes that port doesn't support — see
 * `ROUTES.CHAT_STREAM`'s doc comment), and the consuming parser only cares
 * that the bytes form valid SSE frames, not how many `fetch()` reads they
 * arrived in.
 */
function fakeChatStreamBody(turn: FakeChatTurn): string {
  const delta =
    'content' in turn
      ? { content: turn.content }
      : {
          tool_calls: [
            {
              index: 0,
              id: `fake_${turn.tool}`,
              type: 'function',
              function: { name: turn.tool, arguments: JSON.stringify(turn.args) },
            },
          ],
        };
  const deltaChunk = JSON.stringify({ choices: [{ delta: { role: 'assistant', ...delta } }] });
  const finishChunk = JSON.stringify({
    choices: [{ delta: {}, finish_reason: 'content' in turn ? 'stop' : 'tool_calls' }],
  });
  return `data: ${deltaChunk}\n\ndata: ${finishChunk}\n\ndata: [DONE]\n\n`;
}

/**
 * A same-origin stand-in for a real OpenAI-compatible `/chat/completions`
 * endpoint, registered only when `LLM_PROVIDER_MODE=fake`. Not a new
 * provider type on the backend or a new option in Settings → AI's provider
 * dropdown — an e2e test (or a developer) points the existing "Custom
 * (OpenAI-compatible)" provider's own base URL here, the same real mechanism
 * self-hosted/OpenAI-compatible endpoints already use in production.
 *
 * Two canned response shapes, chosen by whether the request carries `tools`:
 * present means a chat request (`StreamChatWithAssistantUseCase`'s
 * `completeWithToolsStream`, always `stream: true` — JEF-239) — replies as
 * an SSE-framed stream with plain text and no tool calls, which ends the
 * tool-use loop after one round; only the assistant guide's two messages get
 * tool calls (`fakeGuideChatTurn`). Absent `tools` means a `complete()` call —
 * currently only GenerateResumeUseCase, which requires strict JSON matching
 * its schema and grounds every company/institution against the user's own
 * stored profile, so the canned resume below only works together with a
 * test that creates matching work-experience/education fixtures first.
 */
export function fakeLlmCompletionsRoutes(): RouteDefinition[] {
  return [
    {
      method: 'POST',
      path: ROUTES.LLM_FAKE_COMPLETIONS,
      handler: async (req, res) => {
        const body = req.body as
          { tools?: unknown; messages?: Array<{ role?: string; content?: unknown }> } | undefined;

        if (body?.tools) {
          res
            .status(200)
            .header('Content-Type', 'text/event-stream')
            .send(
              fakeChatStreamBody(
                fakeGuideChatTurn(body.messages ?? []) ?? { content: FAKE_CHAT_REPLY },
              ),
            );
          return;
        }

        // The practice-interview generators (JEF-393) say which task they are
        // in their system prompt; everything else gets the resume reply below.
        const system = (body?.messages ?? [])
          .filter((m) => m.role === 'system' && typeof m.content === 'string')
          .map((m) => m.content as string)
          .join('\n');
        if (system.includes(MOCK_INTERVIEW_PROMPT_TASK.QUESTIONS)) {
          res.send({
            choices: [
              { message: { content: JSON.stringify(FAKE_MOCK_QUESTIONS), tool_calls: [] } },
            ],
          });
          return;
        }
        if (system.includes(MOCK_INTERVIEW_PROMPT_TASK.TALKING_POINTS)) {
          res.send({
            choices: [
              { message: { content: JSON.stringify(FAKE_TALKING_POINTS), tool_calls: [] } },
            ],
          });
          return;
        }
        if (system.includes(MOCK_INTERVIEW_PROMPT_TASK.ANSWER)) {
          res.send({ choices: [{ message: { content: FAKE_MOCK_ANSWER, tool_calls: [] } }] });
          return;
        }
        const user = (body?.messages ?? [])
          .filter((m) => m.role === 'user' && typeof m.content === 'string')
          .map((m) => m.content as string)
          .join('\n');
        const guideReply = fakeGuideReply(system, user);
        if (guideReply) {
          res.send({ choices: [{ message: { content: guideReply, tool_calls: [] } }] });
          return;
        }

        if (system.includes(POLISH_DRAFT_PROMPT_TASK)) {
          res.send({ choices: [{ message: { content: FAKE_POLISHED_DRAFT, tool_calls: [] } }] });
          return;
        }
        if (system.includes(POSTING_REQUIREMENTS_PROMPT_TASK)) {
          res.send({
            choices: [
              { message: { content: JSON.stringify(FAKE_POSTING_REQUIREMENTS), tool_calls: [] } },
            ],
          });
          return;
        }
        if (system.includes(CV_IMPORT_PROMPT_TASK)) {
          res.send({
            choices: [{ message: { content: JSON.stringify(FAKE_CV_PROFILE), tool_calls: [] } }],
          });
          return;
        }

        const content = JSON.stringify({
          summary: 'Experienced engineer.',
          experience: [
            {
              company: 'Acme Corp',
              title: 'Senior Engineer',
              period: '2020 - Present',
              bullets: ['Built things.'],
            },
          ],
          education: [
            {
              institution: 'State University',
              qualification: 'BS Computer Science',
              period: '2016 - 2020',
            },
          ],
          skills: [{ category: 'Languages', items: ['TypeScript'] }],
        });

        res.send({ choices: [{ message: { content, tool_calls: [] } }] });
      },
    },
  ];
}
