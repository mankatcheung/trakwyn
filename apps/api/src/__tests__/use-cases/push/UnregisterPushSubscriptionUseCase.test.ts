import { describe, it, expect } from 'vitest';
import { UnregisterPushSubscriptionUseCase } from '#src/use-cases/push/UnregisterPushSubscriptionUseCase.js';
import { makePushSubscriptionRepository } from '#src/__tests__/helpers/mocks/push.js';

describe('UnregisterPushSubscriptionUseCase', () => {
  it("deletes by the caller's id and the endpoint, never by endpoint alone (JEF-749)", async () => {
    const pushSubscriptionRepository = makePushSubscriptionRepository();

    await new UnregisterPushSubscriptionUseCase({ pushSubscriptionRepository }).execute({
      userId: 'user-1',
      endpoint: 'https://push.example.com/abc',
    });

    expect(pushSubscriptionRepository.deleteByUserIdAndEndpoint).toHaveBeenCalledWith(
      'user-1',
      'https://push.example.com/abc',
    );
    expect(pushSubscriptionRepository.deleteByEndpoint).not.toHaveBeenCalled();
  });
});
