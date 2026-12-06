import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { gqlRequest } from '../../../graphql/client';
import { CHAT_HISTORY_PAGE_QUERY } from '../graphql/operations';
import {
  flattenChatHistory,
  withAppendedMessage,
  type ChatHistoryData,
} from '../lib/chatHistoryCache';
import type { ChatHistoryPageResult, ChatMessage } from '../types';

export const chatHistoryQueryKey = (conversationId: string) =>
  ['chatHistory', conversationId] as const;

/**
 * The conversation a page at a time, newest first (JEF-730). `data` is every
 * loaded message, oldest first; `fetchNextPage` loads the page before the
 * oldest one, while `hasNextPage` says there is one.
 */
export function useChatHistory(conversationId: string | null) {
  return useInfiniteQuery({
    queryKey: chatHistoryQueryKey(conversationId ?? ''),
    queryFn: ({ pageParam }) =>
      gqlRequest<ChatHistoryPageResult>(CHAT_HISTORY_PAGE_QUERY, {
        conversationId,
        before: pageParam,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.chatHistoryPage.hasMore ? lastPage.chatHistoryPage.cursor : undefined,
    select: flattenChatHistory,
    enabled: Boolean(conversationId),
  });
}

/** Appends a locally-generated message (e.g. the user's own send) to the cached history before the round-trip completes, so it shows immediately. */
export function useAppendOptimisticMessage() {
  const queryClient = useQueryClient();
  return (conversationId: string, message: ChatMessage) => {
    queryClient.setQueryData<ChatHistoryData>(chatHistoryQueryKey(conversationId), (prev) =>
      withAppendedMessage(prev, message),
    );
  };
}
