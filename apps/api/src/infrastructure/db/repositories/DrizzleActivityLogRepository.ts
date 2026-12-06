import { and, asc, desc, eq, lt, or } from 'drizzle-orm';
import type { DrizzleDb, DrizzleClient } from '../client.js';
import { activityLog, jobApplication } from '../schema.js';
import type { ActivityLog } from '#src/domain/activityLog/ActivityLog.js';
import type {
  IActivityLogRepository,
  AppendActivityLogData,
  ActivityLogsPage,
  FindActivityLogsPagePagination,
} from '#src/use-cases/ports/IActivityLogRepository.js';
import { getClient } from '../transactionContext.js';

export class DrizzleActivityLogRepository implements IActivityLogRepository {
  private readonly database: DrizzleDb;

  constructor({ db }: { db: DrizzleDb }) {
    this.database = db;
  }

  private get db(): DrizzleClient {
    return getClient(this.database);
  }

  async findAllByApplicationId(applicationId: string): Promise<ActivityLog[]> {
    const rows = await this.db
      .select()
      .from(activityLog)
      .where(eq(activityLog.applicationId, applicationId))
      .orderBy(desc(activityLog.createdAt));
    return rows.map((r) => this.toEntity(r));
  }

  // Served by `ActivityLog_applicationId_createdAt_id_idx` (JEF-732). The older
  // single-column `ActivityLog_applicationId_idx` is now redundant; drop it in a
  // later release, not the one that adds this (expand, then contract).
  async findPageByApplicationId(
    applicationId: string,
    pagination: FindActivityLogsPagePagination,
  ): Promise<ActivityLogsPage> {
    const { limit, cursor } = pagination;
    const conditions = [eq(activityLog.applicationId, applicationId)];

    if (cursor) {
      // Scoped to the application: another application's entry is not a position here.
      const [cursorRow] = await this.db
        .select({ createdAt: activityLog.createdAt, id: activityLog.id })
        .from(activityLog)
        .where(and(eq(activityLog.id, cursor), eq(activityLog.applicationId, applicationId)))
        .limit(1);
      if (!cursorRow) return { items: [], hasNextPage: false };
      conditions.push(
        or(
          lt(activityLog.createdAt, cursorRow.createdAt),
          and(eq(activityLog.createdAt, cursorRow.createdAt), lt(activityLog.id, cursorRow.id)),
        )!,
      );
    }

    const rows = await this.db
      .select()
      .from(activityLog)
      .where(and(...conditions))
      .orderBy(desc(activityLog.createdAt), desc(activityLog.id))
      .limit(limit + 1);

    const hasNextPage = rows.length > limit;
    const items = hasNextPage ? rows.slice(0, limit) : rows;
    return { items: items.map((r) => this.toEntity(r)), hasNextPage };
  }

  async findAllByUserId(userId: string): Promise<ActivityLog[]> {
    const rows = await this.db
      .select({ activityLog })
      .from(activityLog)
      .innerJoin(jobApplication, eq(activityLog.applicationId, jobApplication.id))
      .where(eq(jobApplication.userId, userId))
      .orderBy(asc(activityLog.createdAt));
    return rows.map((r) => this.toEntity(r.activityLog));
  }

  async append(data: AppendActivityLogData): Promise<ActivityLog> {
    const [row] = await this.db.insert(activityLog).values(data).returning();
    return this.toEntity(row);
  }

  private toEntity(row: typeof activityLog.$inferSelect): ActivityLog {
    return {
      id: row.id,
      applicationId: row.applicationId,
      actorId: row.actorId,
      eventType: row.eventType as ActivityLog['eventType'],
      payload: row.payload,
      createdAt: row.createdAt,
    };
  }
}
