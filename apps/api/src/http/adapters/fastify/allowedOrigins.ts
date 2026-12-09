import { ENV, NODE_ENV } from '#src/infrastructure/config/constants.js';
import { parseExtensionOAuthIds } from '#src/infrastructure/auth/extensionOAuthIds.js';
import { EXTENSION_ORIGIN_SCHEME } from '#src/http/constants.js';

export type OriginPredicate = (origin: string) => boolean;

const DEFAULT_ORIGINS = ['http://localhost:3000'];

/**
 * A preview pattern from `CORS_PREVIEW_ORIGIN_PATTERN`, anchored so it must
 * match the whole origin. Ignored in production: previews should point at a
 * non-production API, and a wildcard there is what JEF-746 removed.
 */
function previewPattern(env: NodeJS.ProcessEnv): RegExp | null {
  if (env[ENV.NODE_ENV] === NODE_ENV.PRODUCTION) return null;
  const raw = env[ENV.CORS_PREVIEW_ORIGIN_PATTERN]?.trim();
  if (!raw) return null;
  try {
    return new RegExp(`^(?:${raw})$`);
  } catch {
    return null;
  }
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
    origin.startsWith(EXTENSION_ORIGIN_SCHEME.SAFARI) ||
    origin.startsWith(EXTENSION_ORIGIN_SCHEME.FIREFOX) ||
    (preview?.test(origin) ?? false);
}
