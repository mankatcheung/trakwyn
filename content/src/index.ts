import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

export * from './skills.ts';

/** Guide and article slugs are folder names: lowercase words joined by single hyphens. */
export const GUIDE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isoDate = z.union([
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD'),
  // The YAML parser reads an unquoted 2026-11-08 as a Date.
  z.date().transform((d) => d.toISOString().slice(0, 10)),
]);

/** The fields a guide and an article have in common. */
const sharedFields = {
  title: z.string().min(1).max(100),
  description: z.string().min(1).max(200),
  date: isoDate,
  updated: isoDate.optional(),
  tags: z.array(z.string().min(1)).min(1),
  draft: z.boolean().optional(),
};

/** A marketing feature page path, e.g. `/features/tracking`. */
const featurePage = z.string().regex(/^\/features(\/[a-z-]+)?$/, 'must be a /features page');

export const guideFrontmatterSchema = z.strictObject({
  ...sharedFields,
  /** The feature page linked at the end. */
  feature: featurePage.optional(),
});

export type GuideFrontmatter = z.infer<typeof guideFrontmatterSchema>;

/** Job-search advice (JEF-722). Unlike a guide it is not about the product, so it has a byline. */
export const articleFrontmatterSchema = z.strictObject({
  ...sharedFields,
  /** `Trakwyn` for the company, or a person's name. */
  author: z.string().min(1).max(80),
  /** The feature page linked at the end. */
  related: featurePage.optional(),
});

export type ArticleFrontmatter = z.infer<typeof articleFrontmatterSchema>;

interface ParsedContent<Frontmatter> {
  frontmatter: Frontmatter;
  body: string;
}

export type ParsedGuide = ParsedContent<GuideFrontmatter>;
export type ParsedArticle = ParsedContent<ArticleFrontmatter>;

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** Splits the leading `---` block from the Markdown and validates it. */
function parseContent<T>(raw: string, schema: z.ZodType<T>, kind: string): ParsedContent<T> {
  const match = FRONTMATTER.exec(raw);
  if (!match) throw new Error(`${kind} has no --- frontmatter block`);
  const frontmatter = schema.parse(parseYaml(match[1]) ?? {});
  return { frontmatter, body: raw.slice(match[0].length).trim() };
}

export function parseGuide(raw: string): ParsedGuide {
  return parseContent(raw, guideFrontmatterSchema, 'Guide');
}

/** Where the writer wants the sign-up box: this comment, on a line of its own. */
export const ARTICLE_CTA_MARKER = '<!-- cta -->';

export function parseArticle(raw: string): ParsedArticle {
  const article = parseContent(raw, articleFrontmatterSchema, 'Article');
  const parts = article.body.split(ARTICLE_CTA_MARKER);
  if (parts.length > 2) throw new Error(`Article has more than one ${ARTICLE_CTA_MARKER}`);
  // The page would print any other comment, such as a misspelt marker, as text.
  if (parts.some((part) => part.includes('<!--'))) {
    throw new Error(`Article has an HTML comment that is not ${ARTICLE_CTA_MARKER}`);
  }
  return article;
}

/** Relative image references (`./x.webp`) in a Markdown body, with alt text. */
export function extractImages(body: string): { alt: string; src: string }[] {
  // A linear scan, not one regex: `![` repeated many times would make a regex
  // with `[^\]]*` followed by `\](` run in polynomial time (CodeQL, JEF-531).
  // Every `![` before the same `]` shares that `]`, so a failed match skips
  // past it and nothing is scanned twice.
  const images: { alt: string; src: string }[] = [];
  const target = /^(\S+)(?:\s+"[^"]*")?$/;
  let pos = 0;
  for (;;) {
    const start = body.indexOf('![', pos);
    if (start < 0) break;
    const altEnd = body.indexOf(']', start + 2);
    if (altEnd < 0) break;
    pos = altEnd + 1;
    if (body[pos] !== '(') continue;
    const close = body.indexOf(')', pos + 1);
    if (close < 0) break;
    const parts = target.exec(body.slice(pos + 1, close));
    if (!parts) continue;
    images.push({ alt: body.slice(start + 2, altEnd), src: parts[1] });
    pos = close + 1;
  }
  return images;
}

export interface Guide extends ParsedGuide {
  slug: string;
}

export interface Article extends ParsedArticle {
  slug: string;
}

/** An article without its text: all that the list page and the feeds need. */
export type ArticleSummary = Omit<Article, 'body'>;

/** The sort order of every list of guides or articles. */
export function newestFirst(
  a: { slug: string; frontmatter: { date: string } },
  b: { slug: string; frontmatter: { date: string } },
): number {
  return b.frontmatter.date.localeCompare(a.frontmatter.date) || a.slug.localeCompare(b.slug);
}

/** Every tag these guides or articles use, once each, sorted. */
export function tagsOf(items: readonly { frontmatter: { tags: string[] } }[]): string[] {
  return [...new Set(items.flatMap((item) => item.frontmatter.tags))].sort();
}

/**
 * The names passed to `shot(page, '<name>')` in a guide's `guide.ts` (JEF-532).
 * Only a literal name counts: the script and the Markdown are matched by text,
 * so a computed name would hide a screenshot from the cross-check.
 */
export function extractShotNames(script: string): string[] {
  const names: string[] = [];
  const call = /\bshot\(\s*page\s*,\s*(['"])([a-z0-9]+(?:-[a-z0-9]+)*)\1/g;
  for (const match of script.matchAll(call)) names.push(match[2]);
  return names;
}

/** The image names (`./name.webp` without the extension) a guide's Markdown shows. */
export function imageNamesIn(body: string): string[] {
  return extractImages(body).flatMap(({ src }) => {
    const match = /^\.\/([^/]+)\.webp$/.exec(src);
    return match ? [match[1]] : [];
  });
}

export interface ShotMismatch {
  /** In `index.md` but never taken by the script. */
  missingFromScript: string[];
  /** Taken by the script but not shown in `index.md`. */
  missingFromMarkdown: string[];
  /** Taken more than once, so the later one overwrites the earlier. */
  duplicated: string[];
}

/** Compares a guide's Markdown images with the shots its script takes. */
export function compareShots(markdownNames: string[], scriptNames: string[]): ShotMismatch {
  const inMarkdown = new Set(markdownNames);
  const inScript = new Set(scriptNames);
  const seen = new Set<string>();
  const duplicated = new Set<string>();
  for (const name of scriptNames) {
    if (seen.has(name)) duplicated.add(name);
    seen.add(name);
  }
  return {
    missingFromScript: [...inMarkdown].filter((n) => !inScript.has(n)),
    missingFromMarkdown: [...inScript].filter((n) => !inMarkdown.has(n)),
    duplicated: [...duplicated],
  };
}

export function hasShotMismatch(m: ShotMismatch): boolean {
  return m.missingFromScript.length + m.missingFromMarkdown.length + m.duplicated.length > 0;
}

/**
 * One topic in `guides/backlog.yml` (JEF-533): a guide worth writing that the
 * drafting job may take when a release has nothing better. A person curates the
 * list; the job never adds to it.
 */
export const backlogEntrySchema = z.strictObject({
  /** The folder the guide will live in, so it must be a valid slug. */
  slug: z.string().regex(GUIDE_SLUG_PATTERN, 'lowercase words joined by single hyphens'),
  title: z.string().min(1).max(100),
  /** The product feature the guide shows, in plain words. */
  feature: z.string().min(1).max(100),
  /** What to cover and what to avoid. Optional. */
  notes: z.string().min(1).max(500).optional(),
});

export type BacklogEntry = z.infer<typeof backlogEntrySchema>;

/** One topic in `articles/backlog.yml` (JEF-722): an article worth writing. */
export const articleBacklogEntrySchema = z.strictObject({
  /** The folder the article will live in, so it must be a valid slug. */
  slug: z.string().regex(GUIDE_SLUG_PATTERN, 'lowercase words joined by single hyphens'),
  title: z.string().min(1).max(100),
  /** The feature page the article will link to. Optional, as in the article itself. */
  related: featurePage.optional(),
  /** What to cover and what to avoid. Optional. */
  notes: z.string().min(1).max(500).optional(),
});

export type ArticleBacklogEntry = z.infer<typeof articleBacklogEntrySchema>;

function parseTopics<T extends { slug: string }>(raw: string, schema: z.ZodType<T>): T[] {
  const entries = z.array(schema).parse(parseYaml(raw) ?? []);
  const seen = new Set<string>();
  for (const { slug } of entries) {
    if (seen.has(slug)) throw new Error(`Backlog slug "${slug}" appears twice`);
    seen.add(slug);
  }
  return entries;
}

/** Parses `guides/backlog.yml`: a list of entries with no repeated slug. */
export function parseBacklog(raw: string): BacklogEntry[] {
  return parseTopics(raw, backlogEntrySchema);
}

/** Parses `articles/backlog.yml`, under the same rules. */
export function parseArticleBacklog(raw: string): ArticleBacklogEntry[] {
  return parseTopics(raw, articleBacklogEntrySchema);
}
