import type { WorkExperience } from '#src/domain/workExperience/WorkExperience.js';
import type {
  IWorkExperienceRepository,
  CreateWorkExperienceData,
  UpdateWorkExperienceData,
} from '#src/use-cases/ports/IWorkExperienceRepository.js';
import type { ICache } from '#src/infrastructure/cache/ICache.js';
import { CACHE_KEYS } from '#src/infrastructure/config/constants.js';
import { runAfterCommit } from '#src/infrastructure/db/transactionContext.js';

interface Deps {
  drizzleWorkExperienceRepository: IWorkExperienceRepository;
  cache: ICache;
}

export class CachedWorkExperienceRepository implements IWorkExperienceRepository {
  private readonly inner: IWorkExperienceRepository;
  private readonly cache: ICache;

  constructor({ drizzleWorkExperienceRepository, cache }: Deps) {
    this.inner = drizzleWorkExperienceRepository;
    this.cache = cache;
  }

  async findAllByUserId(userId: string): Promise<WorkExperience[]> {
    const key = CACHE_KEYS.workExperienceList(userId);
    return this.cache.getOrSet(key, () => this.inner.findAllByUserId(userId));
  }

  /**
   * Not cached, on purpose (JEF-704): the content cap counts inside the
   * transaction that holds the owner's row lock, and a cached list could be
   * stale by then (re-cached between another create's eviction and its commit).
   */
  async countByUserId(userId: string): Promise<number> {
    return this.inner.countByUserId(userId);
  }

  async findById(id: string): Promise<WorkExperience | null> {
    const key = CACHE_KEYS.workExperienceById(id);
    return this.cache.getOrSet(key, () => this.inner.findById(id));
  }

  async create(data: CreateWorkExperienceData): Promise<WorkExperience> {
    const result = await this.inner.create(data);
    await runAfterCommit(async () => {
      await this.cache.delete(CACHE_KEYS.workExperienceList(result.userId));
    });
    return result;
  }

  async update(id: string, data: UpdateWorkExperienceData): Promise<WorkExperience> {
    const result = await this.inner.update(id, data);
    await runAfterCommit(async () => {
      await this.cache.delete(CACHE_KEYS.workExperienceById(id));
      await this.cache.delete(CACHE_KEYS.workExperienceList(result.userId));
    });
    return result;
  }

  async delete(id: string, userId: string): Promise<void> {
    await this.inner.delete(id, userId);
    await runAfterCommit(async () => {
      await this.cache.delete(CACHE_KEYS.workExperienceById(id));
      await this.cache.delete(CACHE_KEYS.workExperienceList(userId));
    });
  }
}
