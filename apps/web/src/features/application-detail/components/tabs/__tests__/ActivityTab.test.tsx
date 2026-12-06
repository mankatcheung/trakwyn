import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mockGql, respond, respondError } from '#/__tests__/helpers/gqlMock';

const { mockGqlRequest } = vi.hoisted(() => ({
  mockGqlRequest: vi.fn(),
}));

vi.mock('#/graphql/client', () => ({
  gqlClient: { request: mockGqlRequest },
}));

import { ActivityTab } from '#/features/application-detail/components/tabs/ActivityTab';
import { ACTIVITY_LOGS_PAGE_QUERY } from '#/features/application-detail/graphql/applicationDetailQueries';

const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return <QueryClientProvider client={makeClient()}>{children}</QueryClientProvider>;
}

type Log = { id: string; eventType: string; payload: string; createdAt: string };

const log = (over: Partial<Log> & { id: string }): Log => ({
  eventType: 'note_added',
  payload: '{}',
  createdAt: '2024-01-01T00:00:00.000Z',
  ...over,
});

/** A last page: everything this application has, and nothing after it. */
const onePage = (items: Log[]) => ({
  activityLogsPage: { items, nextCursor: null, hasNextPage: false },
});

const showing = (items: Log[]) =>
  mockGql(mockGqlRequest, [respond(ACTIVITY_LOGS_PAGE_QUERY, onePage(items))]);

describe('ActivityTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows a loading placeholder instead of the empty state while the request is in flight', () => {
    mockGqlRequest.mockReturnValue(new Promise(() => {}));
    render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

    expect(screen.queryByText('No activity yet.')).not.toBeInTheDocument();
  });

  it('shows an empty state when there is no activity', async () => {
    showing([]);
    render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

    await waitFor(() => {
      expect(screen.getByText('No activity yet.')).toBeInTheDocument();
    });
  });

  it("dates an event to the minute in the app's style, never numeric or to the second (JEF-693)", async () => {
    // Built from local parts, so the text is the same in any time zone.
    const at = new Date(2020, 5, 15, 19, 3, 41).toISOString();
    showing([log({ id: 'log-1', createdAt: at })]);
    render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

    expect(await screen.findByText('Jun 15, 2020, 7:03 PM')).toBeInTheDocument();
  });

  it('renders a status_changed event with its from/to detail', async () => {
    showing([
      log({
        id: 'log-1',
        eventType: 'status_changed',
        payload: JSON.stringify({ from: 'applied', to: 'interviewing' }),
      }),
    ]);
    render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

    await waitFor(() => {
      expect(screen.getByText('Status changed')).toBeInTheDocument();
    });
    expect(screen.getByText(/applied → interviewing/)).toBeInTheDocument();
  });

  it('says "Updated" for an unrecognized event and never shows its raw code (JEF-693)', async () => {
    showing([log({ id: 'log-2', eventType: 'something_new' })]);
    render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

    await waitFor(() => {
      expect(screen.getByText('Updated')).toBeInTheDocument();
    });
    expect(screen.queryByText('something_new')).not.toBeInTheDocument();
  });

  it.each([
    ['status_changed', 'Status changed'],
    ['note_added', 'Note added'],
    ['note_deleted', 'Note deleted'],
    ['document_uploaded', 'Document uploaded'],
    ['document_deleted', 'Document deleted'],
    ['interview_added', 'Interview round added'],
    ['field_updated', 'Fields updated'],
  ])('labels a %s event "%s" from the language bundle (JEF-693)', async (eventType, label) => {
    showing([log({ id: 'log-x', eventType })]);
    render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it('marks every row with a line icon, never an emoji (JEF-693)', async () => {
    const eventTypes = [
      'status_changed',
      'note_added',
      'note_deleted',
      'document_uploaded',
      'document_deleted',
      'interview_added',
      'field_updated',
      'something_new',
    ];
    showing(eventTypes.map((eventType, i) => log({ id: `log-${i}`, eventType })));
    const { container } = render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

    await waitFor(() => {
      expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(eventTypes.length);
    });
    expect(container.textContent ?? '').not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('labels a change an MCP client made with the token it used (JEF-466)', async () => {
    showing([
      log({
        id: 'log-3',
        eventType: 'field_updated',
        payload: JSON.stringify({
          fields: ['role'],
          source: 'mcp',
          apiTokenId: 'tok-1',
          apiTokenName: 'Claude Desktop',
        }),
      }),
    ]);
    render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

    await waitFor(() => {
      expect(screen.getByText(/via Claude Desktop \(MCP\)/)).toBeInTheDocument();
    });
  });

  it('shows no attribution for a change made in the app', async () => {
    showing([
      log({
        id: 'log-4',
        eventType: 'field_updated',
        payload: JSON.stringify({ fields: ['role'] }),
      }),
    ]);
    render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

    await waitFor(() => {
      expect(screen.getByText('Fields updated')).toBeInTheDocument();
    });
    expect(screen.queryByText(/\(MCP\)/)).not.toBeInTheDocument();
  });

  describe('paging (JEF-732)', () => {
    const pagedLog = (cursor: string | null | undefined) =>
      cursor
        ? {
            activityLogsPage: {
              items: [log({ id: 'log-1', eventType: 'note_deleted' })],
              nextCursor: null,
              hasNextPage: false,
            },
          }
        : {
            activityLogsPage: {
              items: [log({ id: 'log-2', eventType: 'note_added' })],
              nextCursor: 'log-2',
              hasNextPage: true,
            },
          };

    it('asks for the first page of 20 and offers "Load more" only when there is another page', async () => {
      mockGql(mockGqlRequest, [respond(ACTIVITY_LOGS_PAGE_QUERY, (v) => pagedLog(v.cursor))]);
      render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

      expect(await screen.findByText('Note added')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Load more' })).toBeInTheDocument();
      expect(mockGqlRequest).toHaveBeenCalledTimes(1);
      expect(mockGqlRequest.mock.calls[0][1]).toEqual({
        applicationId: 'app-1',
        cursor: undefined,
        limit: 20,
      });
    });

    it('appends the next page, sent with the last cursor, and drops the button on the last page', async () => {
      const user = userEvent.setup();
      mockGql(mockGqlRequest, [respond(ACTIVITY_LOGS_PAGE_QUERY, (v) => pagedLog(v.cursor))]);
      render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

      await user.click(await screen.findByRole('button', { name: 'Load more' }));

      expect(await screen.findByText('Note deleted')).toBeInTheDocument();
      expect(screen.getByText('Note added')).toBeInTheDocument();
      expect(mockGqlRequest.mock.calls[1][1]).toMatchObject({ cursor: 'log-2', limit: 20 });
      expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    });

    it('offers no button when the whole log fits one page', async () => {
      showing([log({ id: 'log-1' })]);
      render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

      expect(await screen.findByText('Note added')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    });

    it('keeps the rows already shown and offers "Try again" when a later page fails', async () => {
      const user = userEvent.setup();
      let failNext = true;
      mockGql(mockGqlRequest, [
        respond(ACTIVITY_LOGS_PAGE_QUERY, (v) => {
          if (v.cursor && failNext) throw new Error('offline');
          return pagedLog(v.cursor);
        }),
      ]);
      render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

      await user.click(await screen.findByRole('button', { name: 'Load more' }));

      expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the activity.");
      expect(screen.getByText('Note added')).toBeInTheDocument();

      failNext = false;
      await user.click(screen.getByRole('button', { name: 'Try again' }));

      expect(await screen.findByText('Note deleted')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('says so when the first page cannot be loaded, instead of showing "No activity yet."', async () => {
      mockGql(mockGqlRequest, [respondError(ACTIVITY_LOGS_PAGE_QUERY, new Error('offline'))]);
      render(<ActivityTab applicationId="app-1" />, { wrapper: Wrapper });

      expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the activity.");
      expect(screen.queryByText('No activity yet.')).not.toBeInTheDocument();
    });
  });
});
