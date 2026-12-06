import { PAGINATION } from '#src/use-cases/constants.js';
import { ForbiddenError, NotFoundError } from '#src/use-cases/errors/DomainError.js';
import type { IApplicationRepository } from '#src/use-cases/ports/IApplicationRepository.js';
import type { IActivityLogRepository } from '#src/use-cases/ports/IActivityLogRepository.js';
import type {
  IGetActivityLogsPageUseCase,
  GetActivityLogsPageInput,
  GetActivityLogsPageOutput,
} from '#src/use-cases/activityLogs/IGetActivityLogsPageUseCase.js';

interface Deps {
  applicationRepository: IApplicationRepository;
  activityLogRepository: IActivityLogRepository;
}

/**
 * One page of an application's activity log, newest first (JEF-732). Ownership
 * is checked the way `GetActivityLogsUseCase` does it, before the log is read.
 */
export class GetActivityLogsPageUseCase implements IGetActivityLogsPageUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: GetActivityLogsPageInput): Promise<GetActivityLogsPageOutput> {
    const app = await this.deps.applicationRepository.findById(input.applicationId);
    if (!app) throw new NotFoundError('Application not found');
    if (app.userId !== input.userId) throw new ForbiddenError('Forbidden');

    const limit = Math.max(
      1,
      Math.min(input.limit ?? PAGINATION.DEFAULT_LIMIT, PAGINATION.MAX_LIMIT),
    );

    const { items, hasNextPage } = await this.deps.activityLogRepository.findPageByApplicationId(
      input.applicationId,
      { cursor: input.cursor, limit },
    );

    return {
      items,
      hasNextPage,
      nextCursor: hasNextPage ? items[items.length - 1].id : null,
    };
  }
}
