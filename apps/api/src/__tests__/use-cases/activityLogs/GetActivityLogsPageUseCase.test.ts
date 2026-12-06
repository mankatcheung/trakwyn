import { describe, it, expect, vi } from 'vitest';
import { GetActivityLogsPageUseCase } from '#src/use-cases/activityLogs/GetActivityLogsPageUseCase.js';
import type { ActivityLog } from '#src/domain/activityLog/ActivityLog.js';
import { makeActivityLogRepository } from '#src/__tests__/helpers/mocks/activity.js';
import { makeApplication, makeApplicationRepository } from '#src/__tests__/helpers/mocks/jobs.js';

const makeLog = (id: string): ActivityLog => ({
  id,
  applicationId: 'app-1',
  actorId: 'user-1',
  eventType: 'note_added',
  payload: '{}',
  createdAt: new Date('2024-01-01T00:00:00Z'),
});

const setup = (overrides?: Parameters<typeof makeActivityLogRepository>[0]) => {
  const applicationRepository = makeApplicationRepository({
    findById: vi.fn().mockResolvedValue(makeApplication()),
  });
  const activityLogRepository = makeActivityLogRepository(overrides);
  const useCase = new GetActivityLogsPageUseCase({ applicationRepository, activityLogRepository });
  return { useCase, activityLogRepository, applicationRepository };
};

describe('GetActivityLogsPageUseCase', () => {
  it('throws NOT_FOUND when the application does not exist, without reading the log', async () => {
    const activityLogRepository = makeActivityLogRepository();
    const useCase = new GetActivityLogsPageUseCase({
      applicationRepository: makeApplicationRepository({
        findById: vi.fn().mockResolvedValue(null),
      }),
      activityLogRepository,
    });

    const err = await useCase
      .execute({ userId: 'user-1', applicationId: 'app-missing' })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('NOT_FOUND');
    expect(activityLogRepository.findPageByApplicationId).not.toHaveBeenCalled();
  });

  it('throws FORBIDDEN when the application belongs to another user, without reading the log', async () => {
    const activityLogRepository = makeActivityLogRepository();
    const useCase = new GetActivityLogsPageUseCase({
      applicationRepository: makeApplicationRepository({
        findById: vi.fn().mockResolvedValue(makeApplication({ userId: 'other-user' })),
      }),
      activityLogRepository,
    });

    const err = await useCase.execute({ userId: 'user-1', applicationId: 'app-1' }).catch((e) => e);

    expect((err as { code: string }).code).toBe('FORBIDDEN');
    expect(activityLogRepository.findPageByApplicationId).not.toHaveBeenCalled();
  });

  it('defaults the limit to a page of 20 and passes no cursor', async () => {
    const { useCase, activityLogRepository } = setup();

    await useCase.execute({ userId: 'user-1', applicationId: 'app-1' });

    expect(activityLogRepository.findPageByApplicationId).toHaveBeenCalledWith('app-1', {
      cursor: undefined,
      limit: 20,
    });
  });

  it('passes the cursor and a limit within bounds through unchanged', async () => {
    const { useCase, activityLogRepository } = setup();

    await useCase.execute({
      userId: 'user-1',
      applicationId: 'app-1',
      cursor: 'log-5',
      limit: 50,
    });

    expect(activityLogRepository.findPageByApplicationId).toHaveBeenCalledWith('app-1', {
      cursor: 'log-5',
      limit: 50,
    });
  });

  it('clamps a limit above the maximum down to 100', async () => {
    const { useCase, activityLogRepository } = setup();

    await useCase.execute({ userId: 'user-1', applicationId: 'app-1', limit: 5000 });

    expect(activityLogRepository.findPageByApplicationId).toHaveBeenCalledWith('app-1', {
      cursor: undefined,
      limit: 100,
    });
  });

  it('clamps a limit below 1 up to 1', async () => {
    const { useCase, activityLogRepository } = setup();

    await useCase.execute({ userId: 'user-1', applicationId: 'app-1', limit: 0 });

    expect(activityLogRepository.findPageByApplicationId).toHaveBeenCalledWith('app-1', {
      cursor: undefined,
      limit: 1,
    });
  });

  it('returns the last entry id as nextCursor when there is a next page', async () => {
    const items = [makeLog('log-3'), makeLog('log-2')];
    const { useCase } = setup({
      findPageByApplicationId: vi.fn().mockResolvedValue({ items, hasNextPage: true }),
    });

    const result = await useCase.execute({ userId: 'user-1', applicationId: 'app-1', limit: 2 });

    expect(result).toEqual({ items, hasNextPage: true, nextCursor: 'log-2' });
  });

  it('returns no nextCursor on the last page', async () => {
    const items = [makeLog('log-1')];
    const { useCase } = setup({
      findPageByApplicationId: vi.fn().mockResolvedValue({ items, hasNextPage: false }),
    });

    const result = await useCase.execute({ userId: 'user-1', applicationId: 'app-1' });

    expect(result).toEqual({ items, hasNextPage: false, nextCursor: null });
  });

  it('returns an empty page with no cursor when there is nothing to show', async () => {
    const { useCase } = setup();

    const result = await useCase.execute({ userId: 'user-1', applicationId: 'app-1' });

    expect(result).toEqual({ items: [], hasNextPage: false, nextCursor: null });
  });
});
