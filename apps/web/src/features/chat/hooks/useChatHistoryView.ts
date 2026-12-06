import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useInfiniteScrollSentinel } from '#/hooks/useInfiniteScrollSentinel';
import { chatHistoryQueryOptions } from '#/features/chat/graphql/chatQueries';
import { flattenChatHistory } from '#/features/chat/lib/chatHistoryCache';

/**
 * A conversation's messages as the chat view shows them (JEF-730): the newest
 * page first, older pages as the user reaches the top of `listRef`.
 *
 * - `messages` is every loaded message, oldest first.
 * - Put `listRef` on the scrolling element, `bottomRef` on an element at its
 *   end and `olderSentinelRef` on one at its start (only while
 *   `hasOlderMessages`).
 * - The view goes to the end when a message arrives or a turn starts
 *   (`isSending`), not when older messages are added above it, and it stays on
 *   the message being read when they are.
 */
export function useChatHistoryView(conversationId: string | null, isSending: boolean) {
  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  // The list's height just before older messages were requested, so the view can
  // stay on the message the user was reading once they are prepended.
  const heightBeforeOlderRef = useRef<number | null>(null);
  const hasScrolledToEndRef = useRef(false);

  const {
    data,
    isLoading: isHistoryLoading,
    hasNextPage: hasOlderMessages,
    isFetchingNextPage: isFetchingOlder,
    fetchNextPage: fetchOlder,
  } = useInfiniteQuery({
    ...chatHistoryQueryOptions(conversationId ?? ''),
    enabled: !!conversationId,
  });
  const messages = useMemo(
    () => (conversationId ? flattenChatHistory(data) : []),
    [conversationId, data],
  );
  const newestMessageId = messages[messages.length - 1]?.id;

  const loadOlder = () => {
    if (!hasOlderMessages || isFetchingOlder) return;
    heightBeforeOlderRef.current = listRef.current?.scrollHeight ?? null;
    void fetchOlder();
  };
  const olderSentinelRef = useInfiniteScrollSentinel(
    loadOlder,
    Boolean(hasOlderMessages) && !isFetchingOlder,
  );

  // Older messages added above the view push it down; moving it by the height
  // they added keeps the message the user was reading where it was.
  useLayoutEffect(() => {
    const before = heightBeforeOlderRef.current;
    const list = listRef.current;
    if (before === null || !list || isFetchingOlder) return;
    heightBeforeOlderRef.current = null;
    list.scrollTop += list.scrollHeight - before;
  }, [messages, isFetchingOlder]);

  // Declared before the scroll below, so a switch to another conversation
  // is seen as an opening and not as one more message.
  useEffect(() => {
    hasScrolledToEndRef.current = false;
  }, [conversationId]);

  // To the end when a message arrives or a turn starts, not when older ones
  // are prepended. A conversation just opened jumps there at once, so the
  // sentinel at the top is out of view before it can load a second page.
  useEffect(() => {
    if (!newestMessageId && !isSending) return;
    const behavior = hasScrolledToEndRef.current ? 'smooth' : 'auto';
    hasScrolledToEndRef.current = true;
    bottomRef.current?.scrollIntoView({ behavior });
  }, [newestMessageId, isSending]);

  return {
    messages,
    isHistoryLoading,
    hasOlderMessages: Boolean(hasOlderMessages),
    isFetchingOlder,
    listRef,
    bottomRef,
    olderSentinelRef,
  };
}
