import type { LlmProviderError } from '#src/use-cases/errors/DomainError.js';

/**
 * A quota stop: retrying the next case cannot succeed until the provider's
 * quota resets or is raised, so the runner stops the target instead of failing
 * every case with a message that reads like a model score of 0%. An ordinary
 * transient rate limit (`rate_limited`) is not a quota stop.
 */
export function isQuotaStop(error: LlmProviderError): boolean {
  return error.kind === 'quota';
}
