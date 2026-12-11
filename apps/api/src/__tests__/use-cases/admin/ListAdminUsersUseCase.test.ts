import { describe, it, expect, vi } from 'vitest';
import { ListAdminUsersUseCase } from '#src/use-cases/admin/ListAdminUsersUseCase.js';
import { ForbiddenError } from '#src/use-cases/errors/DomainError.js';
import { PAGINATION } from '#src/use-cases/constants.js';
import { makeUser, makeUserRepository } from '#src/__tests__/helpers/mocks/user.js';

const NOW = new Date('2026-06-01T00:00:00.000Z');
const now = () => NOW;

describe('ListAdminUsersUseCase', () => {
  it('rejects non-admin callers with ForbiddenError', async () => {
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('user'),
    });
    const useCase = new ListAdminUsersUseCase({ userRepository, now });

    await expect(useCase.execute({ callerId: 'u1' })).rejects.toThrow(ForbiddenError);
    expect(userRepository.findPage).not.toHaveBeenCalled();
  });

  it('rejects unknown callers with ForbiddenError', async () => {
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue(null),
    });
    const useCase = new ListAdminUsersUseCase({ userRepository, now });

    await expect(useCase.execute({ callerId: 'missing' })).rejects.toThrow(ForbiddenError);
  });

  it('returns paginated user summaries with effective plan details for admin callers', async () => {
    const activePassEnd = new Date('2026-08-01T00:00:00.000Z');
    const subRenewDate = new Date('2026-07-01T00:00:00.000Z');
    const expiredTrialEnd = new Date('2026-05-15T00:00:00.000Z');
    const u1 = makeUser({
      id: 'u1',
      email: 'alice@example.com',
      name: 'Alice',
      plan: 'pro',
      planSource: 'pass',
      planExpiresAt: activePassEnd,
      createdAt: new Date('2026-05-02T10:00:00Z'),
    });
    const u2 = makeUser({
      id: 'u2',
      email: 'bob@example.com',
      name: null,
      plan: 'pro',
      planSource: 'trial',
      planExpiresAt: expiredTrialEnd,
      createdAt: new Date('2026-05-01T10:00:00Z'),
    });
    const u3 = makeUser({
      id: 'u3',
      email: 'carol@example.com',
      name: 'Carol',
      plan: 'pro',
      planSource: 'subscription',
      planExpiresAt: null,
      planRenewsAt: subRenewDate,
      createdAt: new Date('2026-05-01T09:00:00Z'),
    });
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('admin'),
      findPage: vi.fn().mockResolvedValue({
        items: [u1, u2, u3],
        hasNextPage: true,
        totalCount: 5,
      }),
    });

    const useCase = new ListAdminUsersUseCase({ userRepository, now });
    const result = await useCase.execute({ callerId: 'admin-1', limit: 3 });

    expect(userRepository.findPage).toHaveBeenCalledWith({ cursor: undefined, limit: 3 });
    expect(result).toEqual({
      items: [
        {
          id: 'u1',
          email: 'alice@example.com',
          name: 'Alice',
          plan: 'pro',
          planSource: 'pass',
          planExpiresAt: activePassEnd,
          planRenewsAt: null,
          createdAt: u1.createdAt,
        },
        {
          id: 'u2',
          email: 'bob@example.com',
          name: null,
          plan: 'free',
          planSource: null,
          planExpiresAt: null,
          planRenewsAt: null,
          createdAt: u2.createdAt,
        },
        {
          id: 'u3',
          email: 'carol@example.com',
          name: 'Carol',
          plan: 'pro',
          planSource: 'subscription',
          planExpiresAt: null,
          planRenewsAt: subRenewDate,
          createdAt: u3.createdAt,
        },
      ],
      nextCursor: 'u3',
      hasNextPage: true,
      totalCount: 5,
    });
  });

  it('clamps limit to [1, PAGINATION.MAX_LIMIT] and defaults to PAGINATION.DEFAULT_LIMIT', async () => {
    const findPage = vi.fn().mockResolvedValue({ items: [], hasNextPage: false, totalCount: 0 });
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('admin'),
      findPage,
    });
    const useCase = new ListAdminUsersUseCase({ userRepository, now });

    await useCase.execute({ callerId: 'admin-1' });
    expect(findPage).toHaveBeenLastCalledWith({
      cursor: undefined,
      limit: PAGINATION.DEFAULT_LIMIT,
    });

    await useCase.execute({ callerId: 'admin-1', limit: 9999 });
    expect(findPage).toHaveBeenLastCalledWith({ cursor: undefined, limit: PAGINATION.MAX_LIMIT });

    await useCase.execute({ callerId: 'admin-1', limit: 0 });
    expect(findPage).toHaveBeenLastCalledWith({ cursor: undefined, limit: 1 });
  });
});
