import { describe, it, expect, beforeAll } from 'vitest';
import { ENV } from '#src/infrastructure/config/constants.js';

describe('buildContainer', () => {
  beforeAll(() => {
    // client.ts constructs the real libSQL client at module-evaluation
    // time, so these must be set before container.js is imported below.
    process.env[ENV.DATABASE_URL] ??= 'pglite:memory';
    process.env[ENV.JWT_SECRET] ??= 'test-secret';
    process.env[ENV.JWT_REFRESH_SECRET] ??= 'test-refresh-secret';
  });

  it('builds a container whose tokenService resolves to a JwtTokenService', async () => {
    const { buildContainer } = await import('#src/http/container.js');
    const { JwtTokenService } = await import('#src/infrastructure/auth/JwtTokenService.js');

    const container = buildContainer();

    expect(container.resolve('tokenService')).toBeInstanceOf(JwtTokenService);
  }, 15_000);

  it('builds a cache that is bypassed inside a transaction (JEF-706)', async () => {
    const { buildContainer } = await import('#src/http/container.js');
    const { txStorage } = await import('#src/infrastructure/db/transactionContext.js');
    const cache = buildContainer().resolve('cache');
    let fetches = 0;
    const read = () => cache.getOrSet('jef-706', async () => ++fetches);

    await txStorage.run({} as never, async () => {
      await read();
      await read();
    });

    expect(fetches).toBe(2);
  });

  /** The `inner` chain of a decorated cache, outermost first. */
  function cacheLayers(cache: unknown): string[] {
    const layers: string[] = [];
    let layer = cache as { inner?: unknown } | undefined;
    while (layer) {
      layers.push(layer.constructor.name);
      layer = layer.inner as { inner?: unknown } | undefined;
    }
    return layers;
  }

  it('coalesces concurrent misses in front of Redis (JEF-710)', async () => {
    const { buildCache } = await import('#src/http/di/infrastructure.js');

    expect(cacheLayers(buildCache({} as never))).toEqual([
      'TransactionAwareCache',
      'InstrumentedCache',
      'CoalescingCache',
      'RedisCache',
    ]);
  });

  it('leaves MemoryCache unwrapped, since it coalesces itself (JEF-710)', async () => {
    const { buildCache } = await import('#src/http/di/infrastructure.js');

    expect(cacheLayers(buildCache(null))).toEqual([
      'TransactionAwareCache',
      'InstrumentedCache',
      'MemoryCache',
    ]);
  });

  it('resolves the offer use cases and resolver through proxy injection', async () => {
    const { buildContainer } = await import('#src/http/container.js');

    const container = buildContainer();

    expect(container.resolve('createOfferUseCase')).toBeDefined();
    expect(container.resolve('updateOfferUseCase')).toBeDefined();
    expect(container.resolve('deleteOfferUseCase')).toBeDefined();
    expect(container.resolve('getOffersUseCase')).toBeDefined();
    expect(container.resolve('compareOffersUseCase')).toBeDefined();
    expect(container.resolve('offerResolver')).toBeDefined();
  });
  it('resolves the generators with their new application-context deps (JEF-205)', async () => {
    const { buildContainer } = await import('#src/http/container.js');

    const container = buildContainer();

    // Awilix supplies noteRepository and companyBriefingRepository by name.
    // A missing registration would only surface the first time someone
    // generated a cover letter in production.
    expect(container.resolve('generateCoverLetterUseCase')).toBeDefined();
    expect(container.resolve('generateResumeUseCase')).toBeDefined();
    expect(container.resolve('generateCoverLetterDraftUseCase')).toBeDefined();
    expect(container.resolve('generateResumeDraftUseCase')).toBeDefined();
  });
  it('resolves the outbound URL policy and the factories that take it (S1)', async () => {
    const { buildContainer } = await import('#src/http/container.js');
    const { OutboundUrlPolicy } = await import('#src/infrastructure/net/OutboundUrlPolicy.js');
    const { makeLogger } = await import('#src/__tests__/helpers/mocks/infrastructure.js');
    const { asValue } = await import('awilix');

    const container = buildContainer();
    // `logger` is supplied by buildApp, not by buildContainer — the policy
    // reports its refusals through it (JEF-350), as rotateRefreshTokenUseCase
    // already did.
    container.register({ logger: asValue(makeLogger()) });

    // Registered with asFunction: asClass would proxy-inject the cradle as
    // the options object and fail resolving `strict` as a dependency — which
    // is exactly what the chat-stream integration test caught.
    expect(container.resolve('outboundUrlPolicy')).toBeInstanceOf(OutboundUrlPolicy);
    expect(container.resolve('userLlmProviderFactory')).toBeDefined();
    expect(container.resolve('jobPostingSourceResolver')).toBeDefined();
    expect(container.resolve('saveLlmApiKeyUseCase')).toBeDefined();
    expect(container.resolve('testLlmApiKeyUseCase')).toBeDefined();
  });

  it('hands ExtractDocumentTextUseCase its named dependencies, not the cradle (JEF-492)', async () => {
    const { buildContainer } = await import('#src/http/container.js');
    const { NotFoundError } = await import('#src/use-cases/errors/DomainError.js');
    const { makeDocumentRepository } = await import('#src/__tests__/helpers/mocks/documents.js');
    const { asValue } = await import('awilix');
    const { vi } = await import('vitest');

    const container = buildContainer();
    // The class used to take four positional arguments, so PROXY injection
    // gave it the cradle as `documentRepository` and the first call threw
    // `AwilixResolutionError: Could not resolve 'findById'`. A stub repository
    // keeps this off the database while still going through real resolution.
    const findById = vi.fn().mockResolvedValue(null);
    container.register({
      documentRepository: asValue(makeDocumentRepository({ findById })),
    });

    const useCase = container.resolve('extractDocumentTextUseCase');

    await expect(useCase.execute({ userId: 'u1', documentId: 'missing' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(findById).toHaveBeenCalledWith('missing');
  });

  it('resolves the OIDC token verifier the admin cron routes use (JEF-336)', async () => {
    const { buildContainer } = await import('#src/http/container.js');
    const { GoogleOidcTokenVerifier } =
      await import('#src/infrastructure/auth/GoogleOidcTokenVerifier.js');
    const { makeLogger } = await import('#src/__tests__/helpers/mocks/infrastructure.js');
    const { asValue } = await import('awilix');

    const container = buildContainer();
    // Supplied by buildApp; the verifier reports JWKS outages through it (JEF-356).
    container.register({ logger: asValue(makeLogger()) });

    expect(container.resolve('oidcTokenVerifier')).toBeInstanceOf(GoogleOidcTokenVerifier);
  });
});
