import type { ApiToken, ApiTokenScope } from '#src/domain/apiToken/ApiToken.js';

export interface CreateApiTokenData {
  id: string;
  userId: string;
  name: string;
  tokenHash: string;
  scope: ApiTokenScope;
}

export interface IApiTokenRepository {
  findAllByUserId(userId: string): Promise<ApiToken[]>;
  /** Counted in the database, never from a cache: the content caps rely on it (JEF-704). */
  countByUserId(userId: string): Promise<number>;
  findById(id: string): Promise<ApiToken | null>;
  findByTokenHash(tokenHash: string): Promise<{ token: ApiToken; userEmail: string } | null>;
  create(data: CreateApiTokenData): Promise<ApiToken>;
  updateLastUsed(id: string): Promise<void>;
  delete(id: string): Promise<void>;
  /** Every token the user has made. A password reset uses it (JEF-747). */
  deleteAllForUser(userId: string): Promise<void>;
  findByIdAndUserId(id: string, userId: string): Promise<ApiToken | null>;
}
