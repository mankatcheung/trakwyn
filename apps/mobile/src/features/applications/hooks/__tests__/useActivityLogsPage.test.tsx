import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('../../../../graphql/client', () => ({ gqlRequest: jest.fn() }));

import { gqlRequest } from '../../../../graphql/client';
import { ACTIVITY_LOGS_PAGE_SIZE, useActivityLogsPage } from '../useApplicationQueries';
import type { ActivityLog, ActivityLogsPage } from '../../types';

const mockedGqlRequest = jest.mocked(gqlRequest);

const log = (id: string): ActivityLog => ({
  id,
  eventType: 'note_added',
  payload: '{}',
  createdAt: '2026-01-01T00:00:00.000Z',
});

const firstPage: ActivityLogsPage = {
  items: [log('log-3'), log('log-2')],
  nextCursor: 'log-2',
  hasNextPage: true,
};
const lastPage: ActivityLogsPage = { items: [log('log-1')], nextCursor: null, hasNextPage: false };

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe('useActivityLogsPage (JEF-732)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('asks for the first page with no cursor and a page-sized limit', async () => {
    mockedGqlRequest.mockResolvedValueOnce({ activityLogsPage: firstPage });

    const { result } = await renderHook(() => useActivityLogsPage('app-1'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockedGqlRequest).toHaveBeenCalledWith(expect.stringContaining('activityLogsPage'), {
      applicationId: 'app-1',
      cursor: null,
      limit: ACTIVITY_LOGS_PAGE_SIZE,
    });
    expect(result.current.hasNextPage).toBe(true);
  });

  it('sends the last cursor for the next page and stops after the last one', async () => {
    mockedGqlRequest
      .mockResolvedValueOnce({ activityLogsPage: firstPage })
      .mockResolvedValueOnce({ activityLogsPage: lastPage });

    const { result } = await renderHook(() => useActivityLogsPage('app-1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    // Read `data` first: TanStack only re-renders for the props a component has read.
    expect(result.current.data?.pages).toHaveLength(1);

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(mockedGqlRequest).toHaveBeenLastCalledWith(expect.any(String), {
      applicationId: 'app-1',
      cursor: 'log-2',
      limit: ACTIVITY_LOGS_PAGE_SIZE,
    });
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
    expect(
      result.current.data?.pages.flatMap((p) => p.activityLogsPage.items.map((l) => l.id)),
    ).toEqual(['log-3', 'log-2', 'log-1']);
    expect(result.current.hasNextPage).toBe(false);
  });

  it('does not request anything without an application id', async () => {
    await renderHook(() => useActivityLogsPage(''), { wrapper });

    expect(mockedGqlRequest).not.toHaveBeenCalled();
  });
});
