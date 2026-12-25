import { createFileRoute } from '@tanstack/react-router';
import { buildSitemap } from '#/lib/guideFeeds';
import { GUIDES } from '#/lib/guides';
import { loadArticleList } from '#/lib/articles';

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () =>
        new Response(buildSitemap(GUIDES, await loadArticleList()), {
          headers: { 'Content-Type': 'application/xml; charset=utf-8' },
        }),
    },
  },
});
