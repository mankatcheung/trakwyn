import React from 'react';
import { FlatList, StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../../../../i18n';

jest.mock('../../hooks/useChatHistory', () => ({
  useChatHistory: jest.fn(),
  useAppendOptimisticMessage: jest.fn(),
  chatHistoryQueryKey: (id: string) => ['chatHistory', id],
}));
jest.mock('../../hooks/useConversations', () => ({ conversationsQueryKey: ['conversations'] }));
jest.mock('../../lib/chatStream', () => ({
  streamChatMessage: jest.fn(),
  ChatStreamError: class ChatStreamError extends Error {},
}));
jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));
jest.mock('../../../ai/hooks/useAiCredits', () => ({ useAiCredits: jest.fn() }));
jest.mock('../../../ai/hooks/useRefreshAiCredits', () => ({
  useRefreshAiCredits: () => jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../../../hooks/useKeyboardVerticalOffset', () => ({
  useKeyboardVerticalOffset: jest.fn(),
}));

import { useLocalSearchParams } from 'expo-router';
import { useKeyboardVerticalOffset } from '../../../../hooks/useKeyboardVerticalOffset';
import { useAppendOptimisticMessage, useChatHistory } from '../../hooks/useChatHistory';
import { ChatScreen } from '../ChatScreen';
import type { ChatMessage } from '../../types';
import { useTheme } from '../../../../theme/ThemeContext';
import { lightColors } from '../../../../theme/colors';
import { useAiCredits } from '../../../ai/hooks/useAiCredits';
import { ownKeyCredits } from '../../../ai/testing/aiCreditsFixture';

const mockedUseChatHistory = jest.mocked(useChatHistory);

const msg = (id: string): ChatMessage => ({
  id,
  role: 'user',
  content: `text of ${id}`,
  createdAt: '',
});

const fetchOlder = jest.fn();
/** What `useChatHistory` gives the screen: messages oldest first, and whether older ones remain. */
function history(
  ids: string[],
  paging: { hasNextPage?: boolean; isFetchingNextPage?: boolean } = {},
) {
  mockedUseChatHistory.mockReturnValue({
    data: ids.map(msg),
    isLoading: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: fetchOlder,
    ...paging,
  } as never);
}

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
// A new element each time, so a rerender re-runs the screen with what `history` now returns.
const tree = () => (
  <QueryClientProvider client={queryClient}>
    <ChatScreen />
  </QueryClientProvider>
);

describe('ChatScreen paging (JEF-730)', () => {
  const scrollToOffset = jest.spyOn(FlatList.prototype, 'scrollToOffset');

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useTheme).mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'conv-1' } as never);
    jest.mocked(useAppendOptimisticMessage).mockReturnValue(jest.fn());
    jest.mocked(useAiCredits).mockReturnValue(ownKeyCredits());
    jest.mocked(useKeyboardVerticalOffset).mockReturnValue({
      keyboardVerticalOffset: 0,
      measureProps: { ref: { current: null }, onLayout: jest.fn() },
    });
  });

  it('lists the newest message first in an inverted list, so older pages add at the far end', async () => {
    history(['m1', 'm2', 'm3']);

    await render(tree());

    const list = screen.getByTestId('chat-message-list');
    expect(StyleSheet.flatten(list.props.style).transform).toEqual([{ scaleY: -1 }]);
    expect(screen.getAllByText(/^text of/).map((el) => el.props.children)).toEqual([
      'text of m3',
      'text of m2',
      'text of m1',
    ]);
  });

  it('loads the next older page when the end of the list is reached', async () => {
    history(['m3', 'm4'], { hasNextPage: true });

    const { getByTestId } = await render(tree());
    await fireEvent(getByTestId('chat-message-list'), 'endReached');

    expect(fetchOlder).toHaveBeenCalledTimes(1);
  });

  it('asks for nothing when there are no older messages', async () => {
    history(['m1', 'm2'], { hasNextPage: false });

    const { getByTestId } = await render(tree());
    await fireEvent(getByTestId('chat-message-list'), 'endReached');

    expect(fetchOlder).not.toHaveBeenCalled();
  });

  it('does not ask again while a page is loading, and shows that it is', async () => {
    history(['m3', 'm4'], { hasNextPage: true, isFetchingNextPage: true });

    const { getByTestId } = await render(tree());
    await fireEvent(getByTestId('chat-message-list'), 'endReached');

    expect(getByTestId('chat-loading-older')).toBeTruthy();
    expect(fetchOlder).not.toHaveBeenCalled();
  });

  it('shows the loading indicator only while an older page is loading', async () => {
    history(['m3', 'm4'], { hasNextPage: true });

    const { queryByTestId } = await render(tree());

    expect(queryByTestId('chat-loading-older')).toBeNull();
  });

  it('stays where it is when older messages arrive, and goes to the newest for a new one', async () => {
    history(['m3', 'm4']);
    const { rerender } = await render(tree());
    scrollToOffset.mockClear();

    // An older page is added in front.
    history(['m1', 'm2', 'm3', 'm4']);
    await rerender(tree());
    expect(scrollToOffset).not.toHaveBeenCalled();

    // A new message is added at the end.
    history(['m1', 'm2', 'm3', 'm4', 'm5']);
    await rerender(tree());
    expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: true });
  });

  it('shows the empty prompt instead of a list for a conversation with no messages', async () => {
    history([]);

    const { getByText, queryByTestId } = await render(tree());

    expect(getByText('Ask about your applications, next steps, or anything else.')).toBeTruthy();
    expect(queryByTestId('chat-message-list')).toBeNull();
  });
});
