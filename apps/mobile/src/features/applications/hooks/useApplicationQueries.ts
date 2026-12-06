import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';
import { gqlRequest } from '../../../graphql/client';
import {
  ACTIVITY_LOGS_PAGE_QUERY,
  APPLICATIONS_PAGE_QUERY,
  APPLICATIONS_QUERY,
  APPLICATION_HEALTH_SCORE_QUERY,
  APPLICATION_QUERY,
  TRASHED_APPLICATIONS_QUERY,
} from '../graphql/operations';
import type {
  ActivityLogsPage,
  Application,
  ApplicationHealthScore,
  ApplicationStatus,
  ApplicationsPage,
  ApplicationsPageFilters,
} from '../types';

/** How many applications one page asks for; the API's own default, set here so it is not implicit. */
export const APPLICATIONS_PAGE_SIZE = 20;

/** How many log entries one page asks for; the API's own default, set here so it is not implicit. */
export const ACTIVITY_LOGS_PAGE_SIZE = 20;

export const applicationsQueryKey = (status?: ApplicationStatus) =>
  ['applications', status ?? 'all'] as const;
/**
 * Under the `['applications']` prefix on purpose: every application mutation
 * invalidates that prefix, which is what keeps the paged list current.
 */
export const applicationsPageQueryKey = (filters: ApplicationsPageFilters) =>
  [
    'applications',
    'page',
    filters.status ?? null,
    filters.starred ?? false,
    filters.likelyGhosted ?? false,
    filters.search ?? '',
  ] as const;
export const applicationQueryKey = (id: string) => ['applications', 'detail', id] as const;
export const trashedApplicationsQueryKey = ['applications', 'trash'] as const;
export const applicationHealthScoreQueryKey = (id: string) => ['healthScore', id] as const;
export const activityLogsQueryKey = (id: string) => ['activityLogs', id] as const;

export function useApplications(status?: ApplicationStatus) {
  return useQuery({
    queryKey: applicationsQueryKey(status),
    queryFn: () =>
      gqlRequest<{ applications: Application[] }>(APPLICATIONS_QUERY, {
        status: status ?? null,
      }).then((data) => data.applications),
  });
}

/** The applications list, a page at a time, filtered on the server (JEF-731). */
export function useApplicationsPage(filters: ApplicationsPageFilters) {
  return useInfiniteQuery({
    queryKey: applicationsPageQueryKey(filters),
    queryFn: ({ pageParam }) =>
      gqlRequest<{ applicationsPage: ApplicationsPage }>(APPLICATIONS_PAGE_QUERY, {
        status: filters.status ?? null,
        starred: filters.starred ?? null,
        search: filters.search || null,
        likelyGhosted: filters.likelyGhosted ?? null,
        cursor: pageParam,
        limit: APPLICATIONS_PAGE_SIZE,
      }),
    // A changed filter or search keeps the old rows on screen until its own first
    // page lands, so typing in the search box does not blink the list to a spinner.
    placeholderData: keepPreviousData,
    initialPageParam: null as string | null,
    getNextPageParam: (last) =>
      last.applicationsPage.hasNextPage ? last.applicationsPage.nextCursor : undefined,
  });
}

/**
 * Pull-to-refresh for `useApplicationsPage`. `refetch()` on an infinite query
 * re-requests every page loaded so far, one after another; a refresh should
 * start again from the top, so this drops the pages after the first and then
 * refetches that one.
 */
export function useRefreshApplicationsPage(filters: ApplicationsPageFilters) {
  const queryClient = useQueryClient();
  const queryKey = applicationsPageQueryKey(filters);

  return async (): Promise<void> => {
    queryClient.setQueryData<InfiniteData<{ applicationsPage: ApplicationsPage }, string | null>>(
      queryKey,
      (data) => data && { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) },
    );
    await queryClient.refetchQueries({ queryKey, exact: true });
  };
}

export function useApplication(id: string) {
  return useQuery({
    queryKey: applicationQueryKey(id),
    queryFn: () =>
      gqlRequest<{ application: Application }>(APPLICATION_QUERY, { id }).then(
        (data) => data.application,
      ),
    enabled: Boolean(id),
  });
}

export function useApplicationHealthScore(applicationId: string) {
  return useQuery({
    queryKey: applicationHealthScoreQueryKey(applicationId),
    queryFn: () =>
      gqlRequest<{ applicationHealthScore: ApplicationHealthScore }>(
        APPLICATION_HEALTH_SCORE_QUERY,
        { applicationId },
      ).then((data) => data.applicationHealthScore),
    enabled: Boolean(applicationId),
  });
}

/** One application's activity log, newest first, a page at a time (JEF-732). */
export function useActivityLogsPage(applicationId: string) {
  return useInfiniteQuery({
    queryKey: activityLogsQueryKey(applicationId),
    queryFn: ({ pageParam }) =>
      gqlRequest<{ activityLogsPage: ActivityLogsPage }>(ACTIVITY_LOGS_PAGE_QUERY, {
        applicationId,
        cursor: pageParam,
        limit: ACTIVITY_LOGS_PAGE_SIZE,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) =>
      last.activityLogsPage.hasNextPage ? last.activityLogsPage.nextCursor : undefined,
    enabled: Boolean(applicationId),
  });
}

export function useTrashedApplications() {
  return useQuery({
    queryKey: trashedApplicationsQueryKey,
    queryFn: () =>
      gqlRequest<{ trashedApplications: Application[] }>(TRASHED_APPLICATIONS_QUERY).then(
        (data) => data.trashedApplications,
      ),
  });
}
