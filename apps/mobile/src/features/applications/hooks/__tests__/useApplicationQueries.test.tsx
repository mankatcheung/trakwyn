import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('../../../../graphql/client', () => ({ gqlRequest: jest.fn() }));

import { gqlRequest } from '../../../../graphql/client';
import {
  useApplication,
  useApplications,
  applicationsPageQueryKey,
  applicationsQueryKey,
  useApplicationsPage,
  useRefreshApplicationsPage,
  useTrashedApplications,
} from '../useApplicationQueries';
import type { Application } from '../../types';

const mockedGqlRequest = jest.mocked(gqlRequest);

const application: Application = {
  id: '1',
  company: 'Acme',
  role: 'Engineer',
  status: 'applied',
  jobUrl: null,
  location: null,
  salaryRange: null,
  description: null,
  appliedAt: null,
  starred: false,
  source: null,
  followUpAt: null,
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  boardPosition: 0,
  likelyGhosted: false,
};

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe('useApplicationQueries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches applications, passing the status filter through', async () => {
    mockedGqlRequest.mockResolvedValueOnce({ applications: [application] });

    const { result } = await renderHook(() => useApplications('applied'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([application]);
    expect(mockedGqlRequest).toHaveBeenCalledWith(expect.any(String), { status: 'applied' });
  });

  it('fetches a single application by id', async () => {
    mockedGqlRequest.mockResolvedValueOnce({ application });

    const { result } = await renderHook(() => useApplication('1'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(application);
  });

  it('does not fetch when the id is empty', async () => {
    const { result } = await renderHook(() => useApplication(''), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedGqlRequest).not.toHaveBeenCalled();
  });

  it('fetches trashed applications', async () => {
    mockedGqlRequest.mockResolvedValueOnce({ trashedApplications: [application] });

    const { result } = await renderHook(() => useTrashedApplications(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([application]);
  });
  describe('useApplicationsPage', () => {
    const second: Application = { ...application, id: '2', company: 'Globex' };

    it('fetches the first page with the filters and the page size as variables', async () => {
      mockedGqlRequest.mockResolvedValueOnce({
        applicationsPage: { items: [application], hasNextPage: false, nextCursor: null },
      });

      const { result } = await renderHook(
        () =>
          useApplicationsPage({
            status: 'applied',
            starred: true,
            search: 'acme',
            likelyGhosted: true,
          }),
        { wrapper },
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockedGqlRequest).toHaveBeenCalledWith(expect.any(String), {
        status: 'applied',
        starred: true,
        search: 'acme',
        likelyGhosted: true,
        cursor: null,
        limit: 20,
      });
      expect(result.current.data?.pages[0].applicationsPage.items).toEqual([application]);
    });

    it('sends null for filters that are off, so the server applies none of them', async () => {
      mockedGqlRequest.mockResolvedValueOnce({
        applicationsPage: { items: [], hasNextPage: false, nextCursor: null },
      });

      const { result } = await renderHook(() => useApplicationsPage({}), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockedGqlRequest).toHaveBeenCalledWith(expect.any(String), {
        status: null,
        starred: null,
        search: null,
        likelyGhosted: null,
        cursor: null,
        limit: 20,
      });
    });

    it('asks for the next page with the cursor, and stops when there is none', async () => {
      mockedGqlRequest
        .mockResolvedValueOnce({
          applicationsPage: { items: [application], hasNextPage: true, nextCursor: 'cursor-1' },
        })
        .mockResolvedValueOnce({
          applicationsPage: { items: [second], hasNextPage: false, nextCursor: null },
        });

      const { result } = await renderHook(() => useApplicationsPage({}), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.hasNextPage).toBe(true);

      await act(async () => {
        await result.current.fetchNextPage();
      });

      await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
      expect(mockedGqlRequest).toHaveBeenLastCalledWith(
        expect.any(String),
        expect.objectContaining({ cursor: 'cursor-1', limit: 20 }),
      );
      expect(result.current.hasNextPage).toBe(false);
    });

    it('refreshing starts again from the first page instead of re-requesting every loaded page', async () => {
      mockedGqlRequest
        .mockResolvedValueOnce({
          applicationsPage: { items: [application], hasNextPage: true, nextCursor: 'cursor-1' },
        })
        .mockResolvedValueOnce({
          applicationsPage: { items: [second], hasNextPage: false, nextCursor: null },
        });

      const { result } = await renderHook(
        () => ({
          list: useApplicationsPage({}),
          refresh: useRefreshApplicationsPage({}),
        }),
        { wrapper },
      );

      await waitFor(() => expect(result.current.list.data?.pages).toHaveLength(1));
      await act(async () => {
        await result.current.list.fetchNextPage();
      });
      await waitFor(() => expect(result.current.list.data?.pages).toHaveLength(2));
      expect(mockedGqlRequest).toHaveBeenCalledTimes(2);

      mockedGqlRequest.mockResolvedValueOnce({
        applicationsPage: { items: [application], hasNextPage: true, nextCursor: 'cursor-2' },
      });
      await act(async () => {
        await result.current.refresh();
      });

      // One more request, for the first page only, and the second page is dropped.
      expect(mockedGqlRequest).toHaveBeenCalledTimes(3);
      expect(mockedGqlRequest).toHaveBeenLastCalledWith(
        expect.any(String),
        expect.objectContaining({ cursor: null }),
      );
      await waitFor(() => expect(result.current.list.data?.pages).toHaveLength(1));
      expect(result.current.list.hasNextPage).toBe(true);
    });

    it('keeps showing the previous list while a changed filter loads, so the list does not blink', async () => {
      let resolveFiltered: (value: unknown) => void = () => undefined;
      mockedGqlRequest
        .mockResolvedValueOnce({
          applicationsPage: { items: [application], hasNextPage: false, nextCursor: null },
        })
        .mockReturnValueOnce(new Promise((resolve) => (resolveFiltered = resolve)) as never);

      const { result, rerender } = await renderHook(
        ({ search }: { search?: string }) => useApplicationsPage({ search }),
        { wrapper, initialProps: {} as { search?: string } },
      );
      await waitFor(() =>
        expect(result.current.data?.pages[0].applicationsPage.items).toEqual([application]),
      );

      await rerender({ search: 'globex' });

      // The new query is in flight and has no data of its own, yet the old rows are still there.
      await waitFor(() => expect(result.current.isPlaceholderData).toBe(true));
      expect(result.current.isLoading).toBe(false);
      expect(result.current.data?.pages[0].applicationsPage.items).toEqual([application]);

      await act(async () => {
        resolveFiltered({
          applicationsPage: { items: [second], hasNextPage: false, nextCursor: null },
        });
      });
      await waitFor(() => expect(result.current.isPlaceholderData).toBe(false));
      expect(result.current.data?.pages[0].applicationsPage.items).toEqual([second]);
    });

    it('keeps its cache key under the applications prefix so mutations refresh it', () => {
      expect(applicationsPageQueryKey({ status: 'applied' })[0]).toBe('applications');
      expect(applicationsPageQueryKey({})).not.toEqual(applicationsQueryKey());
    });
  });
});
