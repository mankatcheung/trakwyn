import { effectivePlan, type Plan, type PlanSource } from '#src/domain/plan/Plan.js';
import type { User } from '#src/domain/user/User.js';
import { PAGINATION } from '#src/use-cases/constants.js';
import { ForbiddenError } from '#src/use-cases/errors/DomainError.js';
import type { IUserRepository } from '#src/use-cases/ports/IUserRepository.js';

interface Deps {
  userRepository: IUserRepository;
  now: () => Date;
}

export interface ListAdminUsersInput {
  callerId: string;
  cursor?: string;
  limit?: number;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  name: string | null;
  plan: Plan;
  planSource: PlanSource | null;
  planExpiresAt: Date | null;
  planRenewsAt: Date | null;
  createdAt: Date;
}

export function toAdminUserSummary(user: User, now: Date): AdminUserSummary {
  const plan = effectivePlan(user.plan, user.planExpiresAt, now);
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    plan,
    planSource: plan === 'pro' ? user.planSource : null,
    planExpiresAt: plan === 'pro' ? user.planExpiresAt : null,
    planRenewsAt:
      plan === 'pro' && user.planSource === 'subscription' && user.planExpiresAt === null
        ? (user.planRenewsAt ?? null)
        : null,
    createdAt: user.createdAt,
  };
}

export interface ListAdminUsersOutput {
  items: AdminUserSummary[];
  nextCursor: string | null;
  hasNextPage: boolean;
  totalCount: number;
}

/**
 * Returns a cursor-paginated list of registered users for the admin portal
 * (JEF-196). Enforces `role === 'admin'` at the use-case boundary.
 */
export class ListAdminUsersUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: ListAdminUsersInput): Promise<ListAdminUsersOutput> {
    const callerRole = await this.deps.userRepository.findRoleById(input.callerId);
    if (callerRole !== 'admin') {
      throw new ForbiddenError('Admin access required');
    }

    const rawLimit = input.limit ?? PAGINATION.DEFAULT_LIMIT;
    const limit = Math.min(Math.max(1, Math.trunc(rawLimit)), PAGINATION.MAX_LIMIT);

    const page = await this.deps.userRepository.findPage({
      cursor: input.cursor,
      limit,
    });

    const now = this.deps.now();
    const items: AdminUserSummary[] = page.items.map((u) => toAdminUserSummary(u, now));

    return {
      items,
      nextCursor: page.hasNextPage ? (items[items.length - 1]?.id ?? null) : null,
      hasNextPage: page.hasNextPage,
      totalCount: page.totalCount,
    };
  }
}
