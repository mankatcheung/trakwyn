import type { ISkillRepository } from '#src/use-cases/ports/ISkillRepository.js';
import { assertUnderLimit } from '#src/use-cases/shared/assertUnderLimit.js';
import { withUserLock, type OwnerLockDeps } from '#src/use-cases/shared/withOwnerLock.js';
import { CONTENT_LIMITS } from '#src/use-cases/constants.js';
import type {
  ICreateSkillUseCase,
  CreateSkillInput,
  CreateSkillOutput,
} from '#src/use-cases/skill/ICreateSkillUseCase.js';

interface Deps extends OwnerLockDeps {
  skillRepository: ISkillRepository;
  generateId: () => string;
}

export class CreateSkillUseCase implements ICreateSkillUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: CreateSkillInput): Promise<CreateSkillOutput> {
    // Locked, counted and inserted in one transaction, so parallel creates cannot pass the cap (JEF-704).
    return withUserLock(this.deps, input.userId, async () => {
      assertUnderLimit(
        await this.deps.skillRepository.countByUserId(input.userId),
        CONTENT_LIMITS.SKILLS_PER_USER,
        'skills',
      );
      return this.deps.skillRepository.create({
        id: this.deps.generateId(),
        userId: input.userId,
        name: input.name,
        category: input.category ?? null,
        proficiency: input.proficiency ?? null,
      });
    });
  }
}
