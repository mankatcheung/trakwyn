import { AiNotConfiguredError } from '#src/use-cases/errors/DomainError.js';
import { ENV, LLM_PROVIDER_MODE, PLATFORM_LLM } from '#src/infrastructure/config/constants.js';
import { type AiModelTier } from '#src/use-cases/constants.js';
import {
  GcpMetadataAccessTokenProvider,
  type IAccessTokenProvider,
} from '#src/infrastructure/llm/GcpMetadataAccessTokenProvider.js';
import { isInHostedAiRollout } from '#src/infrastructure/llm/hostedAiRollout.js';
import { OpenAICompatibleLLMProvider } from '#src/infrastructure/llm/OpenAICompatibleLLMProvider.js';
import { vertexAiReasoningFields } from '#src/infrastructure/llm/vertexAiReasoning.js';
import type {
  IPlatformLLMProviderFactory,
  PlatformLLMLeg,
} from '#src/use-cases/ports/IPlatformLLMProviderFactory.js';

type Env = Record<string, string | undefined>;

/**
 * Builds the platform's providers from env, read on every call so a missing
 * config fails on first use rather than at boot (register with `asFunction`).
 *
 * Every hosted call is a Google Cloud Vertex AI Model-as-a-Service (MaaS) model
 * reached through Vertex AI's OpenAI-compatible `/endpoints/openapi/chat/completions`
 * route (JEF-757), authenticated via short-lived OAuth2 access tokens from
 * Cloud Run's runtime service account (`GcpMetadataAccessTokenProvider`). With
 * `LLM_PROVIDER_MODE=fake` both legs point at this server's own fake completions
 * route and need no GCP credentials.
 */
export class PlatformLLMProviderFactory implements IPlatformLLMProviderFactory {
  private readonly tokenProvider: IAccessTokenProvider;

  constructor(private readonly deps: { env?: Env; tokenProvider?: IAccessTokenProvider } = {}) {
    this.tokenProvider =
      deps.tokenProvider ?? new GcpMetadataAccessTokenProvider({ env: deps.env });
  }

  private get env(): Env {
    return this.deps.env ?? process.env;
  }

  isEnabled(): boolean {
    return this.env[ENV.HOSTED_AI_ENABLED] === 'true';
  }

  isEnabledFor(userId: string): boolean {
    return (
      this.isEnabled() &&
      isInHostedAiRollout(
        userId,
        this.env[ENV.HOSTED_AI_ROLLOUT_PERCENT],
        this.env[ENV.HOSTED_AI_ALLOWLIST],
      )
    );
  }

  legs(tier: AiModelTier): PlatformLLMLeg[] {
    if (!this.isEnabled()) return [];
    return PLATFORM_LLM.MODELS[tier].map((model) => this.build(model));
  }

  private build(model: string): PlatformLLMLeg {
    const providerId = PLATFORM_LLM.PROVIDER_ID;
    const reasoningFields = vertexAiReasoningFields(model);

    if (this.env[ENV.LLM_PROVIDER_MODE] === LLM_PROVIDER_MODE.FAKE) {
      const port = this.env[ENV.PORT] ?? 3001;
      const provider = new OpenAICompatibleLLMProvider(
        'fake',
        `http://127.0.0.1:${port}${PLATFORM_LLM.FAKE_COMPLETIONS_PATH}`,
        model,
        undefined,
        {},
        reasoningFields,
      );
      return { providerId, model, provider };
    }

    const projectId = this.env[ENV.PLATFORM_VERTEX_PROJECT_ID]?.trim();
    if (!projectId) throw new AiNotConfiguredError('Hosted AI is not configured');

    const location = (
      this.env[ENV.PLATFORM_VERTEX_LOCATION]?.trim() || PLATFORM_LLM.DEFAULT_LOCATION
    ).toLowerCase();
    if (!PLATFORM_LLM.LOCATION_PATTERN.test(location)) {
      throw new AiNotConfiguredError('Hosted AI is not configured');
    }

    const url = PLATFORM_LLM.chatCompletionsUrl(projectId, location);
    const provider = new OpenAICompatibleLLMProvider(
      () => this.tokenProvider.getAccessToken(),
      url,
      model,
      undefined,
      {},
      reasoningFields,
    );
    return { providerId, model, provider };
  }
}
