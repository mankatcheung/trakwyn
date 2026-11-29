import type { PasswordResetToken } from '#src/domain/passwordResetToken/PasswordResetToken.js';

export interface IPasswordResetTokenRepository {
  create(data: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<PasswordResetToken>;
  findByTokenHash(tokenHash: string): Promise<PasswordResetToken | null>;
  /** Spends the token; false when it was already spent (a concurrent use won). */
  markUsed(id: string): Promise<boolean>;
  deleteAllForUser(userId: string): Promise<void>;
}
