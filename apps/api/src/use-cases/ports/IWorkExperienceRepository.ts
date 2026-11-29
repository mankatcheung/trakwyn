import type { WorkExperience } from '#src/domain/workExperience/WorkExperience.js';

export type CreateWorkExperienceData = Omit<WorkExperience, 'createdAt' | 'updatedAt'>;
export type UpdateWorkExperienceData = Partial<
  Omit<WorkExperience, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
>;

export interface IWorkExperienceRepository {
  findAllByUserId(userId: string): Promise<WorkExperience[]>;
  /** Counted in the database, never from a cache: the content caps rely on it (JEF-704). */
  countByUserId(userId: string): Promise<number>;
  findById(id: string): Promise<WorkExperience | null>;
  create(data: CreateWorkExperienceData): Promise<WorkExperience>;
  update(id: string, data: UpdateWorkExperienceData): Promise<WorkExperience>;
  delete(id: string, userId: string): Promise<void>;
}
