import { describe, it, expect, vi } from 'vitest';
import { ActivityLogResolver } from '#src/interface-adapters/resolvers/ActivityLogResolver.js';
import { ActivityLogMapper } from '#src/interface-adapters/mappers/ActivityLogMapper.js';
import type { IGetActivityLogsUseCase } from '#src/use-cases/activityLogs/IGetActivityLogsUseCase.js';
import type { IGetActivityLogsPageUseCase } from '#src/use-cases/activityLogs/IGetActivityLogsPageUseCase.js';

const stub = <T>(methods: Partial<T>): T => methods as T;

const makeDeps = (overrides?: object) => ({
  getActivityLogsUseCase: stub<IGetActivityLogsUseCase>({ execute: vi.fn() }),
  getActivityLogsPageUseCase: stub<IGetActivityLogsPageUseCase>({ execute: vi.fn() }),
  activityLogMapper: new ActivityLogMapper(),
  ...overrides,
});

describe('ActivityLogResolver', () => {
  it('takes the user id as an argument rather than reaching into a GraphQL context', async () => {
    const deps = makeDeps({
      getActivityLogsUseCase: stub<IGetActivityLogsUseCase>({
        execute: vi.fn().mockResolvedValue([]),
      }),
    });

    // The other twenty resolvers are callable without any GraphQL knowledge;
    // this one used to require a context object, which is what tied an
    // interface adapter to the http layer. Authorization moved to the query,
    // where every other query already does it.
    await new ActivityLogResolver(deps).getActivityLogs('user-1', 'app-1');

    expect(deps.getActivityLogsUseCase.execute).toHaveBeenCalledWith({
      applicationId: 'app-1',
      userId: 'user-1',
    });
  });

  it('maps each log to a DTO', async () => {
    const logs = [
      {
        id: 'log-1',
        applicationId: 'app-1',
        actorId: 'user-1',
        eventType: 'note_added' as const,
        payload: '{}',
        createdAt: new Date('2024-01-01T00:00:00.000Z'),
      },
    ];
    const deps = makeDeps({
      getActivityLogsUseCase: stub<IGetActivityLogsUseCase>({
        execute: vi.fn().mockResolvedValue(logs),
      }),
    });

    const result = await new ActivityLogResolver(deps).getActivityLogs('user-1', 'app-1');

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('log-1');
    expect(result[0].createdAt).toBe('2024-01-01T00:00:00.000Z');
  });

  describe('getActivityLogsPage', () => {
    const log = {
      id: 'log-1',
      applicationId: 'app-1',
      actorId: 'user-1',
      eventType: 'note_added' as const,
      payload: '{}',
      createdAt: new Date('2024-01-01T00:00:00.000Z'),
    };

    it('passes the user, application, cursor and limit to the use case', async () => {
      const deps = makeDeps({
        getActivityLogsPageUseCase: stub<IGetActivityLogsPageUseCase>({
          execute: vi.fn().mockResolvedValue({ items: [], nextCursor: null, hasNextPage: false }),
        }),
      });

      await new ActivityLogResolver(deps).getActivityLogsPage('user-1', 'app-1', {
        cursor: 'log-9',
        limit: 10,
      });

      expect(deps.getActivityLogsPageUseCase.execute).toHaveBeenCalledWith({
        userId: 'user-1',
        applicationId: 'app-1',
        cursor: 'log-9',
        limit: 10,
      });
    });

    it('maps each entry to a DTO and keeps the paging fields', async () => {
      const deps = makeDeps({
        getActivityLogsPageUseCase: stub<IGetActivityLogsPageUseCase>({
          execute: vi
            .fn()
            .mockResolvedValue({ items: [log], nextCursor: 'log-1', hasNextPage: true }),
        }),
      });

      const result = await new ActivityLogResolver(deps).getActivityLogsPage('user-1', 'app-1', {});

      expect(result).toEqual({
        items: [
          {
            id: 'log-1',
            applicationId: 'app-1',
            actorId: 'user-1',
            eventType: 'note_added',
            payload: '{}',
            createdAt: '2024-01-01T00:00:00.000Z',
          },
        ],
        nextCursor: 'log-1',
        hasNextPage: true,
      });
    });

    it('lets the use case refuse an application that is not the caller’s', async () => {
      const forbidden = Object.assign(new Error('Forbidden'), { code: 'FORBIDDEN' });
      const deps = makeDeps({
        getActivityLogsPageUseCase: stub<IGetActivityLogsPageUseCase>({
          execute: vi.fn().mockRejectedValue(forbidden),
        }),
      });

      await expect(
        new ActivityLogResolver(deps).getActivityLogsPage('user-1', 'app-2', {}),
      ).rejects.toBe(forbidden);
    });
  });
});
