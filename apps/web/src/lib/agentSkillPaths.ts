/**
 * Where an agent skill downloads from (JEF-733). Kept apart from
 * `agentSkills.ts`, which bundles every `SKILL.md` and the zip library for the
 * server route: pages import this file, so none of that reaches the browser.
 */

export const SKILL_ZIP_SUFFIX = '.zip';

/** The route behind it is `routes/skills/$file.ts`. */
export function skillZipPath(slug: string): string {
  return `/skills/${slug}${SKILL_ZIP_SUFFIX}`;
}
