/**
 * HTTP transport constants: cookie names and options, route paths, and the
 * rate limits the DI container registers.
 *
 * The outermost layer, so this file may import from anywhere — it derives
 * cookie lifetimes from `use-cases` policy and the fake-consent and health
 * paths from `infrastructure` config rather than restating them.
 *
 * Split out of the former root-level `src/constants.ts` (JEF-253).
 */

import {
  DOCUMENT_FILE_ROUTE,
  FAKE_OAUTH,
  PLATFORM_LLM,
  TRACING,
} from '#src/infrastructure/config/constants.js';
import { TOKEN_LIFETIME_S } from '#src/use-cases/constants.js';

/** Auth cookie names. */
export const COOKIES = {
  ACCESS_TOKEN: 'trakwyn_access_token',
  REFRESH_TOKEN: 'trakwyn_refresh_token',
  /** Non-HttpOnly hint cookie the web app reads to know a session exists. */
  LOGGED_IN: 'trakwyn_logged_in',
  /**
   * Ties an in-flight OAuth redirect to the browser that started it. Holds the
   * nonce from the signed `state`; the callback refuses a state whose nonce
   * does not match (JEF-198).
   */
  OAUTH_STATE: 'trakwyn_oauth_state',
} as const;

/** Shared cookie options. */
export const COOKIE_PATH = '/';

export const COOKIE_SAME_SITE = 'lax' as const;

/** HTTP route paths registered outside the GraphQL endpoint. */
export const ROUTES = {
  GRAPHQL: '/graphql',
  /** Also Cloud Run's startup probe, which is why the path is declared there. */
  HEALTH: TRACING.STARTUP_PROBE_PATH,
  /** CI's post-deploy smoke test (JEF-476): `HEALTH` plus a database round trip. */
  READY: TRACING.READINESS_PATH,
  MCP: '/mcp',
  /**
   * Streams the assistant's chat reply (JEF-239) — not GraphQL, since
   * streaming needs incremental writes to the raw response that Mercurius/
   * Pothos's request-response model, and this codebase's `IHttpResponse`
   * port's send()-once shape, don't support. Same cookie-based JWT auth as
   * GraphQL, registered directly on the Fastify instance in `buildApp.ts`
   * (like the local-upload route) rather than through the `RouteDefinition`
   * abstraction, for the same reason.
   */
  CHAT_STREAM: '/chat/stream',
  /**
   * Reads an uploaded CV into profile entries (JEF-461). Multipart, so it
   * cannot be a GraphQL mutation without raising the body limit for every
   * operation; the file is held in memory and never stored.
   */
  CV_IMPORT: '/profile/cv-import',
  /** Serves a document's file behind a short-lived signed link (JEF-51). */
  DOCUMENT_FILE: DOCUMENT_FILE_ROUTE.PATH,
  DIGEST_SEND: '/admin/digest/send',
  TRASH_PURGE: '/admin/trash/purge',
  /** Deletes accounts whose deletion grace period has run out (JEF-463). */
  ACCOUNT_PURGE: '/admin/accounts/purge',
  /** The payment provider's webhook (JEF-426). Authenticated by its signature, not a session. */
  BILLING_WEBHOOK: '/billing/webhook',
  REMINDERS_SEND: '/admin/reminders/send',
  PUSH_NOTIFICATIONS_SEND: '/admin/push-notifications/send',
  VAPID_PUBLIC_KEY: '/vapid-public-key',
  OAUTH_START: '/auth/oauth/:provider/start',
  OAUTH_CALLBACK: '/auth/oauth/:provider/callback',
  /** Where a tab-based extension login ends (Safari, JEF-386) — see EXTENSION_OAUTH_DONE_PAGE. */
  EXTENSION_OAUTH_DONE: '/auth/oauth/extension/done',
  /** Stand-in "provider" consent screen, registered only when OAUTH_PROVIDER_MODE=fake — see FakeOAuthProvider. */
  OAUTH_FAKE_CONSENT: FAKE_OAUTH.CONSENT_PATH,
  /**
   * Stand-in OpenAI-compatible /chat/completions endpoint, registered only
   * when LLM_PROVIDER_MODE=fake. Not a new provider type — a user (or an e2e
   * test) points the existing "Custom (OpenAI-compatible)" provider's own
   * base URL at this path, the same real, already-supported mechanism
   * self-hosted/OpenAI-compatible endpoints already use.
   */
  LLM_FAKE_COMPLETIONS: PLATFORM_LLM.FAKE_COMPLETIONS_PATH,
} as const;

/**
 * Names of the Cloud Scheduler-driven `/admin/*` jobs, as they appear in the
 * `job` field and the `job.<name>.completed` / `.failed` / `.misconfigured`
 * event names of each run's summary line (JEF-352).
 *
 * Snake case rather than the route path: the name is what dashboards and
 * alerts group on, so it should survive a route being moved.
 */
export const ADMIN_JOBS = {
  DIGEST: 'digest',
  TRASH_PURGE: 'trash_purge',
  ACCOUNT_PURGE: 'account_purge',
  REMINDERS: 'reminders',
  PUSH_NOTIFICATIONS: 'push_notifications',
} as const;

/**
 * Log event for a request a configured `/admin/*` route refused (JEF-356).
 * Rejection happens before `runScheduledJob`, so without this a scheduler
 * whose token stopped verifying leaves no line at all.
 */
export const CRON_AUTH_EVENTS = {
  REJECTED: 'cron.auth.rejected',
} as const;

/**
 * `/chat/stream` request bodies. Fastify's default is 1 MB, sized for file
 * uploads; a chat turn is one id and one message of at most
 * `CHAT.MAX_MESSAGE_CHARS` (64 KB leaves room for 4-byte characters and JSON
 * escaping), and an over-long body should be refused before it is parsed.
 */
export const CHAT_STREAM = {
  BODY_LIMIT_BYTES: 64 * 1024,
} as const;

/**
 * `POST /profile/cv-import` (JEF-461). There is no `bodyLimit` here on
 * purpose: Fastify applies it only to bodies it buffers, and a multipart
 * upload is streamed, so the multipart parser's per-file limit
 * (`CV_IMPORT.MAX_BYTES`) is what bounds it. A file over it is cut off and
 * answered with 413 without being held in memory.
 *
 * The header exists because the auth cookies are `SameSite=None` and a
 * multipart POST is a "simple" cross-site request: without it a page on
 * another origin could post a file with the visitor's cookie and spend their
 * AI key. A custom header forces a preflight, which `corsPlugin.ts` answers
 * only for the origins it lists.
 */
export const CV_IMPORT_UPLOAD = {
  REQUIRED_HEADER: 'x-trakwyn-upload',
  REQUIRED_HEADER_VALUE: 'cv-import',
  /** The form field the file is sent in; the route takes the first file whatever its name. */
  FIELD_NAME: 'file',
} as const;

/**
 * Process shutdown budget. Cloud Run SIGKILLs an instance 10 seconds after
 * SIGTERM; draining in-flight requests gets 8 of them so the telemetry flush
 * that follows (see gracefulShutdown.ts) still fits in the remainder.
 */
export const SHUTDOWN = {
  SERVER_CLOSE_TIMEOUT_MS: 8_000,
} as const;

/**
 * Ceiling used in place of an abuse limit's real one outside production
 * (JEF-400). Dev, CI e2e and the integration suites sign up dozens of users
 * from one IP in a single run; a production-sized limit would fail them for
 * a reason that has nothing to do with what they test.
 */
export const RATE_LIMIT_RELAXED_MAX_ATTEMPTS = 1_000_000;

/** Rate limits for auth endpoints prone to abuse (in-process, fixed-window). */
export const RATE_LIMIT = {
  PASSWORD_RESET_REQUEST: {
    MAX_ATTEMPTS: 5,
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  },
  TOTP_VERIFICATION: {
    MAX_ATTEMPTS: 5,
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  },
  // Mail a signed-in session can send its owner (JEF-463): step-up codes and "confirm deletion"
  // links, per account. Guesses at a code are held by TOTP_VERIFICATION's per-account budget.
  STEP_UP_CODE_SEND: { MAX_ATTEMPTS: 3, WINDOW_MS: 15 * 60 * 1000 },
  ACCOUNT_DELETION_REQUEST: { MAX_ATTEMPTS: 3, WINDOW_MS: 60 * 60 * 1000 },
  // Every login attempt, by email and by IP (JEF-401). A ceiling, not the
  // captcha trigger: it stops a script from trying passwords forever once it
  // has learned to skip the widget (the mobile mutations never show one).
  LOGIN: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  },
  // Failed logins only. Once an email or an IP has this many in the window,
  // the next web login must carry a solved captcha (JEF-401).
  LOGIN_FAILURE: {
    MAX_ATTEMPTS: 3,
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  },
  // JEF-400: sign-up is the one unauthenticated route that sends mail, so a
  // bot looping it spends the shared Brevo quota. Keyed by client IP, and by
  // email (JEF-401) so one address cannot be mailed in a loop either.
  REGISTER: {
    MAX_ATTEMPTS: 5,
    WINDOW_MS: 60 * 60 * 1000, // 1 hour
  },
  // The tighter budget for a sign-up that carried no captcha (the mobile
  // mutation), so it is not a cheap way around the web widget (JEF-401).
  REGISTER_WITHOUT_CAPTCHA: {
    MAX_ATTEMPTS: 3,
    WINDOW_MS: 60 * 60 * 1000, // 1 hour
  },
  // Per account: one verification mail is enough, a few retries are allowed.
  EMAIL_VERIFICATION_USER: {
    MAX_ATTEMPTS: 3,
    WINDOW_MS: 60 * 60 * 1000, // 1 hour
  },
  // Every verification mail the API sends, from any caller. Sized well under
  // Brevo's daily quota so a distributed abuser (many IPs, many addresses)
  // cannot starve password-reset and other transactional mail.
  EMAIL_VERIFICATION_GLOBAL: {
    MAX_ATTEMPTS: 100,
    WINDOW_MS: 24 * 60 * 60 * 1000, // 1 day
  },
  // Per client IP on the raw routes that sit outside the use-case limiters
  // (JEF-483). Sign-in redirects: a person starts a handful, a script that hammers
  // them is spending the provider's quota and the OAuth state signer.
  OAUTH_REDIRECT: {
    MAX_ATTEMPTS: 60,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  // A document view fetches the file once per iframe/img, and a shared office IP
  // opens many, so this is generous; it ends a loop, not a busy reader.
  DOCUMENT_FILE: {
    MAX_ATTEMPTS: 300,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  // Hosted AI calls per user (JEF-449), across every feature: a scripted loop
  // on the platform's key costs real money, unlike one on the user's own.
  HOSTED_AI: {
    MAX_ATTEMPTS: 10,
    WINDOW_MS: 60 * 1000, // 1 minute
  },
  CHAT_MESSAGE: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  // Thumbs up/down on AI output (JEF-547): a discrete tap, far cheaper than a chat turn.
  AI_FEEDBACK: {
    MAX_ATTEMPTS: 60,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  UPDATE_PASSWORD: {
    MAX_ATTEMPTS: 5,
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  },
  REQUEST_EMAIL_CHANGE: {
    MAX_ATTEMPTS: 3,
    WINDOW_MS: 60 * 60 * 1000, // 1 hour
  },
  REQUEST_ADD_BACKUP_EMAIL: {
    MAX_ATTEMPTS: 3,
    WINDOW_MS: 60 * 60 * 1000, // 1 hour
  },
  REMOVE_BACKUP_EMAIL: {
    MAX_ATTEMPTS: 3,
    WINDOW_MS: 60 * 60 * 1000, // 1 hour
  },
  BACKUP_EMAIL_RECOVERY: {
    MAX_ATTEMPTS: 5,
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  },
  MCP_OAUTH_REGISTRATION: {
    MAX_ATTEMPTS: 10,
    WINDOW_MS: 15 * 60 * 1000,
  },
  MCP_OAUTH_AUTHORIZATION: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000,
  },
  MCP_OAUTH_TOKEN: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000,
  },
  MCP_OAUTH_REVOCATION: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000,
  },
  // MCP `tools/call`, per credential (JEF-465). An agent stuck in a loop, or
  // steered by injected instructions, would otherwise write without bound with
  // a full-access token. Reads are cheap and an agent legitimately fans out
  // (list, then get each row), so 300 in 5 minutes is one call a second. Writes
  // change the user's data, so they get a fifth of that: 60 in 5 minutes is
  // well above a person-paced session and still ends a runaway loop in a
  // minute. The two budgets are separate, so a loop of reads never blocks a
  // write.
  MCP_TOOL_CALL_READ: {
    MAX_ATTEMPTS: 300,
    WINDOW_MS: 5 * 60 * 1000,
  },
  MCP_TOOL_CALL_WRITE: {
    MAX_ATTEMPTS: 60,
    WINDOW_MS: 5 * 60 * 1000,
  },
  // Single-shot AI mutations (cover letter / JD parsing / resume match) — more
  // generous than CHAT_MESSAGE since each is a discrete action rather than a
  // back-and-forth conversation. BYOK means this only ever burns the calling
  // user's own provider quota, so severity is about abuse/bug containment
  // (a buggy client looping the mutation), not shared-resource protection.
  GENERATE_COVER_LETTER: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  // Lower than the others: a resume is a bigger completion (2048 tokens) and
  // regenerating it repeatedly is rarely what someone means to do.
  GENERATE_RESUME: {
    MAX_ATTEMPTS: 10,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  PARSE_JOB_DESCRIPTION: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  /** CV import (JEF-461): a parse reads a whole document and uses the user's own AI key. */
  PARSE_CV: {
    MAX_ATTEMPTS: 10,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  COMPUTE_RESUME_MATCH_SCORE: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  /** Reading a posting's requirements (JEF-593). Counted only when a model is called, not on a saved list. */
  EXTRACT_POSTING_REQUIREMENTS: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  COMPUTE_RESUME_ATS_SCORE: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  GENERATE_COMPANY_BRIEFING: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  // Genuine shared-resource protection, unlike the BYOK limits around it:
  // each search is paid for by Trakwyn (JEF-538). Counted per user per day.
  COMPANY_WEB_SEARCH: {
    MAX_ATTEMPTS: 30,
    WINDOW_MS: 24 * 60 * 60 * 1000, // 1 day
  },
  GENERATE_MOCK_QUESTIONS: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  GENERATE_MOCK_ANSWER: {
    MAX_ATTEMPTS: 30,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  /** Polish a resume or cover letter the user wrote (JEF-506). */
  POLISH_DOCUMENT_DRAFT: {
    MAX_ATTEMPTS: 20,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  GENERATE_MOCK_TALKING_POINTS: {
    MAX_ATTEMPTS: 30,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
  // Tighter than the other BYOK actions above (JEF-247): a "Test" click is a
  // single cheap ping, not a natural conversational/generation flow, and
  // this is the one BYOK mutation that can be driven with an arbitrary,
  // not-yet-saved key value — worth a lower ceiling against someone using it
  // to hammer third-party API keys through our backend.
  TEST_LLM_API_KEY: {
    MAX_ATTEMPTS: 10,
    WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  },
} as const;

/** OAuth provider names (mirrors the `OAuthProviderName` domain union). */
export const OAUTH_PROVIDER = {
  GOOGLE: 'google',
  GITHUB: 'github',
} as const;

/**
 * Which client started an OAuth login (JEF-275) — carried in the redirect
 * cookie set at `/start`, not the signed `state`, so it survives every
 * failure branch of `/callback`, including ones that never get far enough to
 * verify `state` at all.
 */
export const OAUTH_PLATFORM = {
  WEB: 'web',
  MOBILE: 'mobile',
  /** The Trakwyn Clipper browser extension (JEF-383). */
  EXTENSION: 'extension',
  /**
   * The Clipper in a browser without `identity.launchWebAuthFlow` (Safari,
   * JEF-386; Firefox, JEF-423). It signs in in a tab and watches for ROUTES.EXTENSION_OAUTH_DONE
   * on this API's origin, so there is no extension ID to allowlist.
   */
  EXTENSION_TAB: 'extension-tab',
} as const;

/**
 * Origin schemes of the Trakwyn Clipper's pages (JEF-746). Chrome's host is the
 * extension ID, so it is matched exactly against `EXTENSION_OAUTH_IDS`.
 * Safari (JEF-386) and Firefox (JEF-423) use a per-install UUID as the host,
 * so for those two the scheme is all there is to match. That is safe only
 * because the origin guard refuses a cookie-authenticated write from any
 * origin off the allowlist, and the Clipper signs in with Bearer tokens.
 */
export const EXTENSION_ORIGIN_SCHEME = {
  CHROME: 'chrome-extension://',
  SAFARI: 'safari-web-extension://',
  FIREFOX: 'moz-extension://',
} as const;

/** Every Clipper origin scheme, for telling the Clipper apart from other clients. */
export const EXTENSION_ORIGIN_SCHEMES: readonly string[] = Object.values(EXTENSION_ORIGIN_SCHEME);

/** Methods that cannot change state, so the origin guard lets them through. */
export const ORIGIN_GUARD_SAFE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Body of the 403 the origin guard answers with. */
export const ORIGIN_GUARD_ERROR = { error: 'forbidden_origin' } as const;

/**
 * How long a browser may reuse a CORS preflight answer, in seconds (JEF-536).
 * The web app is cross-origin to the API, so without it nearly every GraphQL
 * POST is preceded by an OPTIONS round trip. 7200 is the most Chrome honours
 * (Firefox allows a day, but a tightened `CORS_ORIGIN` would then take that
 * long to reach browsers that cached the old answer).
 */
export const CORS_PREFLIGHT_MAX_AGE_S = 7200;

/**
 * The page a tab-based extension login lands on (JEF-386). The extension
 * reads the handoff code from its URL and closes the tab, so the page is only
 * seen if that fails. It is static: nothing from the query is echoed back.
 */
export const EXTENSION_OAUTH_DONE_PAGE = {
  HTML:
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Trakwyn Clipper</title>' +
    '<style>' +
    'body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px;box-sizing:border-box;background:#fafaf9;color:#1c1917;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center}' +
    'p{margin:0;font-size:16px;line-height:1.5;color:#57534e}' +
    '@media(prefers-color-scheme:dark){body{background:#1c1917;color:#fafaf9}p{color:#d6d3d1}}' +
    '</style></head>' +
    '<body>' +
    // The favicon, inline: the CSP allows no images, and nothing is fetched.
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" role="img" aria-label="Trakwyn">' +
    '<rect width="48" height="48" rx="10" fill="#1D4ED8"/>' +
    '<path d="M11.5 13 L23.5 24 L11.5 35" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.55"/>' +
    '<path d="M24.5 13 L36.5 24 L24.5 35" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>' +
    '<p>You can close this tab and return to the Trakwyn Clipper.</p></body></html>',
  HEADERS: {
    'content-type': 'text/html; charset=utf-8',
    // The URL carries a handoff code: keep it out of caches and referrers.
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
  },
} as const;

/**
 * Where the API sends a mobile OAuth login when it's done — the app's own
 * custom URL scheme (`app.json`'s `scheme`), handled by expo-router's linking
 * config rather than a web route. Fixed regardless of environment: it names
 * the installed app, not a server.
 */
export const MOBILE_OAUTH_CALLBACK = 'trakwyn://oauth-callback';

/**
 * Cookie `maxAge` values, in seconds — the lifetime of the token each cookie
 * carries, so the cookie expires exactly when its token does.
 */
export const COOKIE_MAX_AGE_S = TOKEN_LIFETIME_S;

/** MCP OAuth endpoint paths, registered by `http/routes/mcpOAuth.routes.ts`. */
export const MCP_OAUTH_ROUTES = {
  PROTECTED_RESOURCE_METADATA: '/.well-known/oauth-protected-resource',
  AUTHORIZATION_SERVER_METADATA: '/.well-known/oauth-authorization-server',
  AUTHORIZE: '/oauth/authorize',
  AUTHORIZE_APPROVE: '/oauth/authorize/approve',
  REGISTER: '/oauth/register',
  TOKEN: '/oauth/token',
  REVOKE: '/oauth/revoke',
} as const;

/** The Clipper's version header, lowercased as Node has it (JEF-473); `fetch` cannot set `User-Agent`. */
export const CLIENT_HEADER = 'x-trakwyn-client';

/** The `code` Mercurius gives the error it throws for a document that fails validation (JEF-472). */
export const GRAPHQL_VALIDATION_ERROR_CODE = 'MER_ERR_GQL_VALIDATION';
