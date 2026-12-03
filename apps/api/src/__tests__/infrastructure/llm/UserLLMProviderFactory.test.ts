import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { UserLLMProviderFactory } from '#src/infrastructure/llm/UserLLMProviderFactory.js';
import { OpenAICompatibleLLMProvider } from '#src/infrastructure/llm/OpenAICompatibleLLMProvider.js';
import { AnthropicLLMProvider } from '#src/infrastructure/llm/AnthropicLLMProvider.js';
import { GoogleAILLMProvider } from '#src/infrastructure/llm/GoogleAILLMProvider.js';
import { LLM_PROVIDER, AI_FEATURE } from '#src/use-cases/constants.js';
import {
  makeLlmApiKey,
  makeLlmApiKeyCipher,
  makeLlmApiKeyRepository,
  makeLlmUsageEventRepository,
} from '#src/__tests__/helpers/mocks/llm.js';
import { makeUser, makeUserRepository } from '#src/__tests__/helpers/mocks/user.js';
import { makeLogger, makeOutboundUrlPolicy } from '#src/__tests__/helpers/mocks/infrastructure.js';
import { makeFakeMetrics } from '#src/__tests__/helpers/fakeMetrics.js';

describe('UserLLMProviderFactory', () => {
  it('returns null when no provider is given and the user has no default configured', async () => {
    const userRepository = makeUserRepository({
      findById: vi.fn().mockResolvedValue(makeUser({ defaultLlmProvider: null })),
    });
    const factory = new UserLLMProviderFactory({
      userRepository,
      llmApiKeyRepository: makeLlmApiKeyRepository(),
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    expect(await factory.forUser('user-1', { feature: AI_FEATURE.CHAT })).toBeNull();
  });

  it('returns null when the user does not exist and no provider is given', async () => {
    const userRepository = makeUserRepository({ findById: vi.fn().mockResolvedValue(null) });
    const factory = new UserLLMProviderFactory({
      userRepository,
      llmApiKeyRepository: makeLlmApiKeyRepository(),
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    expect(await factory.forUser('missing', { feature: AI_FEATURE.CHAT })).toBeNull();
  });

  it('returns null when no LlmApiKey row exists for the resolved provider', async () => {
    const userRepository = makeUserRepository({
      findById: vi.fn().mockResolvedValue(makeUser({ defaultLlmProvider: LLM_PROVIDER.OPENAI })),
    });
    const llmApiKeyRepository = makeLlmApiKeyRepository({
      findByUserIdAndProvider: vi.fn().mockResolvedValue(null),
    });
    const factory = new UserLLMProviderFactory({
      userRepository,
      llmApiKeyRepository,
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    expect(await factory.forUser('user-1', { feature: AI_FEATURE.CHAT })).toBeNull();
  });

  it('returns null when the stored provider is not in the registry', async () => {
    const llmApiKeyRepository = makeLlmApiKeyRepository({
      findByUserIdAndProvider: vi
        .fn()
        .mockResolvedValue(makeLlmApiKey({ provider: 'not-a-real-provider' })),
    });
    const factory = new UserLLMProviderFactory({
      userRepository: makeUserRepository(),
      llmApiKeyRepository,
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    expect(
      await factory.forUser('user-1', {
        feature: AI_FEATURE.CHAT,
        provider: 'not-a-real-provider',
      }),
    ).toBeNull();
  });

  it('resolves the default provider when none is passed explicitly', async () => {
    const userRepository = makeUserRepository({
      findById: vi.fn().mockResolvedValue(makeUser({ defaultLlmProvider: LLM_PROVIDER.ANTHROPIC })),
    });
    const llmApiKeyRepository = makeLlmApiKeyRepository({
      findByUserIdAndProvider: vi
        .fn()
        .mockResolvedValue(makeLlmApiKey({ provider: LLM_PROVIDER.ANTHROPIC })),
    });
    const factory = new UserLLMProviderFactory({
      userRepository,
      llmApiKeyRepository,
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    const provider = await factory.forUser('user-1', {
      feature: AI_FEATURE.CHAT,
      trackUsage: false,
    });

    expect(llmApiKeyRepository.findByUserIdAndProvider).toHaveBeenCalledWith(
      'user-1',
      LLM_PROVIDER.ANTHROPIC,
    );
    expect(provider).toBeInstanceOf(AnthropicLLMProvider);
  });

  it('uses the explicitly passed provider without consulting the user default', async () => {
    const userRepository = makeUserRepository();
    const llmApiKeyRepository = makeLlmApiKeyRepository({
      findByUserIdAndProvider: vi
        .fn()
        .mockResolvedValue(
          makeLlmApiKey({ provider: LLM_PROVIDER.OPENAI, apiKey: 'encrypted:my-key' }),
        ),
    });
    const llmApiKeyCipher = makeLlmApiKeyCipher();
    const factory = new UserLLMProviderFactory({
      userRepository,
      llmApiKeyRepository,
      llmApiKeyCipher,
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    const provider = await factory.forUser('user-1', {
      feature: AI_FEATURE.CHAT,
      provider: LLM_PROVIDER.OPENAI,
      trackUsage: false,
    });

    expect(userRepository.findById).not.toHaveBeenCalled();
    expect(provider).toBeInstanceOf(OpenAICompatibleLLMProvider);
    expect(llmApiKeyCipher.decrypt).toHaveBeenCalledWith('encrypted:my-key', 'user-1:openai');
  });

  it('returns an OpenAICompatibleLLMProvider for openrouter', async () => {
    const llmApiKeyRepository = makeLlmApiKeyRepository({
      findByUserIdAndProvider: vi
        .fn()
        .mockResolvedValue(makeLlmApiKey({ provider: LLM_PROVIDER.OPENROUTER })),
    });
    const factory = new UserLLMProviderFactory({
      userRepository: makeUserRepository(),
      llmApiKeyRepository,
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    expect(
      await factory.forUser('user-1', {
        feature: AI_FEATURE.CHAT,
        provider: LLM_PROVIDER.OPENROUTER,
        trackUsage: false,
      }),
    ).toBeInstanceOf(OpenAICompatibleLLMProvider);
  });

  it('returns a GoogleAILLMProvider for the googleai provider', async () => {
    const llmApiKeyRepository = makeLlmApiKeyRepository({
      findByUserIdAndProvider: vi
        .fn()
        .mockResolvedValue(makeLlmApiKey({ provider: LLM_PROVIDER.GOOGLEAI })),
    });
    const factory = new UserLLMProviderFactory({
      userRepository: makeUserRepository(),
      llmApiKeyRepository,
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    expect(
      await factory.forUser('user-1', {
        feature: AI_FEATURE.CHAT,
        provider: LLM_PROVIDER.GOOGLEAI,
        trackUsage: false,
      }),
    ).toBeInstanceOf(GoogleAILLMProvider);
  });

  it('builds an OpenAICompatibleLLMProvider from the stored baseUrl/model for the custom provider', async () => {
    const llmApiKeyRepository = makeLlmApiKeyRepository({
      findByUserIdAndProvider: vi.fn().mockResolvedValue(
        makeLlmApiKey({
          provider: LLM_PROVIDER.CUSTOM,
          baseUrl: 'https://my-llm.example.com/v1/chat/completions',
          model: 'my-custom-model',
        }),
      ),
    });
    const factory = new UserLLMProviderFactory({
      userRepository: makeUserRepository(),
      llmApiKeyRepository,
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    expect(
      await factory.forUser('user-1', {
        feature: AI_FEATURE.CHAT,
        provider: LLM_PROVIDER.CUSTOM,
        trackUsage: false,
      }),
    ).toBeInstanceOf(OpenAICompatibleLLMProvider);
  });

  it('overrides the stored model when an explicit model is passed', async () => {
    const llmApiKeyRepository = makeLlmApiKeyRepository({
      findByUserIdAndProvider: vi
        .fn()
        .mockResolvedValue(makeLlmApiKey({ provider: LLM_PROVIDER.OPENAI, model: 'gpt-4o' })),
    });
    const factory = new UserLLMProviderFactory({
      userRepository: makeUserRepository(),
      llmApiKeyRepository,
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    const provider = await factory.forUser('user-1', {
      feature: AI_FEATURE.CHAT,
      provider: LLM_PROVIDER.OPENAI,
      model: 'gpt-4o-mini',
      trackUsage: false,
    });

    expect((provider as unknown as { model: string }).model).toBe('gpt-4o-mini');
  });

  describe('usage tracking (JEF-250)', () => {
    it('wraps the resolved provider so it records usage after a call, by default', async () => {
      const llmApiKeyRepository = makeLlmApiKeyRepository({
        findByUserIdAndProvider: vi
          .fn()
          .mockResolvedValue(makeLlmApiKey({ provider: LLM_PROVIDER.OPENAI })),
      });
      const llmUsageEventRepository = makeLlmUsageEventRepository();
      const factory = new UserLLMProviderFactory({
        userRepository: makeUserRepository(),
        llmApiKeyRepository,
        llmApiKeyCipher: makeLlmApiKeyCipher(),
        outboundUrlPolicy: makeOutboundUrlPolicy(),
        llmUsageEventRepository,
        generateId: () => 'evt-id',
        logger: makeLogger(),
      });

      const provider = await factory.forUser('user-1', {
        feature: AI_FEATURE.CHAT,
        provider: LLM_PROVIDER.OPENAI,
      });
      expect(provider).not.toBeInstanceOf(OpenAICompatibleLLMProvider);
    });

    it('records the version of the prompt the request names on the usage event (JEF-505)', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              choices: [{ message: { role: 'assistant', content: 'hi' }, finish_reason: 'stop' }],
              usage: { prompt_tokens: 3, completion_tokens: 2 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        ),
      );
      try {
        const llmUsageEventRepository = makeLlmUsageEventRepository();
        const factory = new UserLLMProviderFactory({
          userRepository: makeUserRepository(),
          llmApiKeyRepository: makeLlmApiKeyRepository({
            findByUserIdAndProvider: vi
              .fn()
              .mockResolvedValue(makeLlmApiKey({ provider: LLM_PROVIDER.OPENAI })),
          }),
          llmApiKeyCipher: makeLlmApiKeyCipher(),
          outboundUrlPolicy: makeOutboundUrlPolicy(),
          llmUsageEventRepository,
          generateId: () => 'evt-id',
          logger: makeLogger(),
        });

        const provider = await factory.forUser('user-1', {
          feature: AI_FEATURE.COVER_LETTER,
          promptVersion: 4,
          provider: LLM_PROVIDER.OPENAI,
        });
        await provider!.complete([{ role: 'user', content: 'hi' }]);

        expect(llmUsageEventRepository.record).toHaveBeenCalledWith(
          expect.objectContaining({ feature: 'coverLetter', promptVersion: 4 }),
        );
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('returns the raw provider, unwrapped, when trackUsage is false', async () => {
      const llmApiKeyRepository = makeLlmApiKeyRepository({
        findByUserIdAndProvider: vi
          .fn()
          .mockResolvedValue(makeLlmApiKey({ provider: LLM_PROVIDER.OPENAI })),
      });
      const factory = new UserLLMProviderFactory({
        userRepository: makeUserRepository(),
        llmApiKeyRepository,
        llmApiKeyCipher: makeLlmApiKeyCipher(),
        outboundUrlPolicy: makeOutboundUrlPolicy(),
        llmUsageEventRepository: makeLlmUsageEventRepository(),
        logger: makeLogger(),
        generateId: () => 'evt-id',
      });

      const provider = await factory.forUser('user-1', {
        feature: AI_FEATURE.CHAT,
        provider: LLM_PROVIDER.OPENAI,
        trackUsage: false,
      });
      expect(provider).toBeInstanceOf(OpenAICompatibleLLMProvider);
    });
  });

  describe('call tracing (JEF-113)', () => {
    function makeFactory(traceLlmCalls?: boolean) {
      const metrics = makeFakeMetrics();
      const factory = new UserLLMProviderFactory({
        userRepository: makeUserRepository(),
        llmApiKeyRepository: makeLlmApiKeyRepository({
          findByUserIdAndProvider: vi
            .fn()
            .mockResolvedValue(makeLlmApiKey({ provider: LLM_PROVIDER.OPENAI })),
        }),
        llmApiKeyCipher: makeLlmApiKeyCipher(),
        outboundUrlPolicy: makeOutboundUrlPolicy(),
        llmUsageEventRepository: makeLlmUsageEventRepository(),
        generateId: () => 'evt-id',
        logger: makeLogger(),
        traceLlmCalls,
        metrics,
      });
      return { factory, metrics };
    }

    beforeEach(() => {
      vi.spyOn(OpenAICompatibleLLMProvider.prototype, 'complete').mockResolvedValue({
        content: 'ok',
        usage: { promptTokens: 3, completionTokens: 1 },
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('measures every tracked call when tracing is on', async () => {
      const { factory, metrics } = makeFactory(true);

      const provider = await factory.forUser('user-1', {
        feature: AI_FEATURE.CHAT,
        provider: LLM_PROVIDER.OPENAI,
      });
      await provider!.complete([{ role: 'user', content: 'hi' }]);

      expect(metrics.llmCalls).toEqual([
        expect.objectContaining({ provider: LLM_PROVIDER.OPENAI, outcome: 'success' }),
      ]);
    });

    it('measures nothing when tracing is off, as in dev and test', async () => {
      const { factory, metrics } = makeFactory();

      const provider = await factory.forUser('user-1', {
        feature: AI_FEATURE.CHAT,
        provider: LLM_PROVIDER.OPENAI,
      });
      await provider!.complete([{ role: 'user', content: 'hi' }]);

      expect(metrics.llmCalls).toEqual([]);
    });

    it('leaves a key test untraced even when tracing is on', async () => {
      const { factory, metrics } = makeFactory(true);

      const provider = await factory.forUser('user-1', {
        feature: AI_FEATURE.CHAT,
        provider: LLM_PROVIDER.OPENAI,
        trackUsage: false,
      });
      await provider!.complete([{ role: 'user', content: 'hi' }]);

      expect(provider).toBeInstanceOf(OpenAICompatibleLLMProvider);
      expect(metrics.llmCalls).toEqual([]);
    });
  });

  describe('hints (F9)', () => {
    it('skips the user and key lookups when both are hinted', async () => {
      const userRepository = makeUserRepository();
      const llmApiKeyRepository = makeLlmApiKeyRepository();
      const factory = new UserLLMProviderFactory({
        userRepository,
        llmApiKeyRepository,
        llmApiKeyCipher: makeLlmApiKeyCipher(),
        outboundUrlPolicy: makeOutboundUrlPolicy(),
        llmUsageEventRepository: makeLlmUsageEventRepository(),
        logger: makeLogger(),
        generateId: () => 'evt-id',
      });
      const hintedKey = makeLlmApiKey({ provider: LLM_PROVIDER.OPENAI, apiKey: 'encrypted:k' });

      const resolution = await factory.resolveForUser(
        'user-1',
        { feature: AI_FEATURE.CHAT, model: null },
        {
          user: makeUser({ defaultLlmProvider: LLM_PROVIDER.OPENAI }),
          key: hintedKey,
        },
      );

      expect(resolution?.providerId).toBe(LLM_PROVIDER.OPENAI);
      expect(userRepository.findById).not.toHaveBeenCalled();
      expect(llmApiKeyRepository.findByUserIdAndProvider).not.toHaveBeenCalled();
    });

    it('ignores a hinted key for a different provider and looks the right one up', async () => {
      const llmApiKeyRepository = makeLlmApiKeyRepository({
        findByUserIdAndProvider: vi
          .fn()
          .mockResolvedValue(makeLlmApiKey({ provider: LLM_PROVIDER.ANTHROPIC })),
      });
      const factory = new UserLLMProviderFactory({
        userRepository: makeUserRepository(),
        llmApiKeyRepository,
        llmApiKeyCipher: makeLlmApiKeyCipher(),
        outboundUrlPolicy: makeOutboundUrlPolicy(),
        llmUsageEventRepository: makeLlmUsageEventRepository(),
        logger: makeLogger(),
        generateId: () => 'evt-id',
      });

      const resolution = await factory.resolveForUser(
        'user-1',
        { feature: AI_FEATURE.CHAT, provider: LLM_PROVIDER.ANTHROPIC, model: null },
        {
          key: makeLlmApiKey({ provider: LLM_PROVIDER.OPENAI }),
        },
      );

      expect(resolution?.providerId).toBe(LLM_PROVIDER.ANTHROPIC);
      expect(llmApiKeyRepository.findByUserIdAndProvider).toHaveBeenCalledWith(
        'user-1',
        LLM_PROVIDER.ANTHROPIC,
      );
    });
  });
});

describe('UserLLMProviderFactory with LLM_FAKE_USER_KEYS (JEF-714)', () => {
  afterEach(() => vi.unstubAllEnvs());

  const makeFactory = () =>
    new UserLLMProviderFactory({
      userRepository: makeUserRepository(),
      llmApiKeyRepository: makeLlmApiKeyRepository(),
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

  it('gives a built-in provider the fake endpoint, and Anthropic too', () => {
    vi.stubEnv('LLM_PROVIDER_MODE', 'fake');
    vi.stubEnv('LLM_FAKE_USER_KEYS', 'true');

    const provider = makeFactory().fromCredentials({
      provider: LLM_PROVIDER.ANTHROPIC,
      apiKey: 'sk-demo',
    });

    expect(provider).toBeInstanceOf(OpenAICompatibleLLMProvider);
  });

  it('answers a saved built-in key from the fake route, the path an AI action takes', async () => {
    vi.stubEnv('LLM_PROVIDER_MODE', 'fake');
    vi.stubEnv('LLM_FAKE_USER_KEYS', 'true');
    vi.stubEnv('PORT', '3999');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), {
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const factory = new UserLLMProviderFactory({
      userRepository: makeUserRepository({
        findById: vi
          .fn()
          .mockResolvedValue(makeUser({ defaultLlmProvider: LLM_PROVIDER.OPENROUTER })),
      }),
      llmApiKeyRepository: makeLlmApiKeyRepository({
        findByUserIdAndProvider: vi
          .fn()
          .mockResolvedValue(makeLlmApiKey({ provider: LLM_PROVIDER.OPENROUTER })),
      }),
      llmApiKeyCipher: makeLlmApiKeyCipher(),
      outboundUrlPolicy: makeOutboundUrlPolicy(),
      llmUsageEventRepository: makeLlmUsageEventRepository(),
      logger: makeLogger(),
      generateId: () => 'evt-id',
    });

    const resolution = await factory.resolveForUser('user-1', { feature: AI_FEATURE.RESUME_MATCH });
    await resolution!.provider.complete([{ role: 'user', content: 'ping' }]);

    expect(fetchMock.mock.calls[0]![0]).toBe(
      'http://127.0.0.1:3999/llm-test/fake/chat/completions',
    );
    vi.unstubAllGlobals();
  });

  it('leaves the real provider in place without the flag', () => {
    vi.stubEnv('LLM_PROVIDER_MODE', 'fake');

    const provider = makeFactory().fromCredentials({
      provider: LLM_PROVIDER.ANTHROPIC,
      apiKey: 'sk-demo',
    });

    expect(provider).toBeInstanceOf(AnthropicLLMProvider);
  });
});
