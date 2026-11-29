import type { IWorkExperienceRepository } from '#src/use-cases/ports/IWorkExperienceRepository.js';
import { assertUnderLimit } from '#src/use-cases/shared/assertUnderLimit.js';
import { withUserLock, type OwnerLockDeps } from '#src/use-cases/shared/withOwnerLock.js';
import { CONTENT_LIMITS } from '#src/use-cases/constants.js';
import type {
  ICreateWorkExperienceUseCase,
  CreateWorkExperienceInput,
  CreateWorkExperienceOutput,
} from '#src/use-cases/workExperience/ICreateWorkExperienceUseCase.js';

interface Deps extends OwnerLockDeps {
  workExperienceRepository: IWorkExperienceRepository;
  generateId: () => string;
}

export class CreateWorkExperienceUseCase implements ICreateWorkExperienceUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: CreateWorkExperienceInput): Promise<CreateWorkExperienceOutput> {
    // Locked, counted and inserted in one transaction, so parallel creates cannot pass the cap (JEF-704).
    return withUserLock(this.deps, input.userId, async () => {
      assertUnderLimit(
        await this.deps.workExperienceRepository.countByUserId(input.userId),
        CONTENT_LIMITS.WORK_EXPERIENCES_PER_USER,
        'work experiences',
      );
      return this.deps.workExperienceRepository.create({
        id: this.deps.generateId(),
        userId: input.userId,
        company: input.company,
        title: input.title,
        location: input.location ?? null,
        startDate: input.startDate,
        endDate: input.endDate ?? null,
        description: input.description ?? null,
      });
    });
  }
}
