import { newestFirst, parseArticle, type Article, type ArticleSummary } from '@trakwyn/content';

/**
 * The articles (JEF-722): Markdown files under `content/articles/en/<slug>/`.
 *
 * `lib/guides.ts` puts the text of every guide in a bundle that every page
 * downloads. Articles are meant to keep coming, so each one stays a chunk of
 * its own, read by the loader of the page that shows it. `articleRouteRules()`
 * reads them all when the build starts, so a mistake in one still fails it.
 */

const ROOT = '../../../../content/articles/en';

const MARKDOWN = import.meta.glob<string>('../../../../content/articles/en/*/index.md', {
  query: '?raw',
  import: 'default',
});

const IMAGES = import.meta.glob<string>('../../../../content/articles/en/*/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
});

/** One article, or undefined when there is none or it is a draft in production. */
export async function loadArticle(
  slug: string,
  files: Record<string, () => Promise<string>> = MARKDOWN,
  includeDrafts: boolean = import.meta.env.DEV,
): Promise<Article | undefined> {
  const path = `${ROOT}/${slug}/index.md`;
  if (!Object.hasOwn(files, path)) return undefined;
  const article = parseArticle(await files[path]());
  if (article.frontmatter.draft && !includeDrafts) return undefined;
  return { slug, ...article };
}

/** Every article without its text, newest first. */
export async function loadArticleList(
  files: Record<string, () => Promise<string>> = MARKDOWN,
  includeDrafts: boolean = import.meta.env.DEV,
): Promise<ArticleSummary[]> {
  const slugs = Object.keys(files).map((path) =>
    path.slice(`${ROOT}/`.length, -'/index.md'.length),
  );
  const articles = await Promise.all(slugs.map((slug) => loadArticle(slug, files, includeDrafts)));
  return articles
    .filter((article) => article !== undefined)
    .map(({ slug, frontmatter }) => ({ slug, frontmatter }))
    .sort(newestFirst);
}

/** The URL of `./file.webp` in an article's folder, or undefined when absent. */
export function articleImageUrl(
  slug: string,
  src: string,
  images: Record<string, string> = IMAGES,
): string | undefined {
  return images[`${ROOT}/${slug}/${src.replace(/^\.\//, '')}`];
}
