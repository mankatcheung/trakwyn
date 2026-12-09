import { UnauthorizedError } from '#src/use-cases/errors/DomainError.js';
import { createHash } from 'crypto';
import type { IUserRepository } from '#src/use-cases/ports/IUserRepository.js';
import type { IEmailVerificationTokenRepository } from '#src/use-cases/ports/IEmailVerificationTokenRepository.js';
import type {
  IVerifyEmailUseCase,
  VerifyEmailInput,
} from '#src/use-cases/auth/IVerifyEmailUseCase.js';
import type { ITransactionManager } from '#src/use-cases/ports/ITransactionManager.js';
import { runInTransaction } from '#src/use-cases/runInTransaction.js';

interface Deps {
  userRepository: IUserRepository;
  emailVerificationTokenRepository: IEmailVerificationTokenRepository;
  transactionManager?: ITransactionManager;
}

export class VerifyEmailUseCase implements IVerifyEmailUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: VerifyEmailInput): Promise<void> {
    const tokenHash = createHash('sha256').update(input.token).digest('hex');
    const verificationToken =
      await this.deps.emailVerificationTokenRepository.findByTokenHash(tokenHash);

    if (
      !verificationToken ||
      verificationToken.usedAt ||
      verificationToken.expiresAt < new Date() ||
      // An email-change link proves its *new* address, which is not the one the
      // account holds. Accepting it here verifies an address nobody has proved
      // they own (JEF-747). `confirmEmailChange` is its only consumer.
      verificationToken.newEmail
    ) {
      throw new UnauthorizedError('Invalid or expired verification link');
    }

    await runInTransaction(this.deps.transactionManager, async () => {
      // Spend the link first; a concurrent use that already spent it wins (JEF-698).
      const spent = await this.deps.emailVerificationTokenRepository.markUsed(verificationToken.id);
      if (!spent) {
        throw new UnauthorizedError('Invalid or expired verification link');
      }
      await this.deps.userRepository.update(verificationToken.userId, {
        emailVerifiedAt: new Date(),
      });
    });
  }
}
