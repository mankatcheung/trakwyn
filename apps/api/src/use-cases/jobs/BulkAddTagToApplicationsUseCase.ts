import { ForbiddenError, NotFoundError } from '#src/use-cases/errors/DomainError.js';
import type { IApplicationRepository } from '#src/use-cases/ports/IApplicationRepository.js';
import type { IUpdateApplicationUseCase } from '#src/use-cases/jobs/IUpdateApplicationUseCase.js';
import type { ITransactionManager } from '#src/use-cases/ports/ITransactionManager.js';
import { runInTransaction } from '#src/use-cases/runInTransaction.js';
import { assertValidBulkIds } from '#src/use-cases/jobs/bulkValidation.js';
import type {
  IBulkAddTagToApplicationsUseCase,
  BulkAddTagToApplicationsInput,
  BulkAddTagToApplicationsOutput,
} from '#src/use-cases/jobs/IBulkAddTagToApplicationsUseCase.js';

interface Deps {
  applicationRepository: IApplicationRepository;
  updateApplicationUseCase: IUpdateApplicationUseCase;
  generateId: () => string;
  transactionManager?: ITransactionManager;
}

export class BulkAddTagToApplicationsUseCase implements IBulkAddTagToApplicationsUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: BulkAddTagToApplicationsInput): Promise<BulkAddTagToApplicationsOutput> {
    assertValidBulkIds(input.applicationIds);

    // One item at a time (JEF-696): with Promise.all a failed item rolled the
    // transaction back while the others were still running, and their later
    // writes then committed on their own.
    return runInTransaction(this.deps.transactionManager, async () => {
      const updated: BulkAddTagToApplicationsOutput = [];
      for (const applicationId of input.applicationIds) {
        updated.push(await this.addTag(input, applicationId));
      }
      return updated;
    });
  }

  private async addTag(input: BulkAddTagToApplicationsInput, applicationId: string) {
    const app = await this.deps.applicationRepository.findById(applicationId);
    if (!app) {
      throw new NotFoundError('Application not found');
    }
    if (app.userId !== input.userId) {
      throw new ForbiddenError('Forbidden');
    }

    const tags = app.tags.includes(input.tag) ? app.tags : [...app.tags, input.tag];
    return this.deps.updateApplicationUseCase.execute({
      userId: input.userId,
      applicationId,
      tags,
    });
  }
}
