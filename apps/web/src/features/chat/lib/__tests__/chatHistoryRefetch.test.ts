import { describe, it, expect } from 'vitest';
import { InfiniteQueryObserver, QueryClient } from '@tanstack/react-query';
import { chatHistoryQueryOptions } from '#/features/chat/graphql/chatQueries';
import { flattenChatHistory } from '#/features/chat/lib/chatHistoryCache';
import type { ChatMessage } from '#/features/chat/lib/shared';

const PAGE_SIZE = 2;

const msg = (id: string): ChatMessage => ({
  id,
  role: 'user',
  content: id,
  createdAt: '',
  proposals: [],
});

/** The server's paging over a growing conversation: newest page first, each oldest first. */
function serve(ids: string[], before?: string) {
  const end = before === undefined ? ids.length : ids.indexOf(before);
  const start = Math.max(0, end - PAGE_SIZE);
  const messages = ids.slice(start, end).map(msg);
  const hasMore = start > 0;
  return { chatHistoryPage: { messages, hasMore, cursor: hasMore ? messages[0].id : null } };
}

describe('refetching a history with older pages loaded (JEF-730)', () => {
  it('keeps every message when a new one arrives and the history is invalidated', async () => {
    const ids = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'];
    const client = new QueryClient();
    const options = {
      ...chatHistoryQueryOptions('c1'),
      queryFn: async ({ pageParam }: { pageParam: string | undefined }) => serve(ids, pageParam),
    };
    const observer = new InfiniteQueryObserver(client, options);
    const unsubscribe = observer.subscribe(() => {});

    await observer.refetch();
    await observer.fetchNextPage();
    expect(flattenChatHistory(client.getQueryData(options.queryKey)).map((m) => m.id)).toEqual([
      'm3',
      'm4',
      'm5',
      'm6',
    ]);

    ids.push('m7');
    await client.invalidateQueries({ queryKey: options.queryKey });

    // The two loaded pages are fetched again from the new newest page, so the
    // boundary moves with it and no message falls between them. The page count
    // is kept, so the oldest message slides off the far end and loads again
    // when the user scrolls up.
    expect(flattenChatHistory(client.getQueryData(options.queryKey)).map((m) => m.id)).toEqual([
      'm4',
      'm5',
      'm6',
      'm7',
    ]);
    unsubscribe();
  });
});
