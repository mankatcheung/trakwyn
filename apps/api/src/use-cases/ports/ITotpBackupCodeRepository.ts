import type { TotpBackupCode } from '#src/domain/totpBackupCode/TotpBackupCode.js';

export interface ITotpBackupCodeRepository {
  create(data: { id: string; userId: string; codeHash: string }): Promise<TotpBackupCode>;
  /**
   * Inserts every row in one statement, so inside a transaction a failure leaves
   * none of them behind (JEF-697). A no-op for an empty list.
   */
  createMany(rows: ReadonlyArray<{ id: string; userId: string; codeHash: string }>): Promise<void>;
  findByCodeHash(codeHash: string): Promise<TotpBackupCode | null>;
  /** False when the code was already used, so one code cannot be spent twice. */
  markUsed(id: string): Promise<boolean>;
  deleteAllForUser(userId: string): Promise<void>;
}
