import { describe, it, expect, vi } from 'vitest';
import { SetUserRoleUseCase } from '#src/use-cases/admin/SetUserRoleUseCase.js';
import { NotFoundError } from '#src/use-cases/errors/DomainError.js';
import { makeUser, makeUserRepository } from '#src/__tests__/helpers/mocks/user.js';

describe('SetUserRoleUseCase', () => {
  it('normalizes the email and updates the role', async () => {
    const existing = makeUser({ id: 'u1', email: 'admin@example.com', role: 'user' });
    const userRepository = makeUserRepository({
      findByEmail: vi.fn().mockResolvedValue(existing),
      update: vi.fn().mockResolvedValue({ ...existing, role: 'admin' }),
    });

    const useCase = new SetUserRoleUseCase({ userRepository });
    const result = await useCase.execute({ email: '  Admin@Example.COM ', role: 'admin' });

    expect(userRepository.findByEmail).toHaveBeenCalledWith('admin@example.com');
    expect(userRepository.update).toHaveBeenCalledWith('u1', { role: 'admin' });
    expect(result).toEqual({ userId: 'u1', email: 'admin@example.com', role: 'admin' });
  });

  it('throws NotFoundError when no user matches the email', async () => {
    const userRepository = makeUserRepository({
      findByEmail: vi.fn().mockResolvedValue(null),
    });

    const useCase = new SetUserRoleUseCase({ userRepository });
    await expect(useCase.execute({ email: 'nobody@example.com', role: 'admin' })).rejects.toThrow(
      NotFoundError,
    );
    expect(userRepository.update).not.toHaveBeenCalled();
  });
});
