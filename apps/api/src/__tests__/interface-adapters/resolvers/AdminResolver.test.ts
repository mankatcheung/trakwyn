import { describe, it, expect, vi } from 'vitest';
import { AdminResolver } from '#src/interface-adapters/resolvers/AdminResolver.js';
import type {
  ListAdminUsersOutput,
  ListAdminUsersUseCase,
} from '#src/use-cases/admin/ListAdminUsersUseCase.js';

describe('AdminResolver', () => {
  it('delegates listUsers to ListAdminUsersUseCase', async () => {
    const output: ListAdminUsersOutput = {
      items: [
        {
          id: 'u1',
          email: 'alice@example.com',
          name: 'Alice',
          createdAt: new Date('2026-05-01T00:00:00.000Z'),
        },
      ],
      nextCursor: null,
      hasNextPage: false,
      totalCount: 1,
    };
    const execute = vi.fn().mockResolvedValue(output);
    const resolver = new AdminResolver({
      listAdminUsersUseCase: { execute } as unknown as ListAdminUsersUseCase,
    });

    const result = await resolver.listUsers('admin-1', { cursor: 'c1', limit: 10 });

    expect(execute).toHaveBeenCalledWith({ callerId: 'admin-1', cursor: 'c1', limit: 10 });
    expect(result).toEqual(output);
  });
});
