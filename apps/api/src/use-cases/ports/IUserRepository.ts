import type { User } from '#src/domain/user/User.js';
import type { Plan, PlanSource } from '#src/domain/plan/Plan.js';
import type { AiSource } from '#src/domain/user/AiSource.js';
import type { OnboardingGoal } from '#src/domain/user/OnboardingGoal.js';
import type { UserRole } from '#src/domain/user/UserRole.js';

export interface FindUsersPagePagination {
  cursor?: string;
  limit: number;
}

export interface UsersPage {
  items: User[];
  hasNextPage: boolean;
  totalCount: number;
}

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  /** Uncached role lookup for admin authorization so role revocation takes effect immediately (JEF-196). */
  findRoleById(id: string): Promise<UserRole | null>;
  findByEmail(email: string): Promise<User | null>;
  findByBackupEmail(email: string): Promise<User | null>;
  findByBillingCustomerId(customerId: string): Promise<User | null>;
  /**
   * `findById` with the row locked (`for update`) until the ambient transaction
   * ends (JEF-701), so a read-then-write cannot race another one for the same
   * user. Never cached. Outside a transaction the lock is released at once.
   */
  findByIdForUpdate(id: string): Promise<User | null>;
  /** `findByBillingCustomerId` with the row locked, as `findByIdForUpdate` (JEF-701). */
  findByBillingCustomerIdForUpdate(customerId: string): Promise<User | null>;
  findAll(): Promise<User[]>;
  /** Paginated users for the admin portal (JEF-196), newest first (`createdAt DESC, id DESC`). */
  findPage(pagination: FindUsersPagePagination): Promise<UsersPage>;
  /** Accounts whose scheduled deletion date is at or before `cutoff` (JEF-463), oldest first. */
  findScheduledForDeletionBefore(cutoff: Date): Promise<User[]>;
  create(data: {
    id: string;
    email: string;
    passwordHash?: string | null;
    name?: string | null;
    emailVerifiedAt?: Date | null;
  }): Promise<User>;
  update(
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
  ): Promise<User>;
  delete(id: string): Promise<void>;
  /**
   * Spends `credits` of hosted AI against `limit` for the period starting at
   * `periodStart` (JEF-447), in one conditional UPDATE so concurrent calls
   * cannot overshoot. A counter from an earlier period restarts at zero.
   * Returns false, changing nothing, when it would pass the limit.
   */
  reserveAiCredits(
    userId: string,
    credits: number,
    limit: number,
    periodStart: Date,
  ): Promise<boolean>;
  /** Gives `credits` back, only if the counter still belongs to `periodStart`. */
  releaseAiCredits(userId: string, credits: number, periodStart: Date): Promise<void>;
  updateLastDigestSentAt(id: string, sentAt: Date): Promise<void>;
}
