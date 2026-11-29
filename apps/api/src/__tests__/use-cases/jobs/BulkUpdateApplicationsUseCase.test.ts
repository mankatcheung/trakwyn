import { describe, it, expect, vi } from 'vitest';
import { BulkUpdateApplicationsUseCase } from '#src/use-cases/jobs/BulkUpdateApplicationsUseCase.js';
import { makeTransactionManager } from '#src/__tests__/helpers/mocks/infrastructure.js';
import { makeApplication } from '#src/__tests__/helpers/mocks/jobs.js';
import { NotFoundError } from '#src/use-cases/errors/DomainError.js';
import type { IUpdateApplicationUseCase } from '#src/use-cases/jobs/IUpdateApplicationUseCase.js';

const stub = <T>(methods: Partial<T>): T => methods as T;

describe('BulkUpdateApplicationsUseCase', () => {
  it('rejects an empty id list', async () => {
    const updateApplicationUseCase = stub<IUpdateApplicationUseCase>({ execute: vi.fn() });
    const useCase = new BulkUpdateApplicationsUseCase({ updateApplicationUseCase });

    const err = await useCase
      .execute({ userId: 'user-1', applicationIds: [], status: 'applied' })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('VALIDATION');
    expect(updateApplicationUseCase.execute).not.toHaveBeenCalled();
  });

  it('rejects more ids than the configured max', async () => {
    const updateApplicationUseCase = stub<IUpdateApplicationUseCase>({ execute: vi.fn() });
    const useCase = new BulkUpdateApplicationsUseCase({ updateApplicationUseCase });
    const applicationIds = Array.from({ length: 201 }, (_, i) => `app-${i}`);

    const err = await useCase
      .execute({ userId: 'user-1', applicationIds, status: 'applied' })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('VALIDATION');
    expect(updateApplicationUseCase.execute).not.toHaveBeenCalled();
  });

  it('calls updateApplicationUseCase for every id with the same status/starred', async () => {
    const updateApplicationUseCase = stub<IUpdateApplicationUseCase>({
      execute: vi
        .fn()
        .mockImplementation(({ applicationId }) =>
          Promise.resolve(makeApplication({ id: applicationId, status: 'interviewing' })),
        ),
    });
    const useCase = new BulkUpdateApplicationsUseCase({ updateApplicationUseCase });

    const result = await useCase.execute({
      userId: 'user-1',
      applicationIds: ['app-1', 'app-2'],
      status: 'interviewing',
    });

    expect(updateApplicationUseCase.execute).toHaveBeenCalledWith({
      userId: 'user-1',
      applicationId: 'app-1',
      status: 'interviewing',
      starred: undefined,
    });
    expect(updateApplicationUseCase.execute).toHaveBeenCalledWith({
      userId: 'user-1',
      applicationId: 'app-2',
      status: 'interviewing',
      starred: undefined,
    });
    expect(result).toHaveLength(2);
  });

  it('propagates a per-item error (e.g. FORBIDDEN for one id) and rejects the whole batch', async () => {
    const updateApplicationUseCase = stub<IUpdateApplicationUseCase>({
      execute: vi.fn().mockImplementation(({ applicationId }) => {
        if (applicationId === 'app-2') {
          return Promise.reject(Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' }));
        }
        return Promise.resolve(makeApplication({ id: applicationId }));
      }),
    });
    const useCase = new BulkUpdateApplicationsUseCase({ updateApplicationUseCase });

    const err = await useCase
      .execute({ userId: 'user-1', applicationIds: ['app-1', 'app-2'], starred: true })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('FORBIDDEN');
  });

  it('runs the items one at a time and stops at the first failure (JEF-696)', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const updateApplicationUseCase = stub<IUpdateApplicationUseCase>({
      execute: vi.fn().mockImplementation(async ({ applicationId }) => {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 1));
        inFlight--;
        if (applicationId === 'app-2') throw new NotFoundError('Application not found');
        return makeApplication({ id: applicationId });
      }),
    });
    const useCase = new BulkUpdateApplicationsUseCase({ updateApplicationUseCase });

    const err = await useCase
      .execute({ userId: 'user-1', applicationIds: ['app-1', 'app-2', 'app-3'], starred: true })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('NOT_FOUND');
    expect(maxInFlight).toBe(1);
    expect(updateApplicationUseCase.execute).toHaveBeenCalledTimes(2);
  });

  it('returns the results in the order of the ids', async () => {
    const updateApplicationUseCase = stub<IUpdateApplicationUseCase>({
      execute: vi
        .fn()
        .mockImplementation(({ applicationId }) =>
          Promise.resolve(makeApplication({ id: applicationId })),
        ),
    });
    const useCase = new BulkUpdateApplicationsUseCase({ updateApplicationUseCase });

    const result = await useCase.execute({
      userId: 'user-1',
      applicationIds: ['app-3', 'app-1', 'app-2'],
      starred: true,
    });

    expect(result.map((app) => app.id)).toEqual(['app-3', 'app-1', 'app-2']);
  });

  it('wraps the batch in a single transaction when transactionManager is provided', async () => {
    const updateApplicationUseCase = stub<IUpdateApplicationUseCase>({
      execute: vi.fn().mockResolvedValue(makeApplication()),
    });
    const transactionManager = makeTransactionManager();
    const useCase = new BulkUpdateApplicationsUseCase({
      updateApplicationUseCase,
      transactionManager,
    });

    await useCase.execute({ userId: 'user-1', applicationIds: ['app-1', 'app-2'], starred: true });

    expect(transactionManager.run).toHaveBeenCalledOnce();
    expect(updateApplicationUseCase.execute).toHaveBeenCalledTimes(2);
  });
});
