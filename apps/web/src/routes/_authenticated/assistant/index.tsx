import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import {
  recentConversationsQueryOptions,
  chatHistoryQueryOptions,
} from '#/features/chat/graphql/chatQueries';
import { AssistantPage } from '../../../features/chat/pages/AssistantPage';

const searchSchema = z.object({ conversation: z.string().optional() });

export const Route = createFileRoute('/_authenticated/assistant/')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ conversation: search.conversation }),
  loader: async ({ context: { queryClient }, deps }) => {
    // The bounded list for the sidebar, not the full history — the rail
    // only ever renders ten threads (JEF-229).
    await queryClient.query({ ...recentConversationsQueryOptions(), staleTime: 'static' });
    if (deps.conversation) {
      // Only the newest page; older ones load as the user scrolls back (JEF-730).
      await queryClient.infiniteQuery({
        ...chatHistoryQueryOptions(deps.conversation),
        staleTime: 'static',
      });
    }
  },
  component: AssistantPage,
});
