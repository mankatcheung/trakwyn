import { createFileRoute } from '@tanstack/react-router';
import { buildLlmsTxt } from '#/lib/llmsTxt';
import { GUIDES } from '#/lib/guides';
import { loadArticleList } from '#/lib/articles';

export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: async () =>
        new Response(buildLlmsTxt(GUIDES, await loadArticleList()), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        }),
    },
  },
});
