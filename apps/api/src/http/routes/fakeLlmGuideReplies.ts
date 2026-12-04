import {
  COMPANY_BRIEFING_PROMPT_TASK,
  POLISH_DRAFT_PROMPT_TASK,
  RESUME_MATCH_PROMPT_TASK,
  RESUME_PROMPT_TASK,
} from '#src/use-cases/constants.js';

/*
 * Canned replies that show up in the guide screenshots (JEF-714, 715, 716), so
 * they read like real answers about the seeded demo account. The resume names
 * only employers and a school from that account's profile, or the resume use
 * case would refuse it as invented history.
 */

const RESUME_MATCH = {
  matchPercentage: 74,
  matchedKeywords: ['React', 'Node.js', 'PostgreSQL', 'GraphQL'],
  missingKeywords: ['SaaS', 'Automated testing'],
  summary:
    'The resume covers the core stack the role asks for. Say more about testing and about the products you ran for paying customers.',
};

const SEEDED_RESUME = {
  summary:
    'Software Engineer who built and maintained a SaaS dashboard and a customer-facing web app, working with React, Node.js and PostgreSQL.',
  experience: [
    {
      company: 'Acme Corp',
      title: 'Software Engineer',
      period: '2022 - 2024',
      bullets: [
        'Built and maintained the main SaaS dashboard.',
        'Led the migration from class components to React hooks.',
        'Mentored 2 junior engineers.',
      ],
    },
    {
      company: 'TechStartup Inc.',
      title: 'Frontend Developer',
      period: '2020 - 2022',
      bullets: [
        'Developed the customer-facing web app from 0 to 1.',
        'Implemented real-time collaboration features using WebSockets.',
      ],
    },
    {
      company: 'Digital Agency Co.',
      title: 'Junior Developer',
      period: '2018 - 2020',
      bullets: ['Built responsive websites and e-commerce storefronts for clients.'],
    },
  ],
  education: [
    {
      institution: 'University of California, Berkeley',
      qualification: 'B.S. Computer Science',
      period: '2014 - 2018',
    },
  ],
  skills: [
    { category: 'Languages', items: ['TypeScript', 'JavaScript', 'SQL'] },
    { category: 'Frameworks', items: ['React', 'Node.js', 'PostgreSQL'] },
  ],
};

/** The match for `SEEDED_RESUME` itself, so its keywords agree with what that resume says. */
const SEEDED_RESUME_MATCH = {
  matchPercentage: 81,
  matchedKeywords: ['React', 'Node.js', 'PostgreSQL', 'SaaS'],
  missingKeywords: ['GraphQL', 'Automated testing'],
  summary:
    'The resume shows the core stack and work on a SaaS product. Say more about testing, and name GraphQL if you have used it.',
};

/** What Polish suggests for `SEEDED_RESUME`: tighter wording, the same facts. */
const POLISHED_SEEDED_RESUME = `## Summary

Software Engineer with SaaS dashboard and customer-facing web app experience in React, Node.js and PostgreSQL.

## Experience

### Software Engineer, Acme Corp (2022 - 2024)

- Built and maintained the main SaaS dashboard.
- Led the move from class components to React hooks.
- Mentored 2 junior engineers.`;

/** Only the seeded demo profile has this employer; other resume requests keep the e2e reply. */
const SEEDED_PROFILE_MARKER = 'Digital Agency Co.';

const COMPANY_BRIEFING = `## Company overview

**TechCorp** runs a software-as-a-service platform that businesses use day to day. The job description is the only source for this briefing.

## Culture signals

- A full stack role suggests small teams that own features end to end.
- A platform with many business customers is likely to value reliability.

## Likely interview style

A recruiter call, a technical interview with system design, then a conversation with the hiring manager is common for roles like this.

## Talking points

- A SaaS product you built or maintained, and what you changed in it.
- How you move between the frontend and the backend.
- A question about how the team is growing.`;

export function fakeGuideReply(system: string, user: string): string | null {
  const isSeededResume = user.includes(SEEDED_RESUME.summary);
  if (system.includes(RESUME_MATCH_PROMPT_TASK)) {
    return JSON.stringify(isSeededResume ? SEEDED_RESUME_MATCH : RESUME_MATCH);
  }
  if (system.includes(POLISH_DRAFT_PROMPT_TASK) && isSeededResume) return POLISHED_SEEDED_RESUME;
  if (system.includes(COMPANY_BRIEFING_PROMPT_TASK)) return COMPANY_BRIEFING;
  if (system.includes(RESUME_PROMPT_TASK) && user.includes(SEEDED_PROFILE_MARKER)) {
    return JSON.stringify(SEEDED_RESUME);
  }
  return null;
}

/*
 * The assistant guide's conversation (JEF-729), matched on its exact messages;
 * every other chat request keeps the e2e reply. Each turn reads the rows from a
 * real `list_applications` round, so the reply and the proposal card show the
 * account's own data. content/guides/en/chat-with-your-job-search/ types the
 * same two messages.
 */
export const GUIDE_CHAT_QUESTION = 'Which applications am I interviewing for?';
export const GUIDE_CHAT_CHANGE_REQUEST =
  'Add a note to my TechCorp application: ask how new engineers are onboarded.';
export const GUIDE_CHAT_NOTE = 'Ask how new engineers are onboarded.';
const GUIDE_CHAT_COMPANY = 'TechCorp';

export type FakeChatTurn = { content: string } | { tool: string; args: Record<string, unknown> };

interface ListedApplication {
  id: string;
  company: string;
  role: string;
}

/** What a tool returned, out of the fence `formatToolResultForModel` puts around it. */
function readToolResult(message: unknown): { name: string; result: unknown } | null {
  const match = /^<tool_result name="(\w+)">\n([\s\S]*)\n<\/tool_result>$/.exec(String(message));
  return match ? { name: match[1]!, result: JSON.parse(match[2]!) } : null;
}

export function fakeGuideChatTurn(
  messages: Array<{ role?: string; content?: unknown }>,
): FakeChatTurn | null {
  const asked = messages.map((m) => m.role).lastIndexOf('user');
  const request = messages[asked]?.content;
  if (request !== GUIDE_CHAT_QUESTION && request !== GUIDE_CHAT_CHANGE_REQUEST) return null;

  const results = messages.slice(asked + 1).filter((m) => m.role === 'tool');
  const lastResult = results[results.length - 1];
  if (!lastResult) return { tool: 'list_applications', args: { status: 'interviewing' } };

  const tool = readToolResult(lastResult.content);
  if (tool?.name === 'create_note') {
    const { status } = tool.result as { status?: string };
    return status === 'proposed'
      ? {
          content:
            'I have proposed the note below. It is not saved yet: press **Confirm** to add it, or **Dismiss** to discard it.',
        }
      : null;
  }

  const items = (tool?.result as { items?: ListedApplication[] } | undefined)?.items ?? [];
  if (request === GUIDE_CHAT_QUESTION) {
    if (items.length === 0) return null;
    const rows = items.map((a) => `- **${a.company}**: ${a.role}`).join('\n');
    return { content: `These applications are at the interviewing stage:\n\n${rows}` };
  }
  const target = items.find((a) => a.company === GUIDE_CHAT_COMPANY);
  return target
    ? { tool: 'create_note', args: { applicationId: target.id, content: GUIDE_CHAT_NOTE } }
    : null;
}
