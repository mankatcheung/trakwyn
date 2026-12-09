import { ENV, NODE_ENV } from '#src/infrastructure/config/constants.js';
import { parseExtensionOAuthIds } from '#src/infrastructure/auth/extensionOAuthIds.js';
import { EXTENSION_ORIGIN_SCHEME } from '#src/http/constants.js';

export type OriginPredicate = (origin: string) => boolean;

const DEFAULT_ORIGINS = ['http://localhost:3000'];

/**
 * A preview pattern from `CORS_PREVIEW_ORIGIN_PATTERN`, anchored so it must
 * match the whole origin. Ignored in production: previews should point at a
 * non-production API, and a wildcard there is what JEF-746 removed. A pattern
 * that does not compile fails startup, so a typo is not mistaken for a CORS
 * bug.
 */
function previewPattern(env: NodeJS.ProcessEnv): RegExp | null {
  if (env[ENV.NODE_ENV] === NODE_ENV.PRODUCTION) return null;
  const raw = env[ENV.CORS_PREVIEW_ORIGIN_PATTERN]?.trim();
  if (!raw) return null;
  try {
    return new RegExp(`^(?:${raw})$`);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(
      `${ENV.CORS_PREVIEW_ORIGIN_PATTERN} is not a valid regular expression: ${reason}`,
    );
  }
}

/**
 * A Safari or Firefox extension origin. Their hosts are per-install UUIDs, so
 * they are admitted by scheme, which admits every extension in that browser.
 * The Clipper sends Bearer tokens and never the API's cookies (its `fetch`
 * keeps the default `same-origin` credentials), so the origin guard refuses a
 * cookie-carrying write from one of these: any such request is not the Clipper.
 */
export function isSchemeOnlyExtensionOrigin(origin: string): boolean {
  return (
    origin.startsWith(EXTENSION_ORIGIN_SCHEME.SAFARI) ||
    origin.startsWith(EXTENSION_ORIGIN_SCHEME.FIREFOX)
  );
}

/**
 * The one place that decides which browser origins may talk to the API with
 * credentials. CORS and the origin guard both call it, so they cannot drift
 * (JEF-746):
 * - the origins in `CORS_ORIGIN`, and this API's own origin, exactly;
 * - the Clipper in Chrome, by exact extension ID from `EXTENSION_OAUTH_IDS`;
 * - the Clipper in Safari and Firefox, by scheme (per-install UUID host);
 * - a Vercel preview pattern, outside production and only when configured.
 */
export function buildOriginPredicate(env: NodeJS.ProcessEnv = process.env): OriginPredicate {
  const listed = new Set(
    (env[ENV.CORS_ORIGIN]?.split(',').map((origin) => origin.trim()) ?? DEFAULT_ORIGINS).filter(
      Boolean,
    ),
  );
  const apiOrigin = env[ENV.API_ORIGIN]?.trim();
  if (apiOrigin) listed.add(apiOrigin);
  const chromeOrigins = new Set(
    [...parseExtensionOAuthIds(env[ENV.EXTENSION_OAUTH_IDS])].map(
      (id) => `${EXTENSION_ORIGIN_SCHEME.CHROME}${id}`,
    ),
  );
  const preview = previewPattern(env);

  return (origin) =>
    listed.has(origin) ||
    chromeOrigins.has(origin) ||
    isSchemeOnlyExtensionOrigin(origin) ||
    (preview?.test(origin) ?? false);
}
