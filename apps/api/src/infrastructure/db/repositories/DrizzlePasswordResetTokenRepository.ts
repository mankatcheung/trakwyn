import { and, eq, isNull } from 'drizzle-orm';
import type { DrizzleDb, DrizzleClient } from '../client.js';
import { passwordResetToken } from '../schema.js';
import type { PasswordResetToken } from '#src/domain/passwordResetToken/PasswordResetToken.js';
import type { IPasswordResetTokenRepository } from '#src/use-cases/ports/IPasswordResetTokenRepository.js';
import { getClient } from '../transactionContext.js';

export class DrizzlePasswordResetTokenRepository implements IPasswordResetTokenRepository {
  private readonly database: DrizzleDb;

  constructor({ db }: { db: DrizzleDb }) {
    this.database = db;
  }

  private get db(): DrizzleClient {
    return getClient(this.database);
  }

  async create(data: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<PasswordResetToken> {
    const [row] = await this.db.insert(passwordResetToken).values(data).returning();
    return this.toEntity(row);
  }

  async findByTokenHash(tokenHash: string): Promise<PasswordResetToken | null> {
    const [row] = await this.db
      .select()
      .from(passwordResetToken)
      .where(eq(passwordResetToken.tokenHash, tokenHash))
      .limit(1);
    return row ? this.toEntity(row) : null;
  }

  // Conditional so two simultaneous submissions of one link cannot both spend it:
  // only the first update finds usedAt still null (JEF-698).
  async markUsed(id: string): Promise<boolean> {
    const rows = await this.db
      .update(passwordResetToken)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResetToken.id, id), isNull(passwordResetToken.usedAt)))
      .returning({ id: passwordResetToken.id });
    return rows.length > 0;
  }

  async deleteAllForUser(userId: string): Promise<void> {
    await this.db.delete(passwordResetToken).where(eq(passwordResetToken.userId, userId));
  }

  private toEntity(row: typeof passwordResetToken.$inferSelect): PasswordResetToken {
    return {
      id: row.id,
      userId: row.userId,
      tokenHash: row.tokenHash,
      expiresAt: row.expiresAt,
      usedAt: row.usedAt,
      createdAt: row.createdAt,
    };
  }
}
