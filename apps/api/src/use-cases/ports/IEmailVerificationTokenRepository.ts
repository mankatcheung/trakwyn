import type { EmailVerificationToken } from '#src/domain/emailVerificationToken/EmailVerificationToken.js';

export interface IEmailVerificationTokenRepository {
  create(data: {
    id: string;
    userId: string;
    tokenHash: string;
    newEmail?: string;
    expiresAt: Date;
  }): Promise<EmailVerificationToken>;
  findByTokenHash(tokenHash: string): Promise<EmailVerificationToken | null>;
  /** Spends the token; false when it was already spent (a concurrent use won). */
  markUsed(id: string): Promise<boolean>;
  deleteAllForUser(userId: string): Promise<void>;
}
