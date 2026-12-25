import { describe, expect, it } from 'vitest';
import { GUIDES } from '#/lib/guides';
import { Route as SitemapRoute } from '#/routes/sitemap[.]xml';
import { Route as LlmsRoute } from '#/routes/llms[.]txt';
import { Route as RssRoute } from '#/routes/guides/rss[.]xml';

type Handler = () => Response | Promise<Response>;
function getHandler(route: unknown): Handler {
  const { options } = route as { options: { server: { handlers: { GET: Handler } } } };
  return options.server.handlers.GET;
}

describe('/sitemap.xml', () => {
  it('serves XML that lists every published guide', async () => {
    const response = await getHandler(SitemapRoute)();
    expect(response.headers.get('Content-Type')).toContain('application/xml');
    const xml = await response.text();
    expect(GUIDES.length).toBeGreaterThan(0);
    for (const guide of GUIDES) {
      expect(xml).toContain(`https://www.trakwyn.com/guides/${guide.slug}</loc>`);
    }
  });
});

describe('/guides/rss.xml', () => {
  it('serves RSS that lists every published guide', async () => {
    const response = await getHandler(RssRoute)();
    expect(response.headers.get('Content-Type')).toContain('application/rss+xml');
    const xml = await response.text();
    for (const guide of GUIDES) {
      expect(xml).toContain(`<link>https://www.trakwyn.com/guides/${guide.slug}</link>`);
    }
  });
});

describe('/llms.txt', () => {
  it('serves plain text that lists every feature page, guide and the pricing page', async () => {
    const response = await getHandler(LlmsRoute)();
    expect(response.headers.get('Content-Type')).toContain('text/plain');
    const text = await response.text();
    for (const path of [
      '/features/tracking',
      '/features/ai-assistant',
      '/features/resume-cover-letter',
      '/features/analytics',
      '/features',
      '/pricing',
      '/guides',
      '/ai-mcp-setup',
    ]) {
      expect(text).toContain(`https://www.trakwyn.com${path}`);
    }
    expect(GUIDES.length).toBeGreaterThan(0);
    for (const guide of GUIDES) {
      expect(text).toContain(`https://www.trakwyn.com/guides/${guide.slug})`);
    }
  });
});
