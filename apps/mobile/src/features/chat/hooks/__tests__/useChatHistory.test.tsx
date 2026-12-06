import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('../../../../graphql/client', () => ({ gqlRequest: jest.fn() }));

import { gqlRequest } from '../../../../graphql/client';
import { chatHistoryQueryKey, useAppendOptimisticMessage, useChatHistory } from '../useChatHistory';
import { flattenChatHistory, type ChatHistoryData } from '../../lib/chatHistoryCache';
import type { ChatHistoryPageResult, ChatMessage } from '../../types';

const mockedGqlRequest = jest.mocked(gqlRequest);

const message = (id: string): ChatMessage => ({
  id,
  role: 'assistant',
  content: `text ${id}`,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const page = (ids: string[], cursor: string | null): ChatHistoryPageResult => ({
  chatHistoryPage: { messages: ids.map(message), hasMore: cursor !== null, cursor },
});

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe('useChatHistory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches the newest page of a conversation', async () => {
    mockedGqlRequest.mockResolvedValueOnce(page(['1'], null));

    const { result } = await renderHook(() => useChatHistory('conv-1'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([message('1')]);
    expect(result.current.hasNextPage).toBe(false);
    expect(mockedGqlRequest.mock.calls[0][1]).toEqual({
      conversationId: 'conv-1',
      before: undefined,
    });
  });

  it('loads the page before the oldest one and reads both as one conversation, oldest first (JEF-730)', async () => {
    mockedGqlRequest
      .mockResolvedValueOnce(page(['3', '4'], '3'))
      .mockResolvedValueOnce(page(['1', '2'], null));

    const { result } = await renderHook(() => useChatHistory('conv-1'), { wrapper });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(mockedGqlRequest.mock.calls[1][1]).toEqual({ conversationId: 'conv-1', before: '3' });
    expect(result.current.data?.map((m) => m.id)).toEqual(['1', '2', '3', '4']);
    expect(result.current.hasNextPage).toBe(false);
  });

  it('does not fetch when there is no conversation yet', async () => {
    const { result } = await renderHook(() => useChatHistory(null), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedGqlRequest).not.toHaveBeenCalled();
  });

  it('appends an optimistic message to the newest page of the cache', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = await renderHook(() => useAppendOptimisticMessage(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

    result.current('conv-1', message('1'));

    const cached = queryClient.getQueryData<ChatHistoryData>(chatHistoryQueryKey('conv-1'));
    expect(flattenChatHistory(cached!)).toEqual([message('1')]);
  });
});
