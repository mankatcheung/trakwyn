import type { Plan } from '#src/domain/plan/Plan.js';
import type { AdminSetUserPlanUseCase } from '#src/use-cases/admin/AdminSetUserPlanUseCase.js';
import type {
  AdminUserSummary,
  ListAdminUsersOutput,
  ListAdminUsersUseCase,
} from '#src/use-cases/admin/ListAdminUsersUseCase.js';

interface Deps {
  listAdminUsersUseCase: ListAdminUsersUseCase;
  adminSetUserPlanUseCase: AdminSetUserPlanUseCase;
}

export class AdminResolver {
  constructor(private readonly deps: Deps) {}

  async listUsers(
    callerId: string,
    pagination?: { cursor?: string; limit?: number },
  ): Promise<ListAdminUsersOutput> {
    return this.deps.listAdminUsersUseCase.execute({
      callerId,
      cursor: pagination?.cursor,
      limit: pagination?.limit,
    });
  }

  async setUserPlan(callerId: string, userId: string, plan: Plan): Promise<AdminUserSummary> {
    return this.deps.adminSetUserPlanUseCase.execute({
      callerId,
      userId,
      plan,
    });
  }
}
