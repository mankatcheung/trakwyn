import {
  flattenChatHistory,
  withAppendedMessage,
  withUpdatedMessage,
  type ChatHistoryData,
} from '../chatHistoryCache';
import type { ChatMessage } from '../../types';

const msg = (id: string, over?: Partial<ChatMessage>): ChatMessage => ({
  id,
  role: 'user',
  content: id,
  createdAt: '',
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
  it('reads the pages as one conversation, oldest first', () => {
    expect(flattenChatHistory(twoPages()).map((m) => m.id)).toEqual(['m1', 'm2', 'm3', 'm4']);
  });

  it('appends to the end of the newest page and leaves older pages alone', () => {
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
  });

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
