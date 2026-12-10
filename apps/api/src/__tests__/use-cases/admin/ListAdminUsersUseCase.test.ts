import { describe, it, expect, vi } from 'vitest';
import { ListAdminUsersUseCase } from '#src/use-cases/admin/ListAdminUsersUseCase.js';
import { ForbiddenError } from '#src/use-cases/errors/DomainError.js';
import { PAGINATION } from '#src/use-cases/constants.js';
import { makeUser, makeUserRepository } from '#src/__tests__/helpers/mocks/user.js';

describe('ListAdminUsersUseCase', () => {
  it('rejects non-admin callers with ForbiddenError', async () => {
    const userRepository = makeUserRepository({
      findById: vi.fn().mockResolvedValue(makeUser({ id: 'u1', role: 'user' })),
    });
    const useCase = new ListAdminUsersUseCase({ userRepository });

    await expect(useCase.execute({ callerId: 'u1' })).rejects.toThrow(ForbiddenError);
    expect(userRepository.findPage).not.toHaveBeenCalled();
  });

  it('rejects unknown callers with ForbiddenError', async () => {
    const userRepository = makeUserRepository({
      findById: vi.fn().mockResolvedValue(null),
    });
    const useCase = new ListAdminUsersUseCase({ userRepository });

    await expect(useCase.execute({ callerId: 'missing' })).rejects.toThrow(ForbiddenError);
  });

  it('returns paginated user summaries for admin callers', async () => {
    const admin = makeUser({ id: 'admin-1', email: 'admin@example.com', role: 'admin' });
    const u1 = makeUser({
      id: 'u1',
      email: 'alice@example.com',
      name: 'Alice',
      createdAt: new Date('2026-05-02T10:00:00Z'),
    });
    const u2 = makeUser({
      id: 'u2',
      email: 'bob@example.com',
      name: null,
      createdAt: new Date('2026-05-01T10:00:00Z'),
    });
    const userRepository = makeUserRepository({
      findById: vi.fn().mockResolvedValue(admin),
      findPage: vi.fn().mockResolvedValue({
        items: [u1, u2],
        hasNextPage: true,
        totalCount: 5,
      }),
    });

    const useCase = new ListAdminUsersUseCase({ userRepository });
    const result = await useCase.execute({ callerId: 'admin-1', limit: 2 });

    expect(userRepository.findPage).toHaveBeenCalledWith({ cursor: undefined, limit: 2 });
    expect(result).toEqual({
      items: [
        { id: 'u1', email: 'alice@example.com', name: 'Alice', createdAt: u1.createdAt },
        { id: 'u2', email: 'bob@example.com', name: null, createdAt: u2.createdAt },
      ],
      nextCursor: 'u2',
      hasNextPage: true,
      totalCount: 5,
    });
  });

  it('clamps limit to [1, PAGINATION.MAX_LIMIT] and defaults to PAGINATION.DEFAULT_LIMIT', async () => {
    const admin = makeUser({ id: 'admin-1', role: 'admin' });
    const findPage = vi.fn().mockResolvedValue({ items: [], hasNextPage: false, totalCount: 0 });
    const userRepository = makeUserRepository({
      findById: vi.fn().mockResolvedValue(admin),
      findPage,
    });
    const useCase = new ListAdminUsersUseCase({ userRepository });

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
