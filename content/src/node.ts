import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractImages,
  GUIDE_SLUG_PATTERN,
  newestFirst,
  parseArticle,
  parseArticleBacklog,
  parseBacklog,
  parseGuide,
  parseSkill,
  SKILL_SLUG_PATTERN,
  type Article,
  type ArticleBacklogEntry,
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
export const ARTICLES_DIR = join(CONTENT_ROOT, 'articles', 'en');
export const ARTICLE_BACKLOG_FILE = join(CONTENT_ROOT, 'articles', 'backlog.yml');

/** The curated topic backlog (JEF-533). Throws on a bad entry or a repeated slug. */
export function listBacklog(): BacklogEntry[] {
  return existsSync(BACKLOG_FILE) ? parseBacklog(readFileSync(BACKLOG_FILE, 'utf8')) : [];
}

/** The article topics (JEF-722), under the same rules. */
export function listArticleBacklog(): ArticleBacklogEntry[] {
  return existsSync(ARTICLE_BACKLOG_FILE)
    ? parseArticleBacklog(readFileSync(ARTICLE_BACKLOG_FILE, 'utf8'))
    : [];
}

/**
 * Every `<collection>/en/<slug>/index.md`, sorted newest first. Drafts are left
 * out unless `includeDrafts`. Throws on a bad slug or frontmatter.
 */
function listCollection<T extends { frontmatter: { date: string; draft?: boolean } }>(
  collection: 'guides' | 'articles',
  parse: (raw: string, slug: string) => T,
  includeDrafts: boolean,
  root: string = CONTENT_ROOT,
): (T & { slug: string })[] {
  const dir = join(root, collection, 'en');
  if (!existsSync(dir)) return [];
  const items: (T & { slug: string })[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    const file = `${collection}/en/${slug}/index.md`;
    if (!GUIDE_SLUG_PATTERN.test(slug)) throw new Error(`${file}: invalid slug "${slug}"`);
    let parsed;
    try {
      parsed = parse(readFileSync(join(root, file), 'utf8'), slug);
    } catch (error) {
      throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
    }
    if (parsed.frontmatter.draft && !includeDrafts) continue;
    items.push({ slug, ...parsed });
  }
  return items.sort(newestFirst);
}

export function listGuides({ includeDrafts = false } = {}): Guide[] {
  return listCollection('guides', parseGuide, includeDrafts);
}

/**
 * Also throws when an article shows an image that is not in its folder. `root`
 * is the content folder, so a test can point it at one with a mistake in it.
 */
export function listArticles({ includeDrafts = false, root = CONTENT_ROOT } = {}): Article[] {
  const parse = (raw: string, slug: string) => {
    const article = parseArticle(raw);
    for (const { src } of extractImages(article.body)) {
      if (!existsSync(join(root, 'articles', 'en', slug, src))) {
        throw new Error(`no file for image "${src}"`);
      }
    }
    return article;
  };
  return listCollection('articles', parse, includeDrafts, root);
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

/**
 * The same for `/articles/<slug>`. It reads every article, drafts included, so
 * one with a mistake in it stops the build (`vite.config.ts` calls this).
 */
export function articleRouteRules(): Record<string, { prerender: true }> {
  return Object.fromEntries(
    listArticles().map((a) => [`/articles/${a.slug}`, { prerender: true }]),
  );
}
