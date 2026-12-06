import type { IGetActivityLogsUseCase } from '#src/use-cases/activityLogs/IGetActivityLogsUseCase.js';
import type { IGetActivityLogsPageUseCase } from '#src/use-cases/activityLogs/IGetActivityLogsPageUseCase.js';
import type {
  ActivityLogMapper,
  ActivityLogDTO,
  ActivityLogConnectionDTO,
} from '#src/interface-adapters/mappers/ActivityLogMapper.js';

interface Deps {
  getActivityLogsUseCase: IGetActivityLogsUseCase;
  getActivityLogsPageUseCase: IGetActivityLogsPageUseCase;
  activityLogMapper: ActivityLogMapper;
}

interface GetActivityLogsPageInput {
  cursor?: string;
  limit?: number;
}

export class ActivityLogResolver {
  constructor(private readonly deps: Deps) {}

  async getActivityLogs(userId: string, applicationId: string): Promise<ActivityLogDTO[]> {
    const logs = await this.deps.getActivityLogsUseCase.execute({ applicationId, userId });
    return logs.map((l) => this.deps.activityLogMapper.toDTO(l));
  }

  async getActivityLogsPage(
    userId: string,
    applicationId: string,
    input: GetActivityLogsPageInput,
  ): Promise<ActivityLogConnectionDTO> {
    const result = await this.deps.getActivityLogsPageUseCase.execute({
      userId,
      applicationId,
      ...input,
    });
    return {
      items: result.items.map((l) => this.deps.activityLogMapper.toDTO(l)),
      nextCursor: result.nextCursor,
      hasNextPage: result.hasNextPage,
    };
  }
}
