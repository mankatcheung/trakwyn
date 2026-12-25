import { createFileRoute } from '@tanstack/react-router';
import { loadArticleList } from '#/lib/articles';
import { buildArticlesRss } from '#/lib/guideFeeds';

export const Route = createFileRoute('/articles/rss.xml')({
  server: {
    handlers: {
      GET: async () =>
        new Response(buildArticlesRss(await loadArticleList()), {
          headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
        }),
    },
  },
});
