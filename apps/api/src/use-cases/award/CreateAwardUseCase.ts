import type { IAwardRepository } from '#src/use-cases/ports/IAwardRepository.js';
import { assertUnderLimit } from '#src/use-cases/shared/assertUnderLimit.js';
import { withUserLock, type OwnerLockDeps } from '#src/use-cases/shared/withOwnerLock.js';
import {
  optionalLongText,
  optionalText,
  requiredText,
} from '#src/use-cases/shared/profileEntryFields.js';
import { CONTENT_LIMITS } from '#src/use-cases/constants.js';
import type {
  ICreateAwardUseCase,
  CreateAwardInput,
  CreateAwardOutput,
} from '#src/use-cases/award/ICreateAwardUseCase.js';

interface Deps extends OwnerLockDeps {
  awardRepository: IAwardRepository;
  generateId: () => string;
}

export class CreateAwardUseCase implements ICreateAwardUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: CreateAwardInput): Promise<CreateAwardOutput> {
    // Locked, counted and inserted in one transaction, so parallel creates cannot pass the cap (JEF-704).
    return withUserLock(this.deps, input.userId, async () => {
      assertUnderLimit(
        await this.deps.awardRepository.countByUserId(input.userId),
        CONTENT_LIMITS.AWARDS_PER_USER,
        'awards',
      );
      return this.deps.awardRepository.create({
        id: this.deps.generateId(),
        userId: input.userId,
        title: requiredText(input.title, 'title'),
        issuer: optionalText(input.issuer, 'issuer'),
        date: input.date ?? null,
        description: optionalLongText(input.description, 'description'),
      });
    });
  }
}
