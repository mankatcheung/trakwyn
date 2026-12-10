import type {
  ListAdminUsersOutput,
  ListAdminUsersUseCase,
} from '#src/use-cases/admin/ListAdminUsersUseCase.js';

interface Deps {
  listAdminUsersUseCase: ListAdminUsersUseCase;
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
}
