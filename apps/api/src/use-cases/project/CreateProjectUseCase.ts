import type { IProjectRepository } from '#src/use-cases/ports/IProjectRepository.js';
import { assertUnderLimit } from '#src/use-cases/shared/assertUnderLimit.js';
import { withUserLock, type OwnerLockDeps } from '#src/use-cases/shared/withOwnerLock.js';
import {
  optionalLongText,
  optionalText,
  optionalWebUrl,
  requiredText,
} from '#src/use-cases/shared/profileEntryFields.js';
import { CONTENT_LIMITS } from '#src/use-cases/constants.js';
import type {
  ICreateProjectUseCase,
  CreateProjectInput,
  CreateProjectOutput,
} from '#src/use-cases/project/ICreateProjectUseCase.js';

interface Deps extends OwnerLockDeps {
  projectRepository: IProjectRepository;
  generateId: () => string;
}

export class CreateProjectUseCase implements ICreateProjectUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: CreateProjectInput): Promise<CreateProjectOutput> {
    // Locked, counted and inserted in one transaction, so parallel creates cannot pass the cap (JEF-704).
    return withUserLock(this.deps, input.userId, async () => {
      assertUnderLimit(
        await this.deps.projectRepository.countByUserId(input.userId),
        CONTENT_LIMITS.PROJECTS_PER_USER,
        'projects',
      );
      return this.deps.projectRepository.create({
        id: this.deps.generateId(),
        userId: input.userId,
        name: requiredText(input.name, 'name'),
        role: optionalText(input.role, 'role'),
        url: optionalWebUrl(input.url, 'url'),
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        description: optionalLongText(input.description, 'description'),
      });
    });
  }
}
