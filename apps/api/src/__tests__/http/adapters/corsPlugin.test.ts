import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import corsPlugin from '#src/http/adapters/fastify/corsPlugin.js';
import { ENV } from '#src/infrastructure/config/constants.js';
import { CORS_PREFLIGHT_MAX_AGE_S } from '#src/http/constants.js';

async function buildApp(corsOrigin: string): Promise<FastifyInstance> {
  process.env[ENV.CORS_ORIGIN] = corsOrigin;
  const app = Fastify();
  await app.register(corsPlugin);
  app.get('/probe', async () => ({ ok: true }));
  await app.ready();
  return app;
}

describe('corsPlugin', () => {
  const originalCorsOrigin = process.env[ENV.CORS_ORIGIN];
  const originalExtensionIds = process.env[ENV.EXTENSION_OAUTH_IDS];
  let app: FastifyInstance | null = null;

  beforeEach(() => {
    app = null;
  });

  afterEach(async () => {
    await app?.close();
    if (originalCorsOrigin === undefined) delete process.env[ENV.CORS_ORIGIN];
    else process.env[ENV.CORS_ORIGIN] = originalCorsOrigin;
    if (originalExtensionIds === undefined) delete process.env[ENV.EXTENSION_OAUTH_IDS];
    else process.env[ENV.EXTENSION_OAUTH_IDS] = originalExtensionIds;
  });

  it('allows a listed origin and echoes it back with credentials', async () => {
    app = await buildApp('https://www.trakwyn.com');

    const res = await app.inject({
      method: 'GET',
      url: '/probe',
      headers: { origin: 'https://www.trakwyn.com' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('https://www.trakwyn.com');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('refuses an unlisted origin without failing the request', async () => {
    app = await buildApp('https://www.trakwyn.com');

    const res = await app.inject({
      method: 'GET',
      url: '/probe',
      headers: { origin: 'https://claude.ai' },
    });

    // Refused, not failed. Omitting the header is what enforces CORS — the
    // browser blocks the response. A 500 here would misreport a routine
    // cross-origin request as the API falling over.
    expect(res.statusCode).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('refuses an unlisted origin on a preflight without a 500', async () => {
    app = await buildApp('https://www.trakwyn.com');

    const res = await app.inject({
      method: 'OPTIONS',
      url: '/probe',
      headers: {
        origin: 'https://claude.ai',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type',
      },
    });

    expect(res.statusCode).not.toBe(500);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows a request with no Origin header at all', async () => {
    app = await buildApp('https://www.trakwyn.com');

    // curl, server-to-server calls, and MCP clients that are not browsers.
    const res = await app.inject({ method: 'GET', url: '/probe' });

    expect(res.statusCode).toBe(200);
  });

  it('refuses any *.vercel.app origin, on a request and on a preflight (JEF-746)', async () => {
    app = await buildApp('https://www.trakwyn.com');

    for (const origin of ['https://anything.vercel.app', 'https://trakwyn-preview.vercel.app']) {
      const get = await app.inject({ method: 'GET', url: '/probe', headers: { origin } });
      expect(get.headers['access-control-allow-origin']).toBeUndefined();
      const preflight = await app.inject({
        method: 'OPTIONS',
        url: '/probe',
        headers: { origin, 'access-control-request-method': 'POST' },
      });
      expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
    }
  });

  it('allows only the listed Chrome extension ID, and Safari and Firefox by scheme', async () => {
    process.env[ENV.EXTENSION_OAUTH_IDS] = 'a'.repeat(32);
    app = await buildApp('https://www.trakwyn.com');

    for (const origin of [
      `chrome-extension://${'a'.repeat(32)}`,
      'safari-web-extension://0F2A6B1C-3D4E-4F50-8A9B-C0D1E2F3A4B5',
      'moz-extension://5b6c3e0e-8a1f-4f1d-9d5e-2c7a9b1e4f10',
    ]) {
      const res = await app.inject({ method: 'GET', url: '/probe', headers: { origin } });
      expect(res.headers['access-control-allow-origin']).toBe(origin);
    }
    const other = await app.inject({
      method: 'GET',
      url: '/probe',
      headers: { origin: `chrome-extension://${'b'.repeat(32)}` },
    });
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows PUT on a preflight, so cross-origin PUT routes (e.g. local document upload) are reachable', async () => {
    // Regression: @fastify/cors defaults `methods` to GET,HEAD,POST (the
    // CORS-spec "simple" methods) when not configured — every route here
    // was GraphQL POST until the local-storage upload PUT route, whose
    // preflight silently omitted PUT and made the browser drop the real
    // request before it was ever sent.
    app = await buildApp('https://www.trakwyn.com');

    const res = await app.inject({
      method: 'OPTIONS',
      url: '/probe',
      headers: {
        origin: 'https://www.trakwyn.com',
        'access-control-request-method': 'PUT',
        'access-control-request-headers': 'content-type',
      },
    });

    expect(res.headers['access-control-allow-methods']).toContain('PUT');
  });

  it('lets the browser cache an allowed preflight (JEF-536)', async () => {
    app = await buildApp('https://www.trakwyn.com');

    const res = await app.inject({
      method: 'OPTIONS',
      url: '/probe',
      headers: {
        origin: 'https://www.trakwyn.com',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type',
      },
    });

    // Without it browsers fall back to a ~5 s default and repeat the OPTIONS
    // round trip to Cloud Run before nearly every GraphQL POST.
    expect(res.headers['access-control-max-age']).toBe(String(CORS_PREFLIGHT_MAX_AGE_S));
  });

  it('does not advertise a max age to a refused origin', async () => {
    app = await buildApp('https://www.trakwyn.com');

    const res = await app.inject({
      method: 'OPTIONS',
      url: '/probe',
      headers: {
        origin: 'https://claude.ai',
        'access-control-request-method': 'POST',
      },
    });

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
    expect(res.headers['access-control-max-age']).toBeUndefined();
  });

  it('caps the preflight cache at 2 hours, the longest Chrome honours', () => {
    // Above this Chrome silently clamps it, and Firefox's longer window would
    // only delay a tightened CORS_ORIGIN reaching browsers that cached it.
    expect(CORS_PREFLIGHT_MAX_AGE_S).toBe(7200);
  });

  it('tolerates spaces after the commas in CORS_ORIGIN', async () => {
    app = await buildApp('https://www.trakwyn.com, https://admin.trakwyn.com');

    const res = await app.inject({
      method: 'GET',
      url: '/probe',
      headers: { origin: 'https://admin.trakwyn.com' },
    });

    // Writing the list with spaces is the natural thing to do, and without
    // trimming the second entry silently never matches.
    expect(res.headers['access-control-allow-origin']).toBe('https://admin.trakwyn.com');
  });
});
