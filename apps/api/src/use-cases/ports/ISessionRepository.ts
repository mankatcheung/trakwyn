import type { Session } from '#src/domain/session/Session.js';

export interface CreateSessionData {
  id: string;
  userId: string;
  userAgent: string | null;
  ipAddress: string | null;
  deviceLabel: string | null;
  location: string | null;
  expiresAt: Date;
  currentRefreshTokenId: string;
}

export interface RotateRefreshTokenData {
  /**
   * The current token id the caller read. The rotation only applies while the
   * row still holds it (null for a legacy session), so two refreshes racing on
   * one token cannot both rotate (JEF-700).
   */
  expectedCurrentRefreshTokenId: string | null;
  currentRefreshTokenId: string;
  previousRefreshTokenId: string;
  previousRotatedAt: Date;
  expiresAt: Date;
}

export interface ISessionRepository {
  create(data: CreateSessionData): Promise<Session>;
  findById(id: string): Promise<Session | null>;
  findByIdAndUserId(id: string, userId: string): Promise<Session | null>;
  findActiveByUserId(userId: string): Promise<Session[]>;
  touch(id: string, expiresAt: Date): Promise<void>;
  /** Returns false, changing nothing, when the current token id is no longer the expected one. */
  rotateRefreshToken(id: string, data: RotateRefreshTokenData): Promise<boolean>;
  revoke(id: string): Promise<void>;
  revokeAllForUserExcept(userId: string, exceptId: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
  /** Returns all distinct userAgent fingerprints previously used by this user. */
  findDistinctUserAgentsByUserId(userId: string): Promise<string[]>;
}
