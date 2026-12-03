import { createFileRoute } from '@tanstack/react-router';
import { buildLlmsTxt } from '#/lib/llmsTxt';
import { GUIDES } from '#/lib/guides';

export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: () =>
        new Response(buildLlmsTxt(GUIDES), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        }),
    },
  },
});
