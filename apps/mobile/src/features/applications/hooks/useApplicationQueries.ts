import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { gqlRequest } from '../../../graphql/client';
import {
  ACTIVITY_LOGS_PAGE_QUERY,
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
} from '../types';

/** How many log entries one page asks for; the API's own default, set here so it is not implicit. */
export const ACTIVITY_LOGS_PAGE_SIZE = 20;

export const applicationsQueryKey = (status?: ApplicationStatus) =>
  ['applications', status ?? 'all'] as const;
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
