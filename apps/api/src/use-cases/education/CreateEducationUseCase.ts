import type { IEducationRepository } from '#src/use-cases/ports/IEducationRepository.js';
import { assertUnderLimit } from '#src/use-cases/shared/assertUnderLimit.js';
import { withUserLock, type OwnerLockDeps } from '#src/use-cases/shared/withOwnerLock.js';
import { CONTENT_LIMITS } from '#src/use-cases/constants.js';
import type {
  ICreateEducationUseCase,
  CreateEducationInput,
  CreateEducationOutput,
} from '#src/use-cases/education/ICreateEducationUseCase.js';

interface Deps extends OwnerLockDeps {
  educationRepository: IEducationRepository;
  generateId: () => string;
}

export class CreateEducationUseCase implements ICreateEducationUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: CreateEducationInput): Promise<CreateEducationOutput> {
    // Locked, counted and inserted in one transaction, so parallel creates cannot pass the cap (JEF-704).
    return withUserLock(this.deps, input.userId, async () => {
      assertUnderLimit(
        await this.deps.educationRepository.countByUserId(input.userId),
        CONTENT_LIMITS.EDUCATIONS_PER_USER,
        'education entries',
      );
      return this.deps.educationRepository.create({
        id: this.deps.generateId(),
        userId: input.userId,
        institution: input.institution,
        degree: input.degree ?? null,
        field: input.field ?? null,
        startDate: input.startDate,
        endDate: input.endDate ?? null,
        description: input.description ?? null,
      });
    });
  }
}
