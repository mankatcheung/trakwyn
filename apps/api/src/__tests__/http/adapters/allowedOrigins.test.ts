import { describe, expect, it } from 'vitest';
import { buildOriginPredicate } from '#src/http/adapters/fastify/allowedOrigins.js';

const CHROME_ID = 'a'.repeat(32);

describe('buildOriginPredicate', () => {
  it('allows listed origins exactly, and the API origin', () => {
    const allowed = buildOriginPredicate({
      CORS_ORIGIN: 'https://www.trakwyn.com, https://admin.trakwyn.com',
      API_ORIGIN: 'https://api.trakwyn.com',
    });
    expect(allowed('https://www.trakwyn.com')).toBe(true);
    expect(allowed('https://admin.trakwyn.com')).toBe(true);
    expect(allowed('https://api.trakwyn.com')).toBe(true);
    expect(allowed('https://www.trakwyn.com.evil.com')).toBe(false);
    expect(allowed('null')).toBe(false);
  });

  it('never allows a *.vercel.app origin by suffix', () => {
    const allowed = buildOriginPredicate({ CORS_ORIGIN: 'https://www.trakwyn.com' });
    expect(allowed('https://evil.vercel.app')).toBe(false);
  });

  it('allows a Chrome extension only by listed ID', () => {
    const allowed = buildOriginPredicate({
      CORS_ORIGIN: 'https://www.trakwyn.com',
      EXTENSION_OAUTH_IDS: `${CHROME_ID}, not-an-id`,
    });
    expect(allowed(`chrome-extension://${CHROME_ID}`)).toBe(true);
    expect(allowed(`chrome-extension://${'b'.repeat(32)}`)).toBe(false);
    expect(allowed('chrome-extension://not-an-id')).toBe(false);
  });

  it('allows Safari and Firefox extensions by scheme', () => {
    const allowed = buildOriginPredicate({ CORS_ORIGIN: 'https://www.trakwyn.com' });
    expect(allowed('safari-web-extension://0F2A6B1C')).toBe(true);
    expect(allowed('moz-extension://5b6c3e0e')).toBe(true);
  });

  it('allows a configured preview pattern outside production, matched in full', () => {
    const allowed = buildOriginPredicate({
      NODE_ENV: 'development',
      CORS_ORIGIN: 'https://www.trakwyn.com',
      CORS_PREVIEW_ORIGIN_PATTERN: 'https://trakwyn-[a-z0-9]+-myteam\\.vercel\\.app',
    });
    expect(allowed('https://trakwyn-abc123-myteam.vercel.app')).toBe(true);
    expect(allowed('https://trakwyn-abc123-myteam.vercel.app.evil.com')).toBe(false);
    expect(allowed('https://trakwyn-abc123-other.vercel.app')).toBe(false);
  });

  it('ignores the preview pattern in production', () => {
    const pattern = 'https://trakwyn-[a-z0-9]+-myteam\\.vercel\\.app';
    const origin = 'https://trakwyn-abc123-myteam.vercel.app';
    expect(
      buildOriginPredicate({ NODE_ENV: 'production', CORS_PREVIEW_ORIGIN_PATTERN: pattern })(
        origin,
      ),
    ).toBe(false);
  });

  it('fails at startup on a preview pattern that does not compile', () => {
    expect(() => buildOriginPredicate({ CORS_PREVIEW_ORIGIN_PATTERN: '(' })).toThrow(
      'CORS_PREVIEW_ORIGIN_PATTERN',
    );
    // Production ignores the variable, so a stale value there cannot take the API down.
    expect(() =>
      buildOriginPredicate({ NODE_ENV: 'production', CORS_PREVIEW_ORIGIN_PATTERN: '(' }),
    ).not.toThrow();
  });
});
