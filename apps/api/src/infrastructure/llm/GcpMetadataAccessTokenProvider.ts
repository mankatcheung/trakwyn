import { ENV, GCP_METADATA } from '#src/infrastructure/config/constants.js';
import { LlmProviderError } from '#src/use-cases/errors/DomainError.js';

type Env = Record<string, string | undefined>;

export interface IAccessTokenProvider {
  getAccessToken(): Promise<string>;
}

interface MetadataTokenResponse {
  access_token?: unknown;
  expires_in?: unknown;
}

interface Deps {
  env?: Env;
  fetch?: typeof globalThis.fetch;
  now?: () => number;
  timeoutMs?: number;
}

/**
 * Resolves short-lived GCP OAuth2 bearer tokens for Vertex AI MaaS (JEF-757).
 *
 * On Cloud Run, fetches from the GCE metadata server using the runtime service
 * account (`trakwyn-api`) and caches the token in memory until `EXPIRY_SKEW_MS`
 * before expiry, coalescing concurrent refreshes into a single request.
 *
 * For local dev and evals without the metadata server, an explicit
 * `PLATFORM_VERTEX_ACCESS_TOKEN` env var bypasses the metadata fetch.
 */
export class GcpMetadataAccessTokenProvider implements IAccessTokenProvider {
  private cached: { token: string; expiresAtMs: number } | null = null;
  private inflight: Promise<string> | null = null;

  constructor(private readonly deps: Deps = {}) {}

  private get env(): Env {
    return this.deps.env ?? process.env;
  }

  private get now(): () => number {
    return this.deps.now ?? Date.now;
  }

  async getAccessToken(): Promise<string> {
    const override = this.env[ENV.PLATFORM_VERTEX_ACCESS_TOKEN]?.trim();
    if (override) return override;

    if (this.cached && this.now() < this.cached.expiresAtMs) {
      return this.cached.token;
    }

    if (!this.inflight) {
      this.inflight = this.fetchToken().finally(() => {
        this.inflight = null;
      });
    }

    return this.inflight;
  }

  private async fetchToken(): Promise<string> {
    const fetchFn = this.deps.fetch ?? globalThis.fetch;
    const timeoutMs = this.deps.timeoutMs ?? GCP_METADATA.TIMEOUT_MS;
    const fetchedAtMs = this.now();
    let response: Response;
    try {
      response = await fetchFn(GCP_METADATA.TOKEN_URL, {
        method: 'GET',
        headers: { [GCP_METADATA.FLAVOR_HEADER]: GCP_METADATA.FLAVOR_VALUE },
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new LlmProviderError('unreachable', {
        provider: 'Vertex AI',
        detail: 'Failed to reach GCP metadata server for access token',
      });
    }

    if (!response.ok) {
      const kind =
        response.status === 401 || response.status === 403 || response.status === 404
          ? 'auth'
          : 'unavailable';
      throw new LlmProviderError(kind, {
        provider: 'Vertex AI',
        status: response.status,
        detail: `GCP metadata server returned HTTP ${response.status}`,
      });
    }

    let body: MetadataTokenResponse;
    try {
      body = (await response.json()) as MetadataTokenResponse;
    } catch {
      throw new LlmProviderError('unavailable', {
        provider: 'Vertex AI',
        detail: 'GCP metadata server returned invalid JSON',
      });
    }

    const token = typeof body.access_token === 'string' ? body.access_token.trim() : '';
    const expiresIn = typeof body.expires_in === 'number' ? body.expires_in : 0;
    if (!token) {
      throw new LlmProviderError('unavailable', {
        provider: 'Vertex AI',
        detail: 'GCP metadata server response did not include an access token',
      });
    }

    const ttlMs = Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn * 1000 : 0;
    this.cached =
      ttlMs > GCP_METADATA.EXPIRY_SKEW_MS
        ? { token, expiresAtMs: fetchedAtMs + ttlMs - GCP_METADATA.EXPIRY_SKEW_MS }
        : null;

    return token;
  }
}
