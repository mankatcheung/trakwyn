import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeUserKeyProvider } from '#src/infrastructure/llm/fakeUserKeyProvider.js';
import { OpenAICompatibleLLMProvider } from '#src/infrastructure/llm/OpenAICompatibleLLMProvider.js';
import { ENV, LLM_PROVIDER_MODE } from '#src/infrastructure/config/constants.js';

const fake = {
  [ENV.LLM_PROVIDER_MODE]: LLM_PROVIDER_MODE.FAKE,
  [ENV.LLM_FAKE_USER_KEYS]: 'true',
  [ENV.PORT]: '3999',
};

describe('fakeUserKeyProvider', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['unset', {}],
    ['the flag without fake mode', { [ENV.LLM_FAKE_USER_KEYS]: 'true' }],
    ['fake mode without the flag', { [ENV.LLM_PROVIDER_MODE]: LLM_PROVIDER_MODE.FAKE }],
    ['production', { ...fake, [ENV.NODE_ENV]: 'production' }],
  ])('is null when %s, so the real provider is used', (_name, env) => {
    expect(fakeUserKeyProvider({ apiKey: 'sk-demo', model: null }, env)).toBeNull();
  });

  it("answers a user's key from this server's fake route, never the vendor", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), {
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const provider = fakeUserKeyProvider({ apiKey: 'sk-demo', model: null }, fake);

    expect(provider).toBeInstanceOf(OpenAICompatibleLLMProvider);
    await provider!.complete([{ role: 'user', content: 'ping' }]);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      'http://127.0.0.1:3999/llm-test/fake/chat/completions',
    );
  });
});
