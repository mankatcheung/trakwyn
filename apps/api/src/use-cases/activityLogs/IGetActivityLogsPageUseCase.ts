import type { ActivityLog } from '#src/domain/activityLog/ActivityLog.js';

export interface GetActivityLogsPageInput {
  applicationId: string;
  userId: string;
  cursor?: string;
  limit?: number;
}

export interface GetActivityLogsPageOutput {
  items: ActivityLog[];
  nextCursor: string | null;
  hasNextPage: boolean;
}

export interface IGetActivityLogsPageUseCase {
  execute(input: GetActivityLogsPageInput): Promise<GetActivityLogsPageOutput>;
}
