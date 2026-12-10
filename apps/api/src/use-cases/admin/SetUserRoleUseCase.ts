import { normalizeEmail } from '#src/domain/user/normalizeEmail.js';
import type { UserRole } from '#src/domain/user/UserRole.js';
import { NotFoundError } from '#src/use-cases/errors/DomainError.js';
import type { IUserRepository } from '#src/use-cases/ports/IUserRepository.js';

interface Deps {
  userRepository: IUserRepository;
}

export interface SetUserRoleInput {
  email: string;
  role: UserRole;
}

export interface SetUserRoleOutput {
  userId: string;
  email: string;
  role: UserRole;
}

/**
 * Operator use case for promoting or demoting an account's admin role (JEF-196).
 */
export class SetUserRoleUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: SetUserRoleInput): Promise<SetUserRoleOutput> {
    const user = await this.deps.userRepository.findByEmail(normalizeEmail(input.email));
    if (!user) throw new NotFoundError('User');

    await this.deps.userRepository.update(user.id, { role: input.role });

    return { userId: user.id, email: user.email, role: input.role };
  }
}
