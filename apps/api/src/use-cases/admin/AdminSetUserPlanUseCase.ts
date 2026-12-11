import { effectivePlan, type Plan, type PlanSource } from '#src/domain/plan/Plan.js';
import {
  toAdminUserSummary,
  type AdminUserSummary,
} from '#src/use-cases/admin/ListAdminUsersUseCase.js';
import { ConflictError, ForbiddenError, NotFoundError } from '#src/use-cases/errors/DomainError.js';
import type { ITransactionManager } from '#src/use-cases/ports/ITransactionManager.js';
import type { IUserRepository } from '#src/use-cases/ports/IUserRepository.js';
import { runInTransaction } from '#src/use-cases/runInTransaction.js';

interface Deps {
  userRepository: IUserRepository;
  transactionManager?: ITransactionManager;
  now: () => Date;
}

export interface AdminSetUserPlanInput {
  callerId: string;
  userId: string;
  plan: Plan;
}

const PAID_PLAN_SOURCES: ReadonlySet<PlanSource> = new Set(['subscription', 'pass']);

/**
 * Lets an admin grant Pro (`planSource: 'grant'`) or revert a non-paid Pro
 * user back to Free from the admin portal (JEF-753). Refuses to touch accounts
 * with an active paid Polar subscription or pass so billing state is never
 * overwritten or disrupted.
 */
export class AdminSetUserPlanUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: AdminSetUserPlanInput): Promise<AdminUserSummary> {
    const callerRole = await this.deps.userRepository.findRoleById(input.callerId);
    if (callerRole !== 'admin') {
      throw new ForbiddenError('Admin access required');
    }

    return runInTransaction(this.deps.transactionManager, async () => {
      const user = await this.deps.userRepository.findByIdForUpdate(input.userId);
      if (!user) {
        throw new NotFoundError('User');
      }

      const now = this.deps.now();
      const currentPlan = effectivePlan(user.plan, user.planExpiresAt, now);
      if (
        currentPlan === 'pro' &&
        user.planSource !== null &&
        PAID_PLAN_SOURCES.has(user.planSource)
      ) {
        throw new ConflictError(
          'Cannot change plan for a user with an active paid subscription or pass',
        );
      }

      const planSource: PlanSource | null = input.plan === 'pro' ? 'grant' : null;
      const updated = await this.deps.userRepository.update(user.id, {
        plan: input.plan,
        planSource,
        planExpiresAt: null,
        planRenewsAt: null,
      });

      return toAdminUserSummary(updated, now);
    });
  }
}
