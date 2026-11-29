import type { ShareLink } from '#src/domain/shareLink/ShareLink.js';

export interface CreateShareLinkData {
  id: string;
  userId: string;
  name: string;
  tokenHash: string;
}

export interface IShareLinkRepository {
  findAllByUserId(userId: string): Promise<ShareLink[]>;
  /** Counted in the database, never from a cache: the content caps rely on it (JEF-704). */
  countByUserId(userId: string): Promise<number>;
  findByTokenHash(tokenHash: string): Promise<ShareLink | null>;
  findByIdAndUserId(id: string, userId: string): Promise<ShareLink | null>;
  create(data: CreateShareLinkData): Promise<ShareLink>;
  updateLastUsed(id: string): Promise<void>;
  delete(id: string): Promise<void>;
}
