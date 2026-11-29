import type { IUpdateApplicationUseCase } from '#src/use-cases/jobs/IUpdateApplicationUseCase.js';
import type { ITransactionManager } from '#src/use-cases/ports/ITransactionManager.js';
import { runInTransaction } from '#src/use-cases/runInTransaction.js';
import { assertValidBulkIds } from '#src/use-cases/jobs/bulkValidation.js';
import type {
  IBulkUpdateApplicationsUseCase,
  BulkUpdateApplicationsInput,
  BulkUpdateApplicationsOutput,
} from '#src/use-cases/jobs/IBulkUpdateApplicationsUseCase.js';

interface Deps {
  updateApplicationUseCase: IUpdateApplicationUseCase;
  transactionManager?: ITransactionManager;
}

export class BulkUpdateApplicationsUseCase implements IBulkUpdateApplicationsUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: BulkUpdateApplicationsInput): Promise<BulkUpdateApplicationsOutput> {
    assertValidBulkIds(input.applicationIds);

    // One item at a time (JEF-696): with Promise.all a failed item rolled the
    // transaction back while the others were still running, and their later
    // writes then committed on their own.
    return runInTransaction(this.deps.transactionManager, async () => {
      const updated: BulkUpdateApplicationsOutput = [];
      for (const applicationId of input.applicationIds) {
        updated.push(
          await this.deps.updateApplicationUseCase.execute({
            userId: input.userId,
            applicationId,
            status: input.status,
            starred: input.starred,
          }),
        );
      }
      return updated;
    });
  }
}
