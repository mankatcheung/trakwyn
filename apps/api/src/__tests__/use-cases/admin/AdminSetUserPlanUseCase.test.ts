import { describe, it, expect, vi } from 'vitest';
import { AdminSetUserPlanUseCase } from '#src/use-cases/admin/AdminSetUserPlanUseCase.js';
import { ConflictError, ForbiddenError, NotFoundError } from '#src/use-cases/errors/DomainError.js';
import { makeUser, makeUserRepository } from '#src/__tests__/helpers/mocks/user.js';

const NOW = new Date('2026-06-01T00:00:00.000Z');
const now = () => NOW;

describe('AdminSetUserPlanUseCase', () => {
  it('rejects non-admin callers with ForbiddenError', async () => {
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('user'),
    });
    const useCase = new AdminSetUserPlanUseCase({ userRepository, now });

    await expect(useCase.execute({ callerId: 'u1', userId: 'u2', plan: 'pro' })).rejects.toThrow(
      ForbiddenError,
    );
    expect(userRepository.findByIdForUpdate).not.toHaveBeenCalled();
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('rejects unknown callers with ForbiddenError', async () => {
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue(null),
    });
    const useCase = new AdminSetUserPlanUseCase({ userRepository, now });

    await expect(
      useCase.execute({ callerId: 'missing', userId: 'u2', plan: 'pro' }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('throws NotFoundError when target user does not exist', async () => {
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('admin'),
      findByIdForUpdate: vi.fn().mockResolvedValue(null),
    });
    const useCase = new AdminSetUserPlanUseCase({ userRepository, now });

    await expect(
      useCase.execute({ callerId: 'admin-1', userId: 'missing', plan: 'pro' }),
    ).rejects.toThrow(NotFoundError);
  });

  it('upgrades a free user to Pro as a grant without touching billing ids', async () => {
    const target = makeUser({
      id: 'u1',
      email: 'free@example.com',
      name: 'Free User',
      plan: 'free',
      planSource: null,
      planExpiresAt: null,
      billingCustomerId: 'cus_old',
      billingSubscriptionId: null,
    });
    const updated = { ...target, plan: 'pro' as const, planSource: 'grant' as const };
    const update = vi.fn().mockResolvedValue(updated);
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('admin'),
      findByIdForUpdate: vi.fn().mockResolvedValue(target),
      update,
    });

    const useCase = new AdminSetUserPlanUseCase({ userRepository, now });
    const result = await useCase.execute({ callerId: 'admin-1', userId: 'u1', plan: 'pro' });

    expect(update).toHaveBeenCalledWith('u1', {
      plan: 'pro',
      planSource: 'grant',
      planExpiresAt: null,
      planRenewsAt: null,
    });
    expect(result).toEqual({
      id: 'u1',
      email: 'free@example.com',
      name: 'Free User',
      plan: 'pro',
      planSource: 'grant',
      planExpiresAt: null,
      planRenewsAt: null,
      createdAt: target.createdAt,
    });
  });

  it('downgrades a granted Pro user back to Free', async () => {
    const target = makeUser({
      id: 'u1',
      plan: 'pro',
      planSource: 'grant',
      planExpiresAt: null,
    });
    const updated = { ...target, plan: 'free' as const, planSource: null, planExpiresAt: null };
    const update = vi.fn().mockResolvedValue(updated);
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('admin'),
      findByIdForUpdate: vi.fn().mockResolvedValue(target),
      update,
    });

    const useCase = new AdminSetUserPlanUseCase({ userRepository, now });
    const result = await useCase.execute({ callerId: 'admin-1', userId: 'u1', plan: 'free' });

    expect(update).toHaveBeenCalledWith('u1', {
      plan: 'free',
      planSource: null,
      planExpiresAt: null,
      planRenewsAt: null,
    });
    expect(result.plan).toBe('free');
    expect(result.planSource).toBeNull();
  });

  it('downgrades an active trial Pro user back to Free', async () => {
    const target = makeUser({
      id: 'u1',
      plan: 'pro',
      planSource: 'trial',
      planExpiresAt: new Date('2026-07-01T00:00:00.000Z'),
    });
    const updated = { ...target, plan: 'free' as const, planSource: null, planExpiresAt: null };
    const update = vi.fn().mockResolvedValue(updated);
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('admin'),
      findByIdForUpdate: vi.fn().mockResolvedValue(target),
      update,
    });

    const useCase = new AdminSetUserPlanUseCase({ userRepository, now });
    const result = await useCase.execute({ callerId: 'admin-1', userId: 'u1', plan: 'free' });

    expect(update).toHaveBeenCalledWith('u1', {
      plan: 'free',
      planSource: null,
      planExpiresAt: null,
      planRenewsAt: null,
    });
    expect(result.plan).toBe('free');
  });

  it('refuses with ConflictError when user has an active paid subscription', async () => {
    const target = makeUser({
      id: 'u1',
      plan: 'pro',
      planSource: 'subscription',
      planExpiresAt: null,
      billingCustomerId: 'cus_1',
      billingSubscriptionId: 'sub_1',
    });
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('admin'),
      findByIdForUpdate: vi.fn().mockResolvedValue(target),
    });

    const useCase = new AdminSetUserPlanUseCase({ userRepository, now });

    await expect(
      useCase.execute({ callerId: 'admin-1', userId: 'u1', plan: 'free' }),
    ).rejects.toThrow(ConflictError);
    await expect(
      useCase.execute({ callerId: 'admin-1', userId: 'u1', plan: 'pro' }),
    ).rejects.toThrow(ConflictError);
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('refuses with ConflictError when user has an active paid pass', async () => {
    const target = makeUser({
      id: 'u1',
      plan: 'pro',
      planSource: 'pass',
      planExpiresAt: new Date('2026-09-01T00:00:00.000Z'),
      billingCustomerId: 'cus_2',
      billingSubscriptionId: null,
    });
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('admin'),
      findByIdForUpdate: vi.fn().mockResolvedValue(target),
    });

    const useCase = new AdminSetUserPlanUseCase({ userRepository, now });

    await expect(
      useCase.execute({ callerId: 'admin-1', userId: 'u1', plan: 'free' }),
    ).rejects.toThrow(ConflictError);
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('allows upgrading a user whose previous paid subscription or pass has already expired', async () => {
    const target = makeUser({
      id: 'u1',
      plan: 'pro',
      planSource: 'subscription',
      planExpiresAt: new Date('2026-05-01T00:00:00.000Z'),
      billingCustomerId: 'cus_1',
      billingSubscriptionId: 'sub_1',
    });
    const updated = {
      ...target,
      plan: 'pro' as const,
      planSource: 'grant' as const,
      planExpiresAt: null,
    };
    const update = vi.fn().mockResolvedValue(updated);
    const userRepository = makeUserRepository({
      findRoleById: vi.fn().mockResolvedValue('admin'),
      findByIdForUpdate: vi.fn().mockResolvedValue(target),
      update,
    });

    const useCase = new AdminSetUserPlanUseCase({ userRepository, now });
    const result = await useCase.execute({ callerId: 'admin-1', userId: 'u1', plan: 'pro' });

    expect(update).toHaveBeenCalledWith('u1', {
      plan: 'pro',
      planSource: 'grant',
      planExpiresAt: null,
      planRenewsAt: null,
    });
    expect(result.plan).toBe('pro');
    expect(result.planSource).toBe('grant');
  });
});
