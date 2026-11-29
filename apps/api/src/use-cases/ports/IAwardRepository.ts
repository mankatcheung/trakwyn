import type { Award } from '#src/domain/award/Award.js';

export type CreateAwardData = Omit<Award, 'createdAt'>;
export type UpdateAwardData = Partial<Omit<Award, 'id' | 'userId' | 'createdAt'>>;

export interface IAwardRepository {
  findAllByUserId(userId: string): Promise<Award[]>;
  /** Counted in the database, never from a cache: the content caps rely on it (JEF-704). */
  countByUserId(userId: string): Promise<number>;
  findById(id: string): Promise<Award | null>;
  create(data: CreateAwardData): Promise<Award>;
  update(id: string, data: UpdateAwardData): Promise<Award>;
  delete(id: string, userId: string): Promise<void>;
}
