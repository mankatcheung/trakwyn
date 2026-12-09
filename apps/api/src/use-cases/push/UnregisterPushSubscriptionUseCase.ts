import type { IPushSubscriptionRepository } from '#src/use-cases/ports/IPushSubscriptionRepository.js';

interface Deps {
  pushSubscriptionRepository: IPushSubscriptionRepository;
}

export interface UnregisterPushSubscriptionInput {
  userId: string;
  endpoint: string;
}

export class UnregisterPushSubscriptionUseCase {
  constructor(private readonly deps: Deps) {}

  async execute(input: UnregisterPushSubscriptionInput): Promise<void> {
    await this.deps.pushSubscriptionRepository.deleteByUserIdAndEndpoint(
      input.userId,
      input.endpoint,
    );
  }
}
