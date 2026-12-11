import { and, eq, asc, desc, lt, lte, or, sql } from 'drizzle-orm';
import type { DrizzleDb, DrizzleClient } from '../client.js';
import { user } from '../schema.js';
import type { User } from '#src/domain/user/User.js';
import { normalizeEmail } from '#src/domain/user/normalizeEmail.js';
import type { Plan, PlanSource } from '#src/domain/plan/Plan.js';
import type { AiSource } from '#src/domain/user/AiSource.js';
import type { OnboardingGoal } from '#src/domain/user/OnboardingGoal.js';
import type { UserRole } from '#src/domain/user/UserRole.js';
import type {
  FindUsersPagePagination,
  IUserRepository,
  UsersPage,
} from '#src/use-cases/ports/IUserRepository.js';
import { getClient } from '../transactionContext.js';
import { ConflictError } from '#src/use-cases/errors/DomainError.js';
import { DATABASE } from '#src/infrastructure/config/constants.js';
import { isUniqueViolation } from '../uniqueViolation.js';

/** The pre-check messages of `RegisterUseCase` and `ConfirmEmailChangeUseCase`, so a lost race reads the same (JEF-705). */
const EMAIL_TAKEN_ON_CREATE = 'Email already registered';
const EMAIL_TAKEN_ON_UPDATE = 'Email already in use';

/** Rethrows a violation of the email key as a `ConflictError`; anything else unchanged. */
function rethrowEmailTaken(error: unknown, message: string): never {
  if (isUniqueViolation(error, DATABASE.UNIQUE_CONSTRAINT.USER_EMAIL)) {
    throw new ConflictError(message);
  }
  throw error;
}

export class DrizzleUserRepository implements IUserRepository {
  private readonly database: DrizzleDb;

  constructor({ db }: { db: DrizzleDb }) {
    this.database = db;
  }

  private get db(): DrizzleClient {
    return getClient(this.database);
  }

  async findById(id: string): Promise<User | null> {
    const [row] = await this.db.select().from(user).where(eq(user.id, id)).limit(1);
    return row ? this.toEntity(row) : null;
  }

  async findRoleById(id: string): Promise<UserRole | null> {
    const [row] = await this.db
      .select({ role: user.role })
      .from(user)
      .where(eq(user.id, id))
      .limit(1);
    return row ? (row.role as UserRole) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(user)
      .where(eq(user.email, normalizeEmail(email)))
      .limit(1);
    return row ? this.toEntity(row) : null;
  }

  async findByBackupEmail(email: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(user)
      .where(eq(user.backupEmail, normalizeEmail(email)))
      .limit(1);
    return row ? this.toEntity(row) : null;
  }

  async findByBillingCustomerId(customerId: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(user)
      .where(eq(user.billingCustomerId, customerId))
      .limit(1);
    return row ? this.toEntity(row) : null;
  }

  async findByIdForUpdate(id: string): Promise<User | null> {
    const [row] = await this.db.select().from(user).where(eq(user.id, id)).limit(1).for('update');
    return row ? this.toEntity(row) : null;
  }

  async findByBillingCustomerIdForUpdate(customerId: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(user)
      .where(eq(user.billingCustomerId, customerId))
      .limit(1)
      .for('update');
    return row ? this.toEntity(row) : null;
  }

  async findAll(): Promise<User[]> {
    const rows = await this.db.select().from(user).orderBy(asc(user.createdAt));
    return rows.map((r) => this.toEntity(r));
  }

  async findPage(pagination: FindUsersPagePagination): Promise<UsersPage> {
    const { cursor, limit } = pagination;
    const [countRow] = await this.db.select({ count: sql<number>`count(*)::int` }).from(user);
    const totalCount = countRow?.count ?? 0;

    const conditions = [];
    if (cursor) {
      const [cursorRow] = await this.db
        .select({ createdAt: user.createdAt, id: user.id })
        .from(user)
        .where(eq(user.id, cursor))
        .limit(1);
      if (!cursorRow) {
        return { items: [], hasNextPage: false, totalCount };
      }
      conditions.push(
        or(
          lt(user.createdAt, cursorRow.createdAt),
          and(eq(user.createdAt, cursorRow.createdAt), lt(user.id, cursorRow.id)),
        )!,
      );
    }

    const baseQuery = this.db.select().from(user);
    const rows = await (conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery)
      .orderBy(desc(user.createdAt), desc(user.id))
      .limit(limit + 1);

    const hasNextPage = rows.length > limit;
    const items = hasNextPage ? rows.slice(0, limit) : rows;
    return { items: items.map((r) => this.toEntity(r)), hasNextPage, totalCount };
  }

  async findScheduledForDeletionBefore(cutoff: Date): Promise<User[]> {
    const rows = await this.db
      .select()
      .from(user)
      .where(lte(user.deletionScheduledAt, cutoff))
      .orderBy(asc(user.deletionScheduledAt));
    return rows.map((r) => this.toEntity(r));
  }

  async create(data: {
    id: string;
    email: string;
    passwordHash?: string | null;
    name?: string | null;
    emailVerifiedAt?: Date | null;
  }): Promise<User> {
    const [row] = await this.db
      .insert(user)
      .values({ ...data, email: normalizeEmail(data.email) })
      .returning()
      .catch((error: unknown) => rethrowEmailTaken(error, EMAIL_TAKEN_ON_CREATE));
    return this.toEntity(row);
  }

  async update(
    id: string,
    data: {
      email?: string;
      role?: UserRole;
      passwordHash?: string | null;
      name?: string | null;
      timezone?: string | null;
      targetRole?: string | null;
      phone?: string | null;
      location?: string | null;
      profileLinks?: string[] | null;
      emailVerifiedAt?: Date | null;
      avatarKey?: string | null;
      weeklyDigestEnabled?: boolean;
      digestFrequency?: 'daily' | 'weekly' | 'off';
      followUpRemindersEnabled?: boolean;
      pushNotificationsEnabled?: boolean;
      weeklyApplicationGoal?: number;
      totpSecret?: string | null;
      totpEnabled?: boolean;
      defaultLlmProvider?: string | null;
      customAiPrompt?: string | null;
      useCrossApplicationContext?: boolean;
      llmFallbackWhenLimited?: boolean;
      aiSource?: AiSource;
      aiProviderOrder?: string[] | null;
      backupEmail?: string | null;
      backupEmailVerifiedAt?: Date | null;
      onboardingChecklistDismissedAt?: Date | null;
      onboardingGoals?: OnboardingGoal[];
      onboardingCompletedAt?: Date | null;
      plan?: Plan;
      planExpiresAt?: Date | null;
      planRenewsAt?: Date | null;
      planSource?: PlanSource | null;
      billingCustomerId?: string | null;
      billingSubscriptionId?: string | null;
      deletionScheduledAt?: Date | null;
    },
  ): Promise<User> {
    const [row] = await this.db
      .update(user)
      .set({ ...normalizeEmails(data), updatedAt: new Date() })
      .where(eq(user.id, id))
      .returning()
      .catch((error: unknown) => rethrowEmailTaken(error, EMAIL_TAKEN_ON_UPDATE));
    return this.toEntity(row);
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(user).where(eq(user.id, id));
  }

  async reserveAiCredits(
    userId: string,
    credits: number,
    limit: number,
    periodStart: Date,
  ): Promise<boolean> {
    // One conditional UPDATE, so two calls at 29/30 cannot both pass. A counter
    // from an earlier period reads as zero and is replaced in the same statement.
    const stale = sql`(${user.aiCreditsPeriodStart} is null or ${user.aiCreditsPeriodStart} < ${periodStart})`;
    const next = sql`case when ${stale} then ${credits}::int else ${user.aiCreditsUsed} + ${credits}::int end`;
    const [reserved] = await this.db
      .update(user)
      .set({ aiCreditsUsed: next, aiCreditsPeriodStart: periodStart })
      .where(and(eq(user.id, userId), sql`${next} <= ${limit}::int`))
      .returning({ id: user.id });
    return !!reserved;
  }

  async releaseAiCredits(userId: string, credits: number, periodStart: Date): Promise<void> {
    // Only inside the period it was charged in: a refund must not eat into the
    // next month's budget.
    await this.db
      .update(user)
      .set({ aiCreditsUsed: sql`greatest(${user.aiCreditsUsed} - ${credits}::int, 0)` })
      .where(and(eq(user.id, userId), eq(user.aiCreditsPeriodStart, periodStart)));
  }

  async updateLastDigestSentAt(id: string, sentAt: Date): Promise<void> {
    await this.db.update(user).set({ lastDigestSentAt: sentAt }).where(eq(user.id, id));
  }

  private toEntity(row: typeof user.$inferSelect): User {
    return {
      id: row.id,
      email: row.email,
      role: row.role as UserRole,
      passwordHash: row.passwordHash,
      name: row.name,
      timezone: row.timezone,
      targetRole: row.targetRole,
      phone: row.phone,
      location: row.location,
      profileLinks: row.profileLinks,
      emailVerifiedAt: row.emailVerifiedAt,
      avatarKey: row.avatarKey,
      weeklyDigestEnabled: row.weeklyDigestEnabled,
      digestFrequency: row.digestFrequency as User['digestFrequency'],
      lastDigestSentAt: row.lastDigestSentAt,
      followUpRemindersEnabled: row.followUpRemindersEnabled,
      pushNotificationsEnabled: row.pushNotificationsEnabled,
      weeklyApplicationGoal: row.weeklyApplicationGoal,
      applicationCount: row.applicationCount,
      documentBytes: row.documentBytes,
      aiCreditsUsed: row.aiCreditsUsed,
      aiCreditsPeriodStart: row.aiCreditsPeriodStart,
      plan: row.plan as Plan,
      planExpiresAt: row.planExpiresAt,
      planRenewsAt: row.planRenewsAt,
      planSource: row.planSource as PlanSource | null,
      billingCustomerId: row.billingCustomerId,
      billingSubscriptionId: row.billingSubscriptionId,
      totpSecret: row.totpSecret,
      totpEnabled: row.totpEnabled,
      defaultLlmProvider: row.defaultLlmProvider,
      customAiPrompt: row.customAiPrompt,
      useCrossApplicationContext: row.useCrossApplicationContext,
      llmFallbackWhenLimited: row.llmFallbackWhenLimited,
      aiSource: row.aiSource as AiSource,
      aiProviderOrder: row.aiProviderOrder,
      backupEmail: row.backupEmail,
      backupEmailVerifiedAt: row.backupEmailVerifiedAt,
      onboardingChecklistDismissedAt: row.onboardingChecklistDismissedAt,
      onboardingGoals: row.onboardingGoals as OnboardingGoal[],
      onboardingCompletedAt: row.onboardingCompletedAt,
      deletionScheduledAt: row.deletionScheduledAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}

/** Email and backup email are stored normalised (JEF-692); leaves other fields, and absent keys, untouched. */
function normalizeEmails<T extends { email?: string; backupEmail?: string | null }>(data: T): T {
  return {
    ...data,
    ...(data.email !== undefined ? { email: normalizeEmail(data.email) } : {}),
    ...(typeof data.backupEmail === 'string'
      ? { backupEmail: normalizeEmail(data.backupEmail) }
      : {}),
  };
}
