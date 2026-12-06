import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockGqlRequest, mockStreamChatMessage } = vi.hoisted(() => ({
  mockGqlRequest: vi.fn(),
  mockStreamChatMessage: vi.fn(),
}));

vi.mock('#/features/ai/hooks/useAiCredits', () => ({
  useAiCredits: () => ({ onTrakwynAi: false, refresh: vi.fn().mockResolvedValue(undefined) }),
}));
vi.mock('#/features/ai/components/AiCreditsMeter', () => ({ AiCreditsMeter: () => null }));
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));
vi.mock('#/graphql/client', () => ({ gqlClient: { request: mockGqlRequest } }));
vi.mock('#/features/chat/lib/chatStream', async () => {
  const actual = await vi.importActual<typeof import('#/features/chat/lib/chatStream')>(
    '#/features/chat/lib/chatStream',
  );
  return { ...actual, streamChatMessage: mockStreamChatMessage };
});

import { ChatConversationView } from '#/features/chat/components/ChatConversationView';
import type { ResultOf } from '@graphql-typed-document-node/core';
import { mockGql, respond } from '#/__tests__/helpers/gqlMock';
import { CHAT_HISTORY_PAGE_QUERY } from '#/features/chat/graphql/chatQueries';

class FakeIntersectionObserver implements IntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  readonly root = null;
  readonly rootMargin = '';
  readonly scrollMargin = '';
  readonly thresholds: ReadonlyArray<number> = [];
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
  constructor(private readonly callback: IntersectionObserverCallback) {
    FakeIntersectionObserver.instances.push(this);
  }
  trigger() {
    this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this);
  }
}

/** The observer watching the sentinel at the top of the list, if one is mounted. */
const topSentinel = () =>
  FakeIntersectionObserver.instances.filter((o) => !o.disconnect.mock.calls.length).at(-1);

const message = (id: string, role: 'user' | 'assistant' = 'user') => ({
  id,
  role,
  content: `text of ${id}`,
  createdAt: '',
  myRating: null,
  proposals: [],
});

type PageData = ResultOf<typeof CHAT_HISTORY_PAGE_QUERY>;
const page = (ids: string[], older: string | null): PageData => ({
  chatHistoryPage: {
    messages: ids.map((id) => message(id)),
    hasMore: older !== null,
    cursor: older,
  },
});

const makeClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
function Wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={makeClient()}>{children}</QueryClientProvider>;
}

const historyCalls = () =>
  mockGqlRequest.mock.calls.filter(
    ([doc]) =>
      (doc as { definitions?: Array<{ name?: { value?: string } }> }).definitions?.[0]?.name
        ?.value === 'ChatHistoryPage',
  );

describe('ChatConversationView paging (JEF-730)', () => {
  const scrollIntoView = vi.fn();
  const originalObserver = window.IntersectionObserver;
  const originalScrollIntoView = Element.prototype.scrollIntoView;

  beforeEach(() => {
    vi.clearAllMocks();
    FakeIntersectionObserver.instances = [];
    window.IntersectionObserver =
      FakeIntersectionObserver as unknown as typeof IntersectionObserver;
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => {
    window.IntersectionObserver = originalObserver;
    Element.prototype.scrollIntoView = originalScrollIntoView;
  });

  /** Newest page m3-m4 with m1-m2 behind it, as the server sends them. */
  const serveTwoPages = () =>
    mockGql(mockGqlRequest, [
      respond(CHAT_HISTORY_PAGE_QUERY, ({ before }) =>
        before === 'm3' ? page(['m1', 'm2'], null) : page(['m3', 'm4'], 'm3'),
      ),
    ]);

  const renderView = () =>
    render(<ChatConversationView conversationId="c1" onConversationCreated={vi.fn()} />, {
      wrapper: Wrapper,
    });

  it('shows only the newest page at first, and asks for no older one by itself', async () => {
    serveTwoPages();

    renderView();

    expect(await screen.findByText('text of m4')).toBeInTheDocument();
    expect(screen.queryByText('text of m2')).not.toBeInTheDocument();
    expect(historyCalls()).toHaveLength(1);
    expect(mockGqlRequest.mock.calls[0][1]).toMatchObject({
      conversationId: 'c1',
      before: undefined,
    });
  });

  it('loads the next older page when the top of the list is reached, and shows it above', async () => {
    serveTwoPages();
    renderView();
    await screen.findByText('text of m4');

    await act(async () => topSentinel()!.trigger());

    expect(await screen.findByText('text of m1')).toBeInTheDocument();
    expect(mockGqlRequest.mock.calls.at(-1)![1]).toMatchObject({ before: 'm3' });
    const order = screen.getAllByText(/^text of m/).map((el) => el.textContent);
    expect(order).toEqual(['text of m1', 'text of m2', 'text of m3', 'text of m4']);
  });

  it('stops looking for older messages once the oldest page is loaded', async () => {
    serveTwoPages();
    renderView();
    await screen.findByText('text of m4');
    await act(async () => topSentinel()!.trigger());
    await screen.findByText('text of m1');

    await waitFor(() => expect(historyCalls()).toHaveLength(2));
    // The sentinel is gone, so nothing can ask for a third page.
    expect(FakeIntersectionObserver.instances.at(-1)!.disconnect).toHaveBeenCalled();
    expect(historyCalls()).toHaveLength(2);
  });

  it('has no sentinel for a conversation that fits one page', async () => {
    mockGql(mockGqlRequest, [respond(CHAT_HISTORY_PAGE_QUERY, page(['m1', 'm2'], null))]);

    renderView();

    await screen.findByText('text of m2');
    expect(FakeIntersectionObserver.instances).toHaveLength(0);
  });

  it('opens at the newest message at once, and does not jump there when older ones load', async () => {
    serveTwoPages();
    renderView();
    await screen.findByText('text of m4');
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(scrollIntoView).toHaveBeenLastCalledWith({ behavior: 'auto' });
    scrollIntoView.mockClear();

    await act(async () => topSentinel()!.trigger());
    await screen.findByText('text of m1');

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('keeps the message being read where it was when older ones are added above it', async () => {
    let height = 1000;
    const heightSpy = vi
      .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
      .mockImplementation(() => height);
    serveTwoPages();
    renderView();
    await screen.findByText('text of m4');
    const list = screen.getByText('text of m4').closest('.overflow-y-auto') as HTMLElement;
    list.scrollTop = 0;

    // The older page makes the list 600px taller once it renders.
    mockGqlRequest.mockImplementationOnce(async () => {
      height = 1600;
      return page(['m1', 'm2'], null);
    });
    await act(async () => topSentinel()!.trigger());
    await screen.findByText('text of m1');

    expect(list.scrollTop).toBe(600);
    heightSpy.mockRestore();
  });

  it('scrolls to the end for a message sent after older ones were loaded', async () => {
    serveTwoPages();
    // A turn still streaming: the sent message stays as the optimistic one.
    mockStreamChatMessage.mockReturnValue(new Promise<void>(() => {}));
    renderView();
    await screen.findByText('text of m4');
    await act(async () => topSentinel()!.trigger());
    await screen.findByText('text of m1');
    scrollIntoView.mockClear();

    fireEvent.change(screen.getByPlaceholderText('Ask a question…'), {
      target: { value: 'hello' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('hello')).toBeInTheDocument();
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' }));
    // The new message sits last, after the older pages' messages.
    const order = screen.getAllByText(/^(text of m|hello)/).map((el) => el.textContent);
    expect(order.at(-1)).toBe('hello');
  });
});
