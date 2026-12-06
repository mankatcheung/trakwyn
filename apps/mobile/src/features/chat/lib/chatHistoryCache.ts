import type { InfiniteData } from '@tanstack/react-query';
import type { ChatHistoryPageResult, ChatMessage } from '../types';

/**
 * A conversation's cached history is a list of pages, the newest page first
 * (JEF-730). These helpers read and edit it without a caller having to know
 * that. A twin of web's `features/chat/lib/chatHistoryCache.ts`.
 */
export type ChatHistoryData = InfiniteData<ChatHistoryPageResult>;

/** Every loaded message, oldest first: the older pages go in front of the newest. */
export function flattenChatHistory(data: ChatHistoryData): ChatMessage[] {
  return [...data.pages].reverse().flatMap((p) => p.chatHistoryPage.messages);
}

/** Adds a message after the newest one, starting the history when nothing is cached yet. */
export function withAppendedMessage(
  data: ChatHistoryData | undefined,
  message: ChatMessage,
): ChatHistoryData {
  if (!data || data.pages.length === 0) {
    return {
      pages: [{ chatHistoryPage: { messages: [message], hasMore: false, cursor: null } }],
      pageParams: [undefined],
    };
  }
  const [newest, ...older] = data.pages;
  return {
    ...data,
    pages: [
      {
        chatHistoryPage: {
          ...newest.chatHistoryPage,
          messages: [...newest.chatHistoryPage.messages, message],
        },
      },
      ...older,
    ],
  };
}

/** Changes one message wherever it sits in the loaded pages. */
export function withUpdatedMessage(
  data: ChatHistoryData,
  messageId: string,
  update: (message: ChatMessage) => ChatMessage,
): ChatHistoryData {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      chatHistoryPage: {
        ...page.chatHistoryPage,
        messages: page.chatHistoryPage.messages.map((m) => (m.id === messageId ? update(m) : m)),
      },
    })),
  };
}
