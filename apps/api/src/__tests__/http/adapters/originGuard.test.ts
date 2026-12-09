import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import { afterEach, describe, expect, it } from 'vitest';
import originGuard from '#src/http/adapters/fastify/originGuard.js';
import { ENV } from '#src/infrastructure/config/constants.js';
import { COOKIES } from '#src/http/constants.js';

const WEB = 'https://www.trakwyn.com';
const CHROME_ID = 'a'.repeat(32);

async function buildApp(): Promise<FastifyInstance> {
  process.env[ENV.CORS_ORIGIN] = WEB;
  process.env[ENV.EXTENSION_OAUTH_IDS] = CHROME_ID;
  const app = Fastify();
  await app.register(cookie);
  await app.register(originGuard);
  app.post('/graphql', async () => ({ ok: true }));
  app.get('/probe', async () => ({ ok: true }));
  await app.ready();
  return app;
}

const withCookie = { cookie: `${COOKIES.ACCESS_TOKEN}=token` };

describe('originGuard', () => {
  let app: FastifyInstance | null = null;
  const saved = {
    cors: process.env[ENV.CORS_ORIGIN],
    ids: process.env[ENV.EXTENSION_OAUTH_IDS],
  };

  afterEach(async () => {
    await app?.close();
    for (const [key, value] of [
      [ENV.CORS_ORIGIN, saved.cors],
      [ENV.EXTENSION_OAUTH_IDS, saved.ids],
    ] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('refuses a cookie-authenticated POST from a foreign origin with 403', async () => {
    app = await buildApp();
    for (const origin of [
      'https://evil.vercel.app',
      'null',
      `chrome-extension://${'b'.repeat(32)}`,
      'safari-web-extension://6f1c0d2e-0000-4000-8000-000000000000',
      'moz-extension://6f1c0d2e-0000-4000-8000-000000000000',
    ]) {
      const res = await app.inject({
        method: 'POST',
        url: '/graphql',
        headers: { ...withCookie, origin },
        payload: {},
      });
      expect(res.statusCode).toBe(403);
    }
  });

  it('refuses on the refresh cookie alone', async () => {
    app = await buildApp();
    const res = await app.inject({
      method: 'POST',
      url: '/graphql',
      headers: { cookie: `${COOKIES.REFRESH_TOKEN}=token`, origin: 'https://evil.com' },
      payload: {},
    });
    expect(res.statusCode).toBe(403);
  });

  it('lets the web app and the Clipper through', async () => {
    app = await buildApp();
    for (const origin of [WEB, `chrome-extension://${CHROME_ID}`]) {
      const res = await app.inject({
        method: 'POST',
        url: '/graphql',
        headers: { ...withCookie, origin },
        payload: {},
      });
      expect(res.statusCode).toBe(200);
    }
  });

  it('lets a Safari or Firefox extension through with a Bearer token and no cookie', async () => {
    app = await buildApp();
    for (const origin of [
      'safari-web-extension://6f1c0d2e-0000-4000-8000-000000000000',
      'moz-extension://6f1c0d2e-0000-4000-8000-000000000000',
    ]) {
      const res = await app.inject({
        method: 'POST',
        url: '/graphql',
        headers: { authorization: 'Bearer x', origin },
        payload: {},
      });
      expect(res.statusCode).toBe(200);
    }
  });

  it('leaves Bearer requests, no-Origin requests and safe methods alone', async () => {
    app = await buildApp();
    const bearer = await app.inject({
      method: 'POST',
      url: '/graphql',
      headers: { authorization: 'Bearer x', origin: 'https://evil.com' },
      payload: {},
    });
    const noOrigin = await app.inject({
      method: 'POST',
      url: '/graphql',
      headers: withCookie,
      payload: {},
    });
    const safe = await app.inject({
      method: 'GET',
      url: '/probe',
      headers: { ...withCookie, origin: 'https://evil.com' },
    });
    expect([bearer.statusCode, noOrigin.statusCode, safe.statusCode]).toEqual([200, 200, 200]);
  });
});
