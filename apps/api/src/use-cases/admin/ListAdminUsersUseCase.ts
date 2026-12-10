import { PAGINATION } from '#src/use-cases/constants.js';
import { ForbiddenError } from '#src/use-cases/errors/DomainError.js';
import type { IUserRepository } from '#src/use-cases/ports/IUserRepository.js';

interface Deps {
  userRepository: IUserRepository;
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
  createdAt: Date;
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
    const caller = await this.deps.userRepository.findById(input.callerId);
    if (!caller || caller.role !== 'admin') {
      throw new ForbiddenError('Admin access required');
    }

    const rawLimit = input.limit ?? PAGINATION.DEFAULT_LIMIT;
    const limit = Math.min(Math.max(1, Math.trunc(rawLimit)), PAGINATION.MAX_LIMIT);

    const page = await this.deps.userRepository.findPage({
      cursor: input.cursor,
      limit,
    });

    const items: AdminUserSummary[] = page.items.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      createdAt: u.createdAt,
    }));

    return {
      items,
      nextCursor: page.hasNextPage ? (items[items.length - 1]?.id ?? null) : null,
      hasNextPage: page.hasNextPage,
      totalCount: page.totalCount,
    };
  }
}
