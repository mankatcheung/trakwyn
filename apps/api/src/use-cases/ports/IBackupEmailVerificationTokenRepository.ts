import type { BackupEmailVerificationToken } from '#src/domain/backupEmailVerificationToken/BackupEmailVerificationToken.js';

export interface IBackupEmailVerificationTokenRepository {
  create(data: {
    id: string;
    userId: string;
    tokenHash: string;
    newBackupEmail: string;
    expiresAt: Date;
  }): Promise<BackupEmailVerificationToken>;
  findByTokenHash(tokenHash: string): Promise<BackupEmailVerificationToken | null>;
  /** Spends the token; false when it was already spent (a concurrent use won). */
  markUsed(id: string): Promise<boolean>;
  deleteAllForUser(userId: string): Promise<void>;
}
