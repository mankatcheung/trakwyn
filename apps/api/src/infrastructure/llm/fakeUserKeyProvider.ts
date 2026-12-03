import {
  ENV,
  LLM_PROVIDER_MODE,
  NODE_ENV,
  PLATFORM_LLM,
} from '#src/infrastructure/config/constants.js';
import { OpenAICompatibleLLMProvider } from '#src/infrastructure/llm/OpenAICompatibleLLMProvider.js';
import type { ILLMProvider } from '#src/use-cases/ports/ILLMProvider.js';

type Env = Record<string, string | undefined>;

/**
 * A stand-in for the user's own provider (JEF-714), so a guide script can add
 * a key for a built-in provider, test it and run an AI action without calling
 * the vendor. `null` (use the real provider) unless `LLM_PROVIDER_MODE=fake`
 * and `LLM_FAKE_USER_KEYS=true`, and always `null` in production.
 */
export function fakeUserKeyProvider(
  { apiKey, model }: { apiKey: string; model: string | null },
  env: Env = process.env,
): ILLMProvider | null {
  const enabled =
    env[ENV.LLM_PROVIDER_MODE] === LLM_PROVIDER_MODE.FAKE &&
    env[ENV.LLM_FAKE_USER_KEYS] === 'true' &&
    env[ENV.NODE_ENV] !== NODE_ENV.PRODUCTION;
  if (!enabled) return null;
  const port = env[ENV.PORT] ?? 3001;
  return new OpenAICompatibleLLMProvider(
    apiKey,
    `http://127.0.0.1:${port}${PLATFORM_LLM.FAKE_COMPLETIONS_PATH}`,
    model ?? 'fake',
  );
}
