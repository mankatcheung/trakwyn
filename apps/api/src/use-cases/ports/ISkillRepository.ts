import type { Skill } from '#src/domain/skill/Skill.js';

export type CreateSkillData = Omit<Skill, 'createdAt'>;
export type UpdateSkillData = Partial<Omit<Skill, 'id' | 'userId' | 'createdAt'>>;

export interface ISkillRepository {
  findAllByUserId(userId: string): Promise<Skill[]>;
  /** Counted in the database, never from a cache: the content caps rely on it (JEF-704). */
  countByUserId(userId: string): Promise<number>;
  findById(id: string): Promise<Skill | null>;
  create(data: CreateSkillData): Promise<Skill>;
  update(id: string, data: UpdateSkillData): Promise<Skill>;
  delete(id: string, userId: string): Promise<void>;
}
