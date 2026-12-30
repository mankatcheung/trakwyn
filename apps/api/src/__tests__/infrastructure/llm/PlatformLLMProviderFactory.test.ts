import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { PlatformLLMProviderFactory } from '#src/infrastructure/llm/PlatformLLMProviderFactory.js';
import { OpenAICompatibleLLMProvider } from '#src/infrastructure/llm/OpenAICompatibleLLMProvider.js';
import { estimateCostMicros } from '#src/infrastructure/llm/estimateCostMicros.js';

const GEMMA = 'google/gemma-4-31b-it-maas';
const GPT_OSS = 'openai/gpt-oss-120b-maas';

const enabledEnv = {
  HOSTED_AI_ENABLED: 'true',
  PLATFORM_VERTEX_PROJECT_ID: 'trakwyn-prod',
  PLATFORM_VERTEX_ACCESS_TOKEN: 'ya29.test-token',
};

const okCompletion = {
  ok: true,
  status: 200,
  json: () =>
    Promise.resolve({
      choices: [{ message: { content: 'hi', tool_calls: [] }, finish_reason: 'stop' }],
      usage: {
        prompt_tokens: 3,
        completion_tokens: 4,
        prompt_tokens_details: { cached_tokens: 0 },
      },
    }),
  text: () => Promise.resolve(''),
};

async function lastRequest(): Promise<{
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}> {
  const calls = vi.mocked(fetch).mock.calls;
  const [url, init] = calls[calls.length - 1]!;
  const request = init as RequestInit;
  return {
    url: String(url),
    headers: request.headers as Record<string, string>,
    body: JSON.parse(String(request.body)) as Record<string, unknown>,
  };
}

describe('PlatformLLMProviderFactory (Vertex AI MaaS, JEF-757)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is disabled and builds nothing unless HOSTED_AI_ENABLED is exactly "true"', () => {
    for (const value of [undefined, 'false', '1', 'TRUE']) {
      const factory = new PlatformLLMProviderFactory({
        env: { ...enabledEnv, HOSTED_AI_ENABLED: value },
      });
      expect(factory.isEnabled()).toBe(false);
      expect(factory.legs('lite')).toEqual([]);
    }
  });

  it('builds Gemma 4 31B then gpt-oss-120b for lite, and the reverse for mid (failover order)', () => {
    const factory = new PlatformLLMProviderFactory({ env: enabledEnv });

    expect(factory.legs('lite').map((l) => l.model)).toEqual([GEMMA, GPT_OSS]);
    expect(factory.legs('mid').map((l) => l.model)).toEqual([GPT_OSS, GEMMA]);
    for (const leg of factory.legs('lite')) {
      expect(leg.providerId).toBe('vertexai');
      expect(leg.provider).toBeInstanceOf(OpenAICompatibleLLMProvider);
    }
  });

  it.each([
    ['project id', { PLATFORM_VERTEX_PROJECT_ID: undefined }],
    ['blank project id', { PLATFORM_VERTEX_PROJECT_ID: '  ' }],
    ['invalid location', { PLATFORM_VERTEX_LOCATION: 'evil.com/path' }],
    ['hyphen-only location', { PLATFORM_VERTEX_LOCATION: '-' }],
    ['leading-hyphen location', { PLATFORM_VERTEX_LOCATION: '-us-central1' }],
  ])('fails on first use, not at construction, with a missing or invalid %s', (_name, override) => {
    const factory = new PlatformLLMProviderFactory({ env: { ...enabledEnv, ...override } });

    expect(() => factory.legs('lite')).toThrowError(/not configured/i);
  });

  it('calls the global Vertex AI OpenAPI route by default with the bearer token', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(okCompletion as unknown as Response);
    const [primary] = new PlatformLLMProviderFactory({ env: enabledEnv }).legs('lite');

    await primary!.provider.complete([{ role: 'user', content: 'x' }]);

    const { url, headers, body } = await lastRequest();
    expect(url).toBe(
      'https://aiplatform.googleapis.com/v1/projects/trakwyn-prod/locations/global/endpoints/openapi/chat/completions',
    );
    expect(headers.Authorization).toBe('Bearer ya29.test-token');
    expect(body.model).toBe(GEMMA);
  });

  it('uses the regional host when PLATFORM_VERTEX_LOCATION is a specific region and normalizes uppercase GLOBAL', async () => {
    vi.mocked(fetch).mockResolvedValue(okCompletion as unknown as Response);
    const [regional] = new PlatformLLMProviderFactory({
      env: { ...enabledEnv, PLATFORM_VERTEX_LOCATION: 'us-central1' },
    }).legs('lite');
    await regional!.provider.complete([{ role: 'user', content: 'x' }]);
    expect((await lastRequest()).url).toBe(
      'https://us-central1-aiplatform.googleapis.com/v1/projects/trakwyn-prod/locations/us-central1/endpoints/openapi/chat/completions',
    );

    const [upperGlobal] = new PlatformLLMProviderFactory({
      env: { ...enabledEnv, PLATFORM_VERTEX_LOCATION: 'GLOBAL' },
    }).legs('lite');
    await upperGlobal!.provider.complete([{ role: 'user', content: 'x' }]);
    expect((await lastRequest()).url).toBe(
      'https://aiplatform.googleapis.com/v1/projects/trakwyn-prod/locations/global/endpoints/openapi/chat/completions',
    );
  });

  it('resolves tokens dynamically through the injected token provider', async () => {
    vi.mocked(fetch).mockResolvedValue(okCompletion as unknown as Response);
    const getAccessToken = vi
      .fn()
      .mockResolvedValueOnce('tok-first')
      .mockResolvedValueOnce('tok-refreshed');
    const [primary] = new PlatformLLMProviderFactory({
      env: { HOSTED_AI_ENABLED: 'true', PLATFORM_VERTEX_PROJECT_ID: 'trakwyn-prod' },
      tokenProvider: { getAccessToken },
    }).legs('lite');

    await primary!.provider.complete([{ role: 'user', content: 'x' }]);
    expect((await lastRequest()).headers.Authorization).toBe('Bearer tok-first');

    await primary!.provider.complete([{ role: 'user', content: 'y' }]);
    expect((await lastRequest()).headers.Authorization).toBe('Bearer tok-refreshed');
  });

  it('targets only aiplatform.googleapis.com across both legs', async () => {
    vi.mocked(fetch).mockResolvedValue(okCompletion as unknown as Response);
    for (const leg of new PlatformLLMProviderFactory({ env: enabledEnv }).legs('mid')) {
      await leg.provider.complete([{ role: 'user', content: 'x' }]);
    }

    for (const [url] of vi.mocked(fetch).mock.calls) {
      expect(new URL(String(url)).hostname).toBe('aiplatform.googleapis.com');
    }
  });

  describe('reasoning is turned off or down per model (JEF-445, JEF-757)', () => {
    it('sends chat_template_kwargs.enable_thinking=false to Gemma 4 31B', async () => {
      vi.mocked(fetch).mockResolvedValueOnce(okCompletion as unknown as Response);
      const [gemma] = new PlatformLLMProviderFactory({ env: enabledEnv }).legs('lite');

      await gemma!.provider.complete([{ role: 'user', content: 'x' }], 100, undefined, {
        reasoning: 'off',
      });

      const { body } = await lastRequest();
      expect(body.chat_template_kwargs).toEqual({ enable_thinking: false });
      expect(body).not.toHaveProperty('reasoning_effort');
    });

    it('sends reasoning_effort=low to gpt-oss-120b, which has no off switch', async () => {
      vi.mocked(fetch).mockResolvedValueOnce(okCompletion as unknown as Response);
      const [oss] = new PlatformLLMProviderFactory({ env: enabledEnv }).legs('mid');

      await oss!.provider.complete([{ role: 'user', content: 'x' }], 100, undefined, {
        reasoning: 'off',
      });

      const { body } = await lastRequest();
      expect(body.reasoning_effort).toBe('low');
      expect(body).not.toHaveProperty('chat_template_kwargs');
    });

    it('sends neither when the caller leaves reasoning at default', async () => {
      vi.mocked(fetch).mockResolvedValueOnce(okCompletion as unknown as Response);
      const [gemma] = new PlatformLLMProviderFactory({ env: enabledEnv }).legs('lite');

      await gemma!.provider.complete([{ role: 'user', content: 'x' }], 100, undefined, {
        reasoning: 'default',
      });

      const { body } = await lastRequest();
      expect(body).not.toHaveProperty('chat_template_kwargs');
      expect(body).not.toHaveProperty('reasoning_effort');
    });
  });

  it('prices every platform model, including cached input on Gemma 4 31B (JEF-449, JEF-757)', () => {
    const usage = { promptTokens: 1_000_000, completionTokens: 1_000_000 };
    const cachedUsage = {
      promptTokens: 1_000_000,
      cacheReadTokens: 500_000,
      completionTokens: 1_000_000,
    };

    expect(estimateCostMicros(usage, 'vertexai', GEMMA)).toBe(750_000);
    // 500k uncached * 150k + 500k cached * 15k + 1M output * 600k = 75k + 7.5k + 600k = 682_500
    expect(estimateCostMicros(cachedUsage, 'vertexai', GEMMA)).toBe(682_500);
    expect(estimateCostMicros(usage, 'vertexai', GPT_OSS)).toBe(450_000);
  });

  it('points both legs at the fake completions route, with no GCP credentials, in fake mode', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(okCompletion as unknown as Response);
    const legs = new PlatformLLMProviderFactory({
      env: { HOSTED_AI_ENABLED: 'true', LLM_PROVIDER_MODE: 'fake', PORT: '4000' },
    }).legs('lite');

    expect(legs).toHaveLength(2);
    await legs[0]!.provider.complete([{ role: 'user', content: 'x' }]);
    expect((await lastRequest()).url).toBe('http://127.0.0.1:4000/llm-test/fake/chat/completions');
  });
});
