import { describe, it, expect, vi } from 'vitest';
import { AdminResolver } from '#src/interface-adapters/resolvers/AdminResolver.js';
import type { AdminSetUserPlanUseCase } from '#src/use-cases/admin/AdminSetUserPlanUseCase.js';
import type {
  AdminUserSummary,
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
          plan: 'free',
          planSource: null,
          planExpiresAt: null,
          planRenewsAt: null,
          createdAt: new Date('2026-05-01T00:00:00.000Z'),
        },
      ],
      nextCursor: null,
      hasNextPage: false,
      totalCount: 1,
    };
    const listExecute = vi.fn().mockResolvedValue(output);
    const setExecute = vi.fn();
    const resolver = new AdminResolver({
      listAdminUsersUseCase: { execute: listExecute } as unknown as ListAdminUsersUseCase,
      adminSetUserPlanUseCase: { execute: setExecute } as unknown as AdminSetUserPlanUseCase,
    });

    const result = await resolver.listUsers('admin-1', { cursor: 'c1', limit: 10 });

    expect(listExecute).toHaveBeenCalledWith({ callerId: 'admin-1', cursor: 'c1', limit: 10 });
    expect(result).toEqual(output);
  });

  it('delegates setUserPlan to AdminSetUserPlanUseCase', async () => {
    const updated: AdminUserSummary = {
      id: 'u1',
      email: 'alice@example.com',
      name: 'Alice',
      plan: 'pro',
      planSource: 'grant',
      planExpiresAt: null,
      planRenewsAt: null,
      createdAt: new Date('2026-05-01T00:00:00.000Z'),
    };
    const listExecute = vi.fn();
    const setExecute = vi.fn().mockResolvedValue(updated);
    const resolver = new AdminResolver({
      listAdminUsersUseCase: { execute: listExecute } as unknown as ListAdminUsersUseCase,
      adminSetUserPlanUseCase: { execute: setExecute } as unknown as AdminSetUserPlanUseCase,
    });

    const result = await resolver.setUserPlan('admin-1', 'u1', 'pro');

    expect(setExecute).toHaveBeenCalledWith({ callerId: 'admin-1', userId: 'u1', plan: 'pro' });
    expect(result).toEqual(updated);
  });
});
