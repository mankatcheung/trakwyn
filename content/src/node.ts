import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GUIDE_SLUG_PATTERN,
  parseBacklog,
  parseGuide,
  parseSkill,
  SKILL_SLUG_PATTERN,
  type BacklogEntry,
  type Guide,
  type Skill,
} from './index.ts';

/** Node-only: the repo's `content/` folder. Browser code uses import.meta.glob. */
// `import.meta.dirname` first: under jsdom (Vitest) `import.meta.url` is not a file URL.
const SRC_DIR = import.meta.dirname ?? dirname(fileURLToPath(import.meta.url));
export const CONTENT_ROOT = join(SRC_DIR, '..');
export const GUIDES_DIR = join(CONTENT_ROOT, 'guides', 'en');
export const BACKLOG_FILE = join(CONTENT_ROOT, 'guides', 'backlog.yml');

/** The curated topic backlog (JEF-533). Throws on a bad entry or a repeated slug. */
export function listBacklog(): BacklogEntry[] {
  return existsSync(BACKLOG_FILE) ? parseBacklog(readFileSync(BACKLOG_FILE, 'utf8')) : [];
}

/**
 * Every guide under `guides/en/<slug>/index.md`, sorted newest first. Drafts
 * are left out unless `includeDrafts`. Throws on a bad slug or frontmatter.
 */
export function listGuides({ includeDrafts = false } = {}): Guide[] {
  if (!existsSync(GUIDES_DIR)) return [];
  const guides: Guide[] = [];
  for (const entry of readdirSync(GUIDES_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    if (!GUIDE_SLUG_PATTERN.test(slug)) throw new Error(`Invalid guide slug "${slug}"`);
    const file = join(GUIDES_DIR, slug, 'index.md');
    let parsed;
    try {
      parsed = parseGuide(readFileSync(file, 'utf8'));
    } catch (error) {
      throw new Error(`guides/en/${slug}/index.md: ${(error as Error).message}`, { cause: error });
    }
    if (parsed.frontmatter.draft && !includeDrafts) continue;
    guides.push({ slug, ...parsed });
  }
  return guides.sort(
    (a, b) => b.frontmatter.date.localeCompare(a.frontmatter.date) || a.slug.localeCompare(b.slug),
  );
}

export const SKILLS_DIR = join(CONTENT_ROOT, 'skills');

/**
 * Every skill under `skills/<slug>/SKILL.md` (JEF-733), sorted by slug. Throws
 * on a bad slug, bad frontmatter or a `name` that is not the folder name.
 */
export function listSkills(): Skill[] {
  if (!existsSync(SKILLS_DIR)) return [];
  const skills: Skill[] = [];
  for (const entry of readdirSync(SKILLS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    if (!SKILL_SLUG_PATTERN.test(slug)) throw new Error(`Invalid skill slug "${slug}"`);
    const raw = readFileSync(join(SKILLS_DIR, slug, 'SKILL.md'), 'utf8');
    let parsed;
    try {
      parsed = parseSkill(raw);
    } catch (error) {
      throw new Error(`skills/${slug}/SKILL.md: ${(error as Error).message}`, { cause: error });
    }
    if (parsed.frontmatter.name !== slug) {
      throw new Error(
        `skills/${slug}/SKILL.md: name "${parsed.frontmatter.name}" is not "${slug}"`,
      );
    }
    skills.push({ slug, raw, ...parsed });
  }
  return skills.sort((a, b) => a.slug.localeCompare(b.slug));
}

/** nitro `routeRules` for every published guide page: `/guides/<slug>` prerendered. */
export function guideRouteRules(): Record<string, { prerender: true }> {
  return Object.fromEntries(listGuides().map((g) => [`/guides/${g.slug}`, { prerender: true }]));
}
