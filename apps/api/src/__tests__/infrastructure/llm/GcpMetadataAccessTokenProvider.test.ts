import { describe, expect, it, vi } from 'vitest';
import { GcpMetadataAccessTokenProvider } from '#src/infrastructure/llm/GcpMetadataAccessTokenProvider.js';
import { GCP_METADATA } from '#src/infrastructure/config/constants.js';
import { LlmProviderError } from '#src/use-cases/errors/DomainError.js';

function tokenResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as unknown as Response;
}

describe('GcpMetadataAccessTokenProvider (JEF-757)', () => {
  it('returns PLATFORM_VERTEX_ACCESS_TOKEN without calling the metadata server', async () => {
    const fetchMock = vi.fn();
    const provider = new GcpMetadataAccessTokenProvider({
      env: { PLATFORM_VERTEX_ACCESS_TOKEN: '  ya29.local-dev  ' },
      fetch: fetchMock,
    });

    const token = await provider.getAccessToken();

    expect(token).toBe('ya29.local-dev');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fetches from the GCE metadata server with Metadata-Flavor: Google, redirect: error, and caches until skew', async () => {
    let now = 1_000_000;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(tokenResponse({ access_token: 'tok-1', expires_in: 3600 }))
      .mockResolvedValueOnce(tokenResponse({ access_token: 'tok-2', expires_in: 3600 }));

    const provider = new GcpMetadataAccessTokenProvider({
      env: {},
      fetch: fetchMock,
      now: () => now,
    });

    expect(await provider.getAccessToken()).toBe('tok-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      GCP_METADATA.TOKEN_URL,
      expect.objectContaining({
        method: 'GET',
        headers: { 'Metadata-Flavor': 'Google' },
        redirect: 'error',
      }),
    );

    // Still valid just before the 60s expiry skew window.
    now += 3600 * 1000 - GCP_METADATA.EXPIRY_SKEW_MS - 1;
    expect(await provider.getAccessToken()).toBe('tok-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // At the skew boundary, refreshes transparently.
    now += 1;
    expect(await provider.getAccessToken()).toBe('tok-2');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('anchors token expiry to the timestamp captured before the metadata fetch', async () => {
    let now = 1_000_000;
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => {
        now += 4_000;
        return tokenResponse({ access_token: 'tok-1', expires_in: 120 });
      })
      .mockResolvedValueOnce(tokenResponse({ access_token: 'tok-2', expires_in: 120 }));

    const provider = new GcpMetadataAccessTokenProvider({
      env: {},
      fetch: fetchMock,
      now: () => now,
    });

    expect(await provider.getAccessToken()).toBe('tok-1');
    // 120s - 60s skew = 60s from 1_000_000 -> expires at 1_060_000.
    now = 1_059_999;
    expect(await provider.getAccessToken()).toBe('tok-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    now = 1_060_000;
    expect(await provider.getAccessToken()).toBe('tok-2');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('coalesces concurrent token refreshes into one metadata request', async () => {
    let resolveFetch!: (res: Response) => void;
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const provider = new GcpMetadataAccessTokenProvider({ env: {}, fetch: fetchMock });

    const p1 = provider.getAccessToken();
    const p2 = provider.getAccessToken();
    resolveFetch(tokenResponse({ access_token: 'shared-tok', expires_in: 600 }));

    expect(await Promise.all([p1, p2])).toEqual(['shared-tok', 'shared-tok']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not cache tokens whose lifetime is shorter than or equal to the skew window', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(tokenResponse({ access_token: 'short-1', expires_in: 60 }))
      .mockResolvedValueOnce(tokenResponse({ access_token: 'short-2', expires_in: 30 }));
    const provider = new GcpMetadataAccessTokenProvider({
      env: {},
      fetch: fetchMock,
      now: () => 1_000_000,
    });

    expect(await provider.getAccessToken()).toBe('short-1');
    expect(await provider.getAccessToken()).toBe('short-2');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('throws LlmProviderError(unreachable) when the metadata server cannot be reached', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('ENOTFOUND metadata.google.internal'));
    const provider = new GcpMetadataAccessTokenProvider({ env: {}, fetch: fetchMock });

    await expect(provider.getAccessToken()).rejects.toSatisfy(
      (err: unknown) => err instanceof LlmProviderError && err.kind === 'unreachable',
    );
  });

  it.each([401, 403, 404])(
    'maps HTTP %s from the metadata server to LlmProviderError(auth) so circuits and failover stay quiet',
    async (status) => {
      const fetchMock = vi.fn().mockResolvedValue(tokenResponse({}, status));
      const provider = new GcpMetadataAccessTokenProvider({ env: {}, fetch: fetchMock });

      await expect(provider.getAccessToken()).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof LlmProviderError && err.kind === 'auth' && err.status === status,
      );
    },
  );

  it('maps 5xx responses from the metadata server to LlmProviderError(unavailable)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(tokenResponse({}, 503));
    const provider = new GcpMetadataAccessTokenProvider({ env: {}, fetch: fetchMock });

    await expect(provider.getAccessToken()).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof LlmProviderError && err.kind === 'unavailable' && err.status === 503,
    );
  });

  it('throws LlmProviderError(unavailable) when the response is missing access_token or invalid JSON', async () => {
    const missingToken = new GcpMetadataAccessTokenProvider({
      env: {},
      fetch: vi.fn().mockResolvedValue(tokenResponse({ expires_in: 3600 })),
    });
    const invalidJson = new GcpMetadataAccessTokenProvider({
      env: {},
      fetch: vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.reject(new SyntaxError('bad json')),
      } as unknown as Response),
    });

    await expect(missingToken.getAccessToken()).rejects.toSatisfy(
      (err: unknown) => err instanceof LlmProviderError && err.kind === 'unavailable',
    );
    await expect(invalidJson.getAccessToken()).rejects.toSatisfy(
      (err: unknown) => err instanceof LlmProviderError && err.kind === 'unavailable',
    );
  });
});
