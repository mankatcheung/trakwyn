/**
 * The downloadable skills (JEF-733), in the order they are shown. The card text
 * is translated; what the agent reads is `content/skills/<slug>/SKILL.md`, which
 * is not. `scope` repeats the file's `metadata.scope` so a page need not bundle
 * the skill files to show a badge; `skillContent.test.ts` keeps the two equal,
 * and keeps this list and that folder in step.
 */
export const SKILL_CARDS = [
  {
    slug: 'weekly-job-search-review',
    scope: 'read',
    titleKey: 'landing.mcp.skillWeeklyReviewTitle',
    descriptionKey: 'landing.mcp.skillWeeklyReviewDescription',
  },
  {
    slug: 'interview-prep-brief',
    scope: 'read',
    titleKey: 'landing.mcp.skillInterviewPrepTitle',
    descriptionKey: 'landing.mcp.skillInterviewPrepDescription',
  },
  {
    slug: 'log-job-from-posting',
    scope: 'full',
    titleKey: 'landing.mcp.skillLogJobTitle',
    descriptionKey: 'landing.mcp.skillLogJobDescription',
  },
] as const;
