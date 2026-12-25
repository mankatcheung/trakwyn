import type { ArticleSummary, Guide, GuideFrontmatter } from '@trakwyn/content';
import { isLocalizedPath, localizedAlternates } from '#/lib/localePaths';
import { OG_IMAGE, pageUrl, SITE_NAME } from '#/lib/seo';

/** What the feeds and the `Article` markup read from a guide or an article (JEF-722). */
interface FeedItem {
  slug: string;
  frontmatter: Pick<GuideFrontmatter, 'title' | 'description' | 'date' | 'updated' | 'tags'> & {
    author?: string;
  };
}

/**
 * schema.org `Article` markup for a guide or an article page (same data as the
 * visible page). A guide names no author, so it is published by the company.
 */
export function buildArticleJsonLd(
  item: FeedItem,
  path: string = guidePath(item.slug),
): Record<string, unknown> {
  const { title, description, date, updated, author = SITE_NAME } = item.frontmatter;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    datePublished: date,
    dateModified: updated ?? date,
    mainEntityOfPage: pageUrl(path),
    image: OG_IMAGE,
    author: { '@type': author === SITE_NAME ? 'Organization' : 'Person', name: author },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: pageUrl('/') },
  };
}

/** XML text/attribute escape. */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function guidePath(slug: string): string {
  return `/guides/${slug}`;
}

export function articlePath(slug: string): string {
  return `/articles/${slug}`;
}

interface SitemapPage {
  path: string;
  changefreq: 'monthly' | 'yearly';
  priority: number;
}

/**
 * The static pages in `/sitemap.xml` (it used to be a hand-written file in
 * `public/`). Guides and articles are added from the content folder, so only a
 * page that is neither needs a line here.
 */
export const STATIC_SITEMAP_PAGES: readonly SitemapPage[] = [
  { path: '/', changefreq: 'monthly', priority: 1.0 },
  { path: '/features', changefreq: 'monthly', priority: 0.9 },
  { path: '/pricing', changefreq: 'monthly', priority: 0.8 },
  { path: '/guides', changefreq: 'monthly', priority: 0.8 },
  { path: '/articles', changefreq: 'monthly', priority: 0.8 },
  { path: '/ai-mcp-setup', changefreq: 'monthly', priority: 0.6 },
  { path: '/features/tracking', changefreq: 'monthly', priority: 0.7 },
  { path: '/features/ai-assistant', changefreq: 'monthly', priority: 0.7 },
  { path: '/features/resume-cover-letter', changefreq: 'monthly', priority: 0.7 },
  { path: '/features/analytics', changefreq: 'monthly', priority: 0.7 },
  { path: '/register', changefreq: 'monthly', priority: 0.8 },
  { path: '/login', changefreq: 'monthly', priority: 0.5 },
  { path: '/forgot-password', changefreq: 'yearly', priority: 0.1 },
  { path: '/privacy', changefreq: 'yearly', priority: 0.3 },
  { path: '/terms', changefreq: 'yearly', priority: 0.3 },
  { path: '/accessibility', changefreq: 'yearly', priority: 0.1 },
];

function sitemapUrl(page: SitemapPage, publicPath: string, alternates: string[]): string {
  return [
    '  <url>',
    `    <loc>${escapeXml(pageUrl(publicPath))}</loc>`,
    ...alternates,
    `    <changefreq>${page.changefreq}</changefreq>`,
    `    <priority>${page.priority.toFixed(1)}</priority>`,
    '  </url>',
  ].join('\n');
}

/**
 * One `<url>` per indexed locale for a localized page (JEF-653), each listing
 * the whole set as `xhtml:link` alternates plus `x-default`. Sitemap
 * alternates have to be reciprocal, so every entry carries the same list.
 */
function localizedSitemapUrls(page: SitemapPage): string[] {
  const variants = localizedAlternates(page.path);
  const alternates = [
    ...variants.map(
      (v) =>
        `    <xhtml:link rel="alternate" hreflang="${v.locale}" href="${escapeXml(pageUrl(v.path))}"/>`,
    ),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(pageUrl(page.path))}"/>`,
  ];
  return variants.map((v) => sitemapUrl(page, v.path, alternates));
}

function contentSitemapUrl({ frontmatter }: FeedItem, path: string): string {
  return `  <url>\n    <loc>${escapeXml(pageUrl(path))}</loc>\n    <lastmod>${frontmatter.updated ?? frontmatter.date}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.6</priority>\n  </url>`;
}

export function buildSitemap(
  guides: readonly Guide[],
  articles: readonly ArticleSummary[] = [],
): string {
  const entries = [
    ...STATIC_SITEMAP_PAGES.flatMap((p) =>
      isLocalizedPath(p.path) ? localizedSitemapUrls(p) : [sitemapUrl(p, p.path, [])],
    ),
    ...guides.map((g) => contentSitemapUrl(g, guidePath(g.slug))),
    ...articles.map((a) => contentSitemapUrl(a, articlePath(a.slug))),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`;
}

export const RSS_TITLE = `${SITE_NAME} Guides`;
export const RSS_DESCRIPTION = 'How-to guides for tracking your job search with Trakwyn.';

export const ARTICLES_RSS_TITLE = `${SITE_NAME} Articles`;
export const ARTICLES_RSS_DESCRIPTION = 'Advice for running a job search, from Trakwyn.';

interface RssChannel {
  title: string;
  description: string;
  /** The list page. The feed is `rss.xml` under it. */
  listPath: string;
  pathOf: (slug: string) => string;
}

export function buildRss(guides: readonly Guide[]): string {
  return rssDocument(guides, {
    title: RSS_TITLE,
    description: RSS_DESCRIPTION,
    listPath: '/guides',
    pathOf: guidePath,
  });
}

export function buildArticlesRss(articles: readonly ArticleSummary[]): string {
  return rssDocument(articles, {
    title: ARTICLES_RSS_TITLE,
    description: ARTICLES_RSS_DESCRIPTION,
    listPath: '/articles',
    pathOf: articlePath,
  });
}

function rssDocument(feedItems: readonly FeedItem[], channel: RssChannel): string {
  const items = feedItems.map(({ slug, frontmatter }) => {
    const url = escapeXml(pageUrl(channel.pathOf(slug)));
    return [
      '    <item>',
      `      <title>${escapeXml(frontmatter.title)}</title>`,
      `      <link>${url}</link>`,
      `      <guid isPermaLink="true">${url}</guid>`,
      `      <pubDate>${new Date(`${frontmatter.date}T00:00:00Z`).toUTCString()}</pubDate>`,
      `      <description>${escapeXml(frontmatter.description)}</description>`,
      ...frontmatter.tags.map((tag) => `      <category>${escapeXml(tag)}</category>`),
      '    </item>',
    ].join('\n');
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(channel.title)}</title>`,
    `    <link>${escapeXml(pageUrl(channel.listPath))}</link>`,
    `    <description>${escapeXml(channel.description)}</description>`,
    '    <language>en</language>',
    `    <atom:link href="${escapeXml(pageUrl(`${channel.listPath}/rss.xml`))}" rel="self" type="application/rss+xml" />`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
