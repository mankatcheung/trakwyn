// iOS Simulator and Android Emulator can both reach the host machine's own
// localhost, but a physical device on the same network cannot — point
// EXPO_PUBLIC_API_URL at the machine's LAN IP (e.g. http://192.168.1.20:3001/graphql)
// when testing on a real device.
export const DEFAULT_API_URL = 'http://localhost:3001/graphql';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL;

/** Sibling of the GraphQL endpoint for the chat streaming SSE route (mirrors apps/web's CHAT_STREAM_URL) — not itself a GraphQL endpoint. */
export const CHAT_STREAM_URL = API_URL.replace(/\/graphql$/, '/chat/stream');

/** The API's own origin, with no path — used to build the OAuth start URL (apps/api's /auth/oauth/:provider/start). */
export const API_ORIGIN = API_URL.replace(/\/graphql$/, '');

/** The web app's own origin — used to open the Privacy Policy, Terms of Service, and Accessibility pages, which only exist on web (apps/web/src/routes/{privacy,terms,accessibility}.tsx). */
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:3000';

/**
 * The app's own custom URL scheme (app.json's `scheme`), matching
 * apps/api's `MOBILE_OAUTH_CALLBACK` — where the OAuth callback redirects
 * once a mobile login finishes.
 */
export const OAUTH_MOBILE_CALLBACK_URL = 'trakwyn://oauth-callback';

/**
 * Longest chat message the API accepts (`CHAT.MAX_MESSAGE_CHARS` in
 * apps/api). Mirrored so the composer stops at the limit rather than
 * letting the user learn it from a 400.
 */
export const CHAT_MESSAGE_MAX_CHARS = 8000;

/**
 * How long the app must sit in the background before coming back resets it to
 * the dashboard tab (JEF-750). A shorter trip away keeps the user's place.
 */
export const RESUME_RESET_AFTER_MS = 30 * 60 * 1000;

/** The chat composer grows with its content up to this many lines, then scrolls (JEF-481). */
export const CHAT_INPUT_MAX_LINES = 10;

/** The action needs a plan the user is not on; for an AI call, Trakwyn AI is Pro-only (JEF-451). */
export const PLAN_REQUIRED = 'PLAN_REQUIRED';

export const ERROR_CODES = {
  UNAUTHORIZED: 'UNAUTHORIZED',
  VALIDATION: 'VALIDATION',
  RATE_LIMITED: 'RATE_LIMITED',
  /** A TOTP-enabled account's session is too old for a sensitive change; the API wants a fresh reauthentication first (JEF-44). */
  STEP_UP_REQUIRED: 'STEP_UP_REQUIRED',
  /** Client-side only: the request never reached the server. */
  NETWORK_ERROR: 'NETWORK_ERROR',
  /** This month's hosted AI credits are spent (JEF-447); the app offers an upgrade or the user's own key (JEF-451). */
  AI_CREDITS_EXHAUSTED: 'AI_CREDITS_EXHAUSTED',
  /** The action needs a verified email address. */
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  /** Hosted AI could not answer right now. The API does not send this yet; the app is ready for it (JEF-451). */
  AI_TEMPORARILY_UNAVAILABLE: 'AI_TEMPORARILY_UNAVAILABLE',
} as const;

/**
 * An access token this close to its `exp` is refreshed before being used
 * rather than after the API rejects it — wide enough to absorb clock skew
 * and the request's own travel time.
 */
export const ACCESS_TOKEN_REFRESH_LEEWAY_S = 30;

/**
 * How long a cold start waits for a proactive refresh of the restored (and
 * by then almost always expired) access token before showing the app anyway.
 * Bounded so a flaky network delays launch by at most this much; past it the
 * first queries simply 401 and join the same in-flight refresh.
 */
export const RESTORE_REFRESH_WAIT_MS = 3000;

/**
 * How long a GraphQL request may go unanswered before it is abandoned as a
 * network failure (JEF-367). Without a limit a request on a dead connection
 * waits for the OS to give up, which is often a minute or more. Generous
 * enough for the slowest legitimate call on a poor cellular link.
 */
export const GQL_REQUEST_TIMEOUT_MS = 20_000;

/**
 * Error and crash reporting (JEF-349). Unset in development and CI, which
 * leaves the SDK unstarted and every capture a no-op — the intended state,
 * not a broken config. Set for a real build via EAS environment variables.
 */
export const POSTHOG_API_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '';

/**
 * PostHog's EU ingestion host, used when `EXPO_PUBLIC_POSTHOG_HOST` is
 * unset. EU Cloud rather than US, matching apps/web.
 */
export const POSTHOG_EU_HOST = 'https://eu.i.posthog.com';

export const POSTHOG_HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST;

/**
 * JS hang detection (JEF-369). The watchdog ticks every
 * `HANG_WATCHDOG_INTERVAL_MS`; a tick that arrives late means the JS thread
 * was busy for the difference. A delay of `HANG_BREADCRUMB_MS` or more is
 * left as a breadcrumb (a janky frame is worth knowing about before a
 * crash), and one of `APP_HANG_THRESHOLD_MS` or more is reported as an
 * `app_hang` exception — long enough that the user saw a frozen screen.
 */
export const HANG_WATCHDOG_INTERVAL_MS = 500;
export const HANG_BREADCRUMB_MS = 500;
export const APP_HANG_THRESHOLD_MS = 2000;

/**
 * A tick later than this is read as the process having been suspended, not
 * a hang: the backgrounding event can fail to reach JS before the OS
 * freezes it, leaving the timer running across the suspension. No user
 * waits out a minute-long frozen screen, so nothing real is lost.
 */
export const HANG_MAX_PLAUSIBLE_MS = 60_000;
