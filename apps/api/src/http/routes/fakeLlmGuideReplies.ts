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
