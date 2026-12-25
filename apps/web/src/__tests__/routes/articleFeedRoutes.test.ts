import { describe, expect, it } from 'vitest';
import { listArticles } from '@trakwyn/content/node';
import { Route as SitemapRoute } from '#/routes/sitemap[.]xml';
import { Route as LlmsRoute } from '#/routes/llms[.]txt';
import { Route as RssRoute } from '#/routes/articles/rss[.]xml';

/** What a crawler is told about the articles (JEF-722). */

async function get(route: unknown): Promise<{ type: string | null; text: string }> {
  const { options } = route as {
    options: { server: { handlers: { GET: () => Promise<Response> } } };
  };
  const response = await options.server.handlers.GET();
  return { type: response.headers.get('Content-Type'), text: await response.text() };
}

const urls = listArticles().map(({ slug }) => `https://www.trakwyn.com/articles/${slug}`);

describe('the articles in the feeds', () => {
  it('has articles to look for', () => {
    expect(urls).toContain('https://www.trakwyn.com/articles/how-to-track-job-applications');
  });

  it('/articles/rss.xml serves RSS that lists every published article', async () => {
    const { type, text } = await get(RssRoute);
    expect(type).toContain('application/rss+xml');
    for (const url of urls) expect(text).toContain(`<link>${url}</link>`);
    expect(text.match(/<item>/g)).toHaveLength(urls.length);
  });

  it('/sitemap.xml lists the list page and every published article', async () => {
    const { text } = await get(SitemapRoute);
    for (const url of ['https://www.trakwyn.com/articles', ...urls]) {
      expect(text).toContain(`<loc>${url}</loc>`);
    }
  });

  it('/llms.txt links the list page and every published article', async () => {
    const { text } = await get(LlmsRoute);
    for (const url of ['https://www.trakwyn.com/articles', ...urls]) {
      expect(text).toContain(`](${url})`);
    }
  });
});
