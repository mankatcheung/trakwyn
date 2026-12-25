import type { ArticleSummary, Guide } from '@trakwyn/content';
import { articlePath, guidePath } from '#/lib/guideFeeds';
import { pageUrl, SITE_NAME } from '#/lib/seo';
import { BYOK_NOTE, FEATURES, FREE_PLAN, PRO_PLAN, SITE_SUMMARY } from '#/lib/siteFacts';

/**
 * `/llms.txt` (JEF-718): a plain-text, Markdown-shaped description of the site
 * for AI assistants. It is built from the same facts as the landing page's
 * JSON-LD and from the guide and article lists, so a new feature, price, guide
 * or article cannot leave it behind.
 */
export function buildLlmsTxt(
  guides: readonly Guide[],
  articles: readonly ArticleSummary[] = [],
): string {
  const link = (title: string, path: string, note?: string): string =>
    `- [${title}](${pageUrl(path)})${note ? `: ${note}` : ''}`;

  return [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_SUMMARY}`,
    '',
    '## Plans and prices (USD)',
    '',
    `- ${FREE_PLAN.name} (${FREE_PLAN.prices[0].price}): ${FREE_PLAN.summary}`,
    `- ${PRO_PLAN.name}: ${PRO_PLAN.summary} Ways to buy ${PRO_PLAN.name}:`,
    ...PRO_PLAN.prices.map((p) => `  - ${p.name}: ${p.price}`),
    '',
    BYOK_NOTE,
    '',
    `Details: ${pageUrl('/pricing')}`,
    '',
    '## Features',
    '',
    ...FEATURES.map((f) => link(f.name, f.path, f.description)),
    link('All features', '/features'),
    '',
    '## Guides',
    '',
    link('Guides', '/guides'),
    ...guides.map((g) => link(g.frontmatter.title, guidePath(g.slug), g.frontmatter.description)),
    '',
    '## Articles',
    '',
    link('Articles', '/articles'),
    ...articles.map((a) =>
      link(a.frontmatter.title, articlePath(a.slug), a.frontmatter.description),
    ),
    '',
    '## Connect your own AI and MCP',
    '',
    link(
      'Connect your own AI key and an MCP client',
      '/ai-mcp-setup',
      'bring your own OpenAI, Anthropic, Google AI or OpenRouter key, and connect an MCP client',
    ),
    '',
  ].join('\n');
}
