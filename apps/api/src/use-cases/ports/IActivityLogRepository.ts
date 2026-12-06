import type { ActivityLog } from '#src/domain/activityLog/ActivityLog.js';

export interface AppendActivityLogData {
  id: string;
  applicationId: string;
  actorId: string;
  eventType: string;
  payload: string;
}

export interface FindActivityLogsPagePagination {
  /** The id of the last entry of the previous page; the page starts after it. */
  cursor?: string;
  limit: number;
}

export interface ActivityLogsPage {
  items: ActivityLog[];
  hasNextPage: boolean;
}

export interface IActivityLogRepository {
  findAllByApplicationId(applicationId: string): Promise<ActivityLog[]>;
  /**
   * One page of an application's log, newest first (`createdAt` then `id`, both
   * descending, so entries sharing a timestamp keep a stable order). A cursor
   * that is not an entry of this application gives an empty page, not the first
   * one: starting over would hand a client its own first page forever.
   */
  findPageByApplicationId(
    applicationId: string,
    pagination: FindActivityLogsPagePagination,
  ): Promise<ActivityLogsPage>;
  /** Across every application owned by the user — for cross-application analytics. */
  findAllByUserId(userId: string): Promise<ActivityLog[]>;
  append(data: AppendActivityLogData): Promise<ActivityLog>;
}
