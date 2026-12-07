/**
 * The downloadable skills (JEF-733), in the order they are shown. The card text
 * is translated; what the agent reads is `content/skills/<slug>/SKILL.md`, which
 * is not. `skillContent.test.ts` keeps this list and that folder in step.
 */
export const SKILL_CARDS = [
  {
    slug: 'weekly-job-search-review',
    titleKey: 'landing.mcp.skillWeeklyReviewTitle',
    descriptionKey: 'landing.mcp.skillWeeklyReviewDescription',
  },
  {
    slug: 'interview-prep-brief',
    titleKey: 'landing.mcp.skillInterviewPrepTitle',
    descriptionKey: 'landing.mcp.skillInterviewPrepDescription',
  },
  {
    slug: 'log-job-from-posting',
    titleKey: 'landing.mcp.skillLogJobTitle',
    descriptionKey: 'landing.mcp.skillLogJobDescription',
  },
] as const;
