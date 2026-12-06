import { describe, it, expect } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import {
  appendChatMessage,
  flattenChatHistory,
  updateChatMessage,
  withAppendedMessage,
  withUpdatedMessage,
  type ChatHistoryData,
} from '#/features/chat/lib/chatHistoryCache';
import { chatHistoryQueryOptions } from '#/features/chat/graphql/chatQueries';
import type { ChatMessage } from '#/features/chat/lib/shared';

const msg = (id: string, over?: Partial<ChatMessage>): ChatMessage => ({
  id,
  role: 'user',
  content: id,
  createdAt: '',
  proposals: [],
  ...over,
});

/** Two pages as the server sends them: the newest first, each oldest first. */
const twoPages = (): ChatHistoryData => ({
  pages: [
    { chatHistoryPage: { messages: [msg('m3'), msg('m4')], hasMore: true, cursor: 'm3' } },
    { chatHistoryPage: { messages: [msg('m1'), msg('m2')], hasMore: false, cursor: null } },
  ],
  pageParams: [undefined, 'm3'],
});

describe('chatHistoryCache (JEF-730)', () => {
  describe('flattenChatHistory', () => {
    it('reads the pages as one conversation, oldest first', () => {
      expect(flattenChatHistory(twoPages()).map((m) => m.id)).toEqual(['m1', 'm2', 'm3', 'm4']);
    });

    it('is empty before anything is loaded', () => {
      expect(flattenChatHistory(undefined)).toEqual([]);
    });

    it('leaves the cached pages in order', () => {
      const data = twoPages();

      flattenChatHistory(data);

      expect(data.pages[0].chatHistoryPage.messages[0].id).toBe('m3');
    });
  });

  describe('withAppendedMessage', () => {
    it('adds the message to the end of the newest page and leaves older pages alone', () => {
      const data = twoPages();

      const next = withAppendedMessage(data, msg('m5'));

      expect(flattenChatHistory(next).map((m) => m.id)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5']);
      expect(next.pages[0].chatHistoryPage).toMatchObject({ hasMore: true, cursor: 'm3' });
      expect(next.pages[1]).toBe(data.pages[1]);
      expect(data.pages[0].chatHistoryPage.messages).toHaveLength(2);
    });

    it('starts a one-page history when nothing is cached', () => {
      const next = withAppendedMessage(undefined, msg('m1'));

      expect(next.pages).toHaveLength(1);
      expect(next.pages[0].chatHistoryPage).toEqual({
        messages: [msg('m1')],
        hasMore: false,
        cursor: null,
      });
      expect(next.pageParams).toEqual([undefined]);
    });
  });

  describe('withUpdatedMessage', () => {
    it('changes a message in an older page and no other', () => {
      const next = withUpdatedMessage(twoPages(), 'm2', (m) => ({
        ...m,
        myRating: { rating: 'UP', reason: null },
      }));

      expect(flattenChatHistory(next).map((m) => m.myRating?.rating ?? null)).toEqual([
        null,
        'UP',
        null,
        null,
      ]);
    });
  });

  describe('against a query client', () => {
    const key = chatHistoryQueryOptions('c1').queryKey;

    it('appends to the cached conversation', () => {
      const qc = new QueryClient();
      qc.setQueryData(key, twoPages());

      appendChatMessage(qc, 'c1', msg('m5'));

      expect(flattenChatHistory(qc.getQueryData<ChatHistoryData>(key)).map((m) => m.id)).toEqual([
        'm1',
        'm2',
        'm3',
        'm4',
        'm5',
      ]);
    });

    it('does not invent a history when a rating arrives for an uncached conversation', () => {
      const qc = new QueryClient();

      updateChatMessage(qc, 'c1', 'm1', (m) => m);

      expect(qc.getQueryData(key)).toBeUndefined();
    });
  });
});
