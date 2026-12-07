import type { Plan } from '#src/domain/plan/Plan.js';
import type { AiSource } from '#src/domain/user/AiSource.js';
import type { OnboardingGoal } from '#src/domain/user/OnboardingGoal.js';

/**
 * Application-policy constants: the rules the use-case layer enforces.
 *
 * Everything here is a business decision — how long a token stays valid, how
 * many applications a user may hold, how much job-description text is worth
 * sending to a model. None of it names a transport, a cookie, a route, or a
 * vendor endpoint; those belong to `http/constants.ts` and
 * `infrastructure/config/constants.ts` respectively, which may import this
 * file but never the other way round.
 *
 * Split out of the former root-level `src/constants.ts` (JEF-253), which mixed
 * all three concerns in one module that 23% of the package imported.
 */

/**
 * Access- and refresh-token lifetimes, in seconds. The source of truth for
 * how long a session lives.
 *
 * `http/constants.ts` re-exports this as `COOKIE_MAX_AGE_S` for the cookies
 * that carry the tokens, and `SESSION`/`SESSION_BLOCKLIST` derive their own
 * windows from it — so the lifetime is stated once and every consumer follows
 * it, rather than each restating 15 minutes and 7 days.
 */
export const TOKEN_LIFETIME_S = {
  ACCESS_TOKEN: 15 * 60, // 15 minutes
  REFRESH_TOKEN: 7 * 24 * 60 * 60, // 7 days
} as const;

/** JWT sign expiry strings (jsonwebtoken format). */
export const JWT_EXPIRY = {
  ACCESS: '15m',
  REFRESH: '7d',
} as const;

/** Session (device/refresh-token tracking) settings. */
export const SESSION = {
  /** How long a session stays active without a refresh, in milliseconds — mirrors the refresh JWT's lifetime and slides forward on each refresh. */
  TTL_MS: TOKEN_LIFETIME_S.REFRESH_TOKEN * 1000,
  /** Longest a session may live from `createdAt`, however often it is refreshed. The sliding `TTL_MS` alone lets a refresh token that keeps being used (or stolen and kept alive) last forever. */
  ABSOLUTE_TTL_MS: 90 * 24 * 60 * 60 * 1000,
  /** Window after a rotation in which the just-superseded refresh token is still accepted, to absorb benign concurrent-tab refresh races without flagging them as reuse. */
  ROTATION_GRACE_MS: 10 * 1000,
} as const;

/**
 * Step-up re-authentication settings (JEF-44). `authTime` — the epoch-ms of a
 * session's last full authentication (login or step-up reauth) — is carried
 * through the JWT and preserved across refreshes. For 2FA-enabled accounts,
 * sensitive account changes (email/password change) require `authTime` to
 * be within this window, or a fresh TOTP step-up via the `reauthenticate`
 * mutation. Non-2FA accounts already re-verify their password inline on
 * every such mutation, so freshness adds no extra check for them. Account
 * deletion requires a fresh session from everyone (JEF-463), which an
 * account with no password gets through an OAuth or emailed-code step-up.
 */
export const REAUTH = {
  FRESHNESS_WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  /**
   * How recently a provider must have authenticated the user for an OAuth
   * step-up to count (JEF-463). The provider is asked for a fresh sign-in
   * (`max_age=0`); this bounds clock skew and a slow consent screen.
   */
  OIDC_MAX_AUTH_AGE_MS: 5 * 60 * 1000, // 5 minutes
} as const;

/** The 6-digit code an account with no password steps up with (JEF-463). */
export const STEP_UP_CODE = {
  DIGITS: 6,
  TTL_MS: 10 * 60 * 1000, // 10 minutes
} as const;

/** Account deletion (JEF-463): an emailed confirmation, then a grace period before the purge. */
export const ACCOUNT_DELETION = {
  /** Number of random bytes hex-encoded into a confirm or cancel link's token. */
  RANDOM_BYTES: 32,
  /** How long the "confirm deletion" link stays valid. */
  CONFIRM_TTL_MS: 30 * 60 * 1000, // 30 minutes
  /**
   * Days between confirming and the purge. GDPR Art. 12(3) allows a month to
   * act on erasure; 14 days leaves room for a failed purge run to be retried.
   */
  GRACE_PERIOD_DAYS: 14,
  /** A scheduled account still present this long after its date is reported as overdue. */
  OVERDUE_AFTER_MS: 3 * 24 * 60 * 60 * 1000, // 3 days
  /** The log event an alert watches for (infra/axiom). Renaming it means updating the monitor. */
  OVERDUE_EVENT: 'account_purge.overdue',
} as const;

/** API-token (`trakwyn_...`) settings. */
export const API_TOKEN = {
  PREFIX: 'trakwyn_',
  /** Number of random bytes hex-encoded into the token body. */
  RANDOM_BYTES: 24,
} as const;

/** Read-only share-link (`jfsl_...`) settings — see ShareLink domain entity. */
export const SHARE_LINK = {
  PREFIX: 'jfsl_',
  /** Number of random bytes hex-encoded into the token body. */
  RANDOM_BYTES: 24,
} as const;

/** Password-reset token settings. */
export const PASSWORD_RESET_TOKEN = {
  /** Number of random bytes hex-encoded into the token body. */
  RANDOM_BYTES: 32,
  /** How long a reset link stays valid, in milliseconds. */
  TTL_MS: 60 * 60 * 1000, // 1 hour
} as const;

/** bcrypt cost factor for password hashes (JEF-534). Raising it only affects new hashes. */
export const PASSWORD_HASH_COST = 12;

/** Minimum length enforced server-side for any newly-set password. */
export const PASSWORD_MIN_LENGTH = 8;

/** API-token scopes (mirrors the `ApiTokenScope` domain union). */
export const API_TOKEN_SCOPE = {
  FULL: 'full',
  READ: 'read',
} as const;

/** Backup/recovery codes issued alongside TOTP enrollment. */
export const TOTP_BACKUP_CODES = {
  /** How many single-use codes to generate at enrollment. */
  COUNT: 10,
  /** Number of random bytes hex-encoded into each code (16 hex chars). */
  RANDOM_BYTES: 8,
} as const;

/** Email-verification token settings. */
export const EMAIL_VERIFICATION_TOKEN = {
  /** Number of random bytes hex-encoded into the token body. */
  RANDOM_BYTES: 32,
  /** How long a verification link stays valid, in milliseconds. */
  TTL_MS: 24 * 60 * 60 * 1000, // 24 hours
} as const;

/** Backup email verification token settings. */
export const BACKUP_EMAIL_VERIFICATION_TOKEN = {
  /** Number of random bytes hex-encoded into the token body. */
  RANDOM_BYTES: 32,
  /** How long a verification link stays valid, in milliseconds. */
  TTL_MS: 24 * 60 * 60 * 1000, // 24 hours
} as const;

/** `LLM_PROVIDER` values. */
export const LLM_PROVIDER = {
  OPENAI: 'openai',
  ANTHROPIC: 'anthropic',
  GOOGLEAI: 'googleai',
  OPENROUTER: 'openrouter',
  MISTRAL: 'mistral',
  GROQ: 'groq',
  XAI: 'xai',
  DEEPSEEK: 'deepseek',
  NVIDIA: 'nvidia',
  CUSTOM: 'custom',
} as const;

/**
 * The product feature behind an LLM call (JEF-444). Every real AI call site
 * names one when it resolves a provider, so each `LlmUsageEvent` says what the
 * tokens were spent on. `parseCv` and `talkingPoints` are not in the ticket's
 * list: they call the factory too, and a required tag leaves no call untagged.
 */
export const AI_FEATURE = {
  PARSE_JOB_DESCRIPTION: 'parseJobDescription',
  RESUME_MATCH: 'resumeMatch',
  COMPANY_BRIEFING: 'companyBriefing',
  COVER_LETTER: 'coverLetter',
  RESUME: 'resume',
  MOCK_QUESTIONS: 'mockQuestions',
  MOCK_ANSWER: 'mockAnswer',
  TALKING_POINTS: 'talkingPoints',
  PARSE_CV: 'parseCv',
  CHAT: 'chat',
  KEY_TEST: 'keyTest',
  POLISH_DRAFT: 'polishDraft',
  POSTING_REQUIREMENTS: 'postingRequirements',
} as const;

export type AiFeature = (typeof AI_FEATURE)[keyof typeof AI_FEATURE];

/** Who paid for an LLM call: the user's own key, or the platform's (Hosted AI, JEF-446). */
export const LLM_USAGE_SOURCE = {
  BYOK: 'byok',
  PLATFORM: 'platform',
} as const;

/**
 * Which key a user's AI calls run on (JEF-446). `auto` uses the user's own key
 * when one is set and Trakwyn AI otherwise; `trakwyn` always uses the
 * platform's; `own` never does.
 */
export const AI_SOURCE = {
  AUTO: 'auto',
  TRAKWYN: 'trakwyn',
  OWN: 'own',
} as const satisfies Record<string, AiSource>;

export const AI_SOURCES: readonly AiSource[] = Object.values(AI_SOURCE);

/**
 * `User.aiProviderOrder` (JEF-503): the providers a user's AI calls try, first to
 * last. Each entry is `TRAKWYN` (the platform's key) or the id of one of the
 * user's own keys, so the list needs no second field to say which is which.
 */
export const AI_PROVIDER_ORDER = {
  TRAKWYN: 'trakwyn',
} as const;

export type LlmUsageSource = (typeof LLM_USAGE_SOURCE)[keyof typeof LLM_USAGE_SOURCE];

/**
 * Feedback on AI output (JEF-547). One row per user per output, holding which
 * model and prompt version wrote it and never the text. The reasons are a
 * fixed list on purpose: free text would carry the user's own content.
 */
export const AI_FEEDBACK_RATING = {
  UP: 'up',
  DOWN: 'down',
} as const;

export type AiFeedbackRating = (typeof AI_FEEDBACK_RATING)[keyof typeof AI_FEEDBACK_RATING];

export const AI_FEEDBACK_REASON = {
  WRONG_OR_MADE_UP: 'wrong_or_made_up',
  IGNORED_MY_REQUEST: 'ignored_my_request',
  UNSAFE_OR_INAPPROPRIATE: 'unsafe_or_inappropriate',
  NOT_USEFUL: 'not_useful',
  OTHER: 'other',
} as const;

export type AiFeedbackReason = (typeof AI_FEEDBACK_REASON)[keyof typeof AI_FEEDBACK_REASON];

/** What a rating is attached to: an assistant chat message, or a generated resume or cover letter draft. */
export const AI_FEEDBACK_TARGET = {
  CHAT_MESSAGE: 'chat_message',
  DOCUMENT_DRAFT: 'document_draft',
} as const;

export type AiFeedbackTarget = (typeof AI_FEEDBACK_TARGET)[keyof typeof AI_FEEDBACK_TARGET];

/**
 * Hosted AI credits (JEF-447). A call on the platform's key costs the weight
 * of its feature; a call on the user's own key costs nothing. A chat turn is
 * one resolve, so it is one charge however many tools the model calls.
 * `keyTest` is 0 because it only ever tests the user's own key.
 */
export const AI_CREDITS = {
  WEIGHTS: {
    parseJobDescription: 1,
    resumeMatch: 1,
    companyBriefing: 1,
    coverLetter: 2,
    resume: 3,
    mockQuestions: 1,
    mockAnswer: 1,
    talkingPoints: 1,
    parseCv: 1,
    chat: 1,
    keyTest: 0,
    polishDraft: 1,
    // Once per version of a posting, however many resumes are written from it (JEF-593).
    postingRequirements: 1,
  } as const satisfies Record<AiFeature, number>,
  /** Extra credits a new account has for its first `WELCOME_DAYS`, on top of the plan's monthly size. A plan with no credits gets none. */
  WELCOME_BONUS: 20,
  WELCOME_DAYS: 14,
} as const;

/**
 * Guards on hosted AI spend (JEF-449). The budget is the platform's whole
 * spend for one UTC day, in micro-USD (1 000 000 = 1 USD), across every user.
 * `HOSTED_AI_DAILY_BUDGET_USD` overrides it.
 */
export const HOSTED_AI = {
  DAILY_BUDGET_MICROS: 10_000_000,
  MICROS_PER_USD: 1_000_000,
} as const;

/**
 * Which model tier a hosted call runs on (JEF-448). `lite` is the cheap model
 * every feature works on. `mid` is the dearer model, and no feature uses it:
 * JEF-557 measured it inventing about three times as many resume and cover
 * letter claims as `lite` (three eval runs), so Pro's writing stays on `lite`
 * until a model earns `mid`. It was meant for the writing a Pro
 * user keeps. Tiers name a class, never a model: the ids live in
 * `PLATFORM_LLM.MODELS`.
 */
export const AI_MODEL_TIER = {
  free: { default: 'lite' },
  pro: { default: 'lite', coverLetter: 'lite', resume: 'lite' },
} as const satisfies Record<
  Plan,
  { default: AiModelTier } & Partial<Record<AiFeature, AiModelTier>>
>;

export type AiModelTier = 'lite' | 'mid';

/**
 * The most platform spend one user may cause in a UTC month, in micro-USD
 * (JEF-448). Only a Pro user past their credits is held to it; Free is bounded
 * by its credits and has none (`null`).
 */
export const AI_COST_CEILING_MICROS = {
  free: null,
  pro: 1_500_000,
} as const satisfies Record<Plan, number | null>;

/** LLM provider API URLs, default models, and other per-provider settings. */
export const LLM = {
  OPENAI_API_URL: 'https://api.openai.com/v1/chat/completions',
  /**
   * OpenAI's cost-tier model per its current model list (F11, checked
   * 2026-09-06); `gpt-4o-mini` is no longer listed there. OpenRouter keeps
   * its own id below until its catalogue is confirmed.
   */
  OPENAI_DEFAULT_MODEL: 'gpt-5.6-luna',
  ANTHROPIC_API_URL: 'https://api.anthropic.com/v1/messages',
  /**
   * Haiku 4.5 (T4). Haiku 3.5 was cheaper per token than it looked: its
   * prompt cache needs a 2 048-token prefix and the chat's tools + system
   * block sits right at that floor, so the `cache_control` marker was often
   * a no-op. Users who pinned a model on their key are unaffected.
   */
  ANTHROPIC_DEFAULT_MODEL: 'claude-haiku-4-5',
  ANTHROPIC_VERSION: '2023-06-01',
  GOOGLEAI_API_URL: 'https://generativelanguage.googleapis.com/v1beta/models',
  /** 2.5 Flash (T4): the first Flash tier eligible for Gemini's implicit prompt caching — 2.0 was not, whatever the request did. */
  GOOGLEAI_DEFAULT_MODEL: 'gemini-2.5-flash',
  OPENROUTER_API_URL: 'https://openrouter.ai/api/v1/chat/completions',
  OPENROUTER_DEFAULT_MODEL: 'openai/gpt-4o-mini',
  MISTRAL_API_URL: 'https://api.mistral.ai/v1/chat/completions',
  MISTRAL_DEFAULT_MODEL: 'mistral-small-latest',
  GROQ_API_URL: 'https://api.groq.com/openai/v1/chat/completions',
  GROQ_DEFAULT_MODEL: 'llama-3.3-70b-versatile',
  XAI_API_URL: 'https://api.x.ai/v1/chat/completions',
  /** xAI's cheapest general-purpose Grok per its model list (F11, checked 2026-09-06); `grok-2-latest` is gone from it. */
  XAI_DEFAULT_MODEL: 'grok-4.3',
  DEEPSEEK_API_URL: 'https://api.deepseek.com/chat/completions',
  DEEPSEEK_DEFAULT_MODEL: 'deepseek-chat',
  NVIDIA_API_URL: 'https://integrate.api.nvidia.com/v1/chat/completions',
  NVIDIA_DEFAULT_MODEL: 'meta/llama-3.1-8b-instruct',
  /** Output-token budget applied when a caller doesn't specify one. */
  DEFAULT_MAX_TOKENS: 512,
  /**
   * Output-token budget for `TestLlmApiKeyUseCase`'s "does this key work"
   * ping (JEF-247) — a cheap `complete()` call just needs to confirm the
   * request succeeds, not produce a usable reply.
   */
  TEST_API_KEY_MAX_TOKENS: 5,
  /**
   * Hard ceiling on requested output tokens (JEF-126), enforced by every
   * provider regardless of what a caller asks for — clamps `maxTokens`
   * before it reaches the LLM API, so a bug or a future call site that
   * passes an unreasonably large value can't run up cost via unbounded
   * output length. Comfortably above the largest current explicit request
   * (GenerateCoverLetterUseCase's 1024).
   */
  MAX_OUTPUT_TOKENS_CAP: 2048,
  /** Per-attempt request timeout for non-streaming provider fetches, in milliseconds (JEF-110). */
  REQUEST_TIMEOUT_MS: 45_000,
  /**
   * Idle timeout for streaming provider fetches, in milliseconds (JEF-239
   * follow-up) — resets on every chunk received (see
   * `createIdleAbortController`), so it only fires when bytes actually stop
   * arriving, not from total stream duration. A fixed-duration timeout like
   * `REQUEST_TIMEOUT_MS` would otherwise abort a healthy, actively-streaming
   * reply that simply takes longer than one request "should." Kept equal to
   * `REQUEST_TIMEOUT_MS` since it represents the same "how long is too long
   * to hear nothing" tolerance, just measured between chunks instead of once
   * for the whole call.
   */
  STREAM_IDLE_TIMEOUT_MS: 45_000,
  /** Extra attempts after the first for transient (network / 5xx) failures — 4xx responses never retry, except a 429 that names a short Retry-After (below). */
  MAX_RETRIES: 2,
  /**
   * A 429 or 503 whose `Retry-After` is at most this long is waited out and
   * retried within the same attempt budget (F7); a longer one — or a 429
   * with no header — is returned to the caller as before. Bounded so a
   * request never sits on a provider's "try again in an hour".
   */
  RETRY_AFTER_MAX_MS: 5_000,
  /** Base delay before a retry, in milliseconds; doubles each attempt (300ms, 600ms, ...). */
  RETRY_BACKOFF_BASE_MS: 300,
} as const;

/**
 * Cache-key builders. Centralising the prefixes keeps the read paths and the
 * invalidation paths in lock-step.
 */
/** Deleted applications sit in Trash this long before the purge job removes them. */
export const TRASH = {
  RETENTION_MS: 30 * 24 * 60 * 60 * 1000,
} as const;

/** Background-job and business-rule durations, in milliseconds. */
export const DURATIONS_MS = {
  DAY: 24 * 60 * 60 * 1000,
  WEEK: 7 * 24 * 60 * 60 * 1000, // weekly-digest window — 7 days
} as const;

/** Reminder-eligibility windows, in milliseconds (used by the application-repository query). */
export const REMINDER_WINDOW_MS = {
  DUE_WITHIN: 24 * 60 * 60 * 1000, // send when followUpAt is within 24h
  RESEND_AFTER: 23 * 60 * 60 * 1000, // don't resend within 23h
} as const;

/** Weekly-digest resend-guard window, in milliseconds. */
export const DIGEST_WINDOW_MS = {
  /** Don't resend the digest if the last send was within this window (digest cadence is 7 days). */
  RESEND_AFTER: 6 * 24 * 60 * 60 * 1000, // 6 days
  DAILY_RESEND_AFTER: 23 * 60 * 60 * 1000, // 23 hours
} as const;

export const DIGEST_FREQUENCY = {
  DAILY: 'daily',
  WEEKLY: 'weekly',
  OFF: 'off',
} as const;

/** Default field values applied when the caller omits them. */
export const DEFAULTS = {
  APPLICATION_STATUS: 'draft',
  DOCUMENT_TYPE: 'other',
  INTERVIEW_TYPE: 'other',
  INTERVIEW_OUTCOME: 'pending',
  API_TOKEN_SCOPE: API_TOKEN_SCOPE.FULL,
} as const;

/** Account security activity log settings. */
export const LOGIN_HISTORY = {
  /** Max number of recent login events surfaced to the user. */
  LIMIT: 20,
} as const;

/** Unified security activity feed (logins + password/email/2FA/session events). */
export const SECURITY_ACTIVITY = {
  /**
   * Max number of items in the merged feed, and the per-source fetch limit
   * (each source is fetched up to this many, then merged/sorted/truncated,
   * so the most recent N overall are never missed even if one source
   * dominates recent activity).
   */
  LIMIT: 20,
} as const;

/** Limits for bulk-write mutations (e.g. bulk update/delete applications). */
export const BULK_ACTIONS = {
  /** Max number of IDs accepted in a single bulk mutation call. */
  MAX_IDS: 200,
} as const;

export const BOARD = {
  /**
   * Max cards accepted in one kanban column reorder. Deliberately not
   * BULK_ACTIONS.MAX_IDS: that caps how much a user may act on at once,
   * whereas this caps a column the user did not choose the size of. A drag
   * refused because the column grew past a bulk-action limit would be a dead
   * end with nothing the user could do about it.
   */
  MAX_REORDER_IDS: 500,
} as const;

/** Notification types (mirrors the Notification.type Drizzle enum) — drives which icon the inbox shows. */
export const NOTIFICATION_TYPE = {
  INTERVIEW_REMINDER: 'interview_reminder',
  FOLLOW_UP_REMINDER: 'follow_up_reminder',
  SECURITY_ALERT: 'security_alert',
} as const;

export const DOCUMENT_TYPE = {
  RESUME: 'resume',
  COVER_LETTER: 'cover_letter',
  PORTFOLIO: 'portfolio',
  OTHER: 'other',
} as const;

/** Complete JSON-LD on a fetched page is used as the parse result, with no model call (JEF-450). */
export const JOB_POSTING_STRUCTURED = {
  /** A JSON-LD description shorter than this is a teaser, so the model still runs (with the fields as hints). */
  MIN_DESCRIPTION_CHARS: 200,
} as const;

/**
 * Character-truncation limits for job-description-derived content
 * interpolated into LLM prompts. Named here instead of scattered ad hoc
 * `.slice(N)` calls so token-budget decisions are visible in one place. These
 * are also exactly the fields wrapped with `wrapUntrustedContent` (see
 * JEF-112) — this content originates from an external job posting page or a
 * user paste of one, not from the requesting user's own account data.
 */
export const AI_PROMPT_INPUT = {
  /** The user's optional steer on a generated or polished resume/cover letter (JEF-506). */
  AI_INSTRUCTIONS_MAX_CHARS: 500,
  /** The document text sent to be polished (JEF-506). */
  POLISH_DOCUMENT_MAX_CHARS: 20000,
  /** ParseJobDescriptionUseCase — raw scraped/pasted job posting text. */
  JOB_POSTING_MAX_CHARS: 8000,
  /** GenerateCoverLetterUseCase — the posting (`postingForPrompt`), raised from 3,000 with the full text (JEF-591). */
  COVER_LETTER_JOB_DESCRIPTION_MAX_CHARS: 6000,
  /** GenerateResumeUseCase — the posting (`postingForPrompt`); the same room the match score has (JEF-591). */
  RESUME_JOB_DESCRIPTION_MAX_CHARS: 6000,
  /** PolishDocumentDraftUseCase — the posting (`postingForPrompt`), the same room the resume has (JEF-595). */
  POLISH_JOB_DESCRIPTION_MAX_CHARS: 6000,
  /** GenerateCompanyBriefingUseCase — the application's job description field. */
  COMPANY_BRIEFING_JOB_DESCRIPTION_MAX_CHARS: 3000,
  /** GenerateCompanyBriefingUseCase — text read from the company's own pages, all sources together (JEF-475). */
  COMPANY_BRIEFING_RESEARCH_MAX_CHARS: 6000,
  /** GenerateCompanyBriefingUseCase — web search snippets, all results together; a budget apart from the company's own pages so search never pushes them out (JEF-538). */
  COMPANY_BRIEFING_SEARCH_MAX_CHARS: 3000,
  /** ComputeResumeMatchScoreUseCase — the application's job description field. */
  RESUME_MATCH_JOB_DESCRIPTION_MAX_CHARS: 6000,
  /** Cover letter + resume generation — the user's notes on the application (JEF-205). */
  APPLICATION_NOTES_MAX_CHARS: 2000,
  /** Cover letter generation — the stored company briefing (JEF-205). */
  APPLICATION_BRIEFING_MAX_CHARS: 2000,
  /** Cover letter generation — opt-in cross-application context (JEF-249), notes + drafts combined. */
  CROSS_APPLICATION_CONTEXT_MAX_CHARS: 2000,
  /** Cover letter generation — how many *other* applications' notes/drafts to pull from, most recent first (JEF-249). */
  CROSS_APPLICATION_CONTEXT_MAX_APPLICATIONS: 3,
  /** Practice question and answer generation — what the user asks for (JEF-393). */
  /** Practice question and answer generation — the application's job description field (JEF-393). */
  MOCK_INTERVIEW_JOB_DESCRIPTION_MAX_CHARS: 3000,
  /** Practice question and answer generation — the stored company briefing (JEF-393). */
  MOCK_INTERVIEW_BRIEFING_MAX_CHARS: 2000,
  /** Practice question, answer and talking point generation — the user's profile as prose (JEF-394). */
  MOCK_INTERVIEW_PROFILE_MAX_CHARS: 4000,
  /** Practice question, answer and talking point generation — the text of one chosen resume document (JEF-394). */
  MOCK_INTERVIEW_RESUME_MAX_CHARS: 8000,
  /**
   * Resume and cover letter generation — the user's profile as prose (JEF-590).
   * Room for a full two-page CV; past it the oldest roles lose their detail first.
   */
  PROFILE_MAX_CHARS: 8000,
  /** ExtractPostingRequirementsUseCase — the posting (`postingForPrompt`); what the parser reads of a page (JEF-593). */
  POSTING_REQUIREMENTS_MAX_CHARS: 8000,
  /** ParseCvUseCase — the text read from an uploaded CV (JEF-461). Longer than a posting: a CV is the whole document. */
  CV_IMPORT_MAX_CHARS: 24000,
} as const;

/** In-app AI chat assistant settings. */
export const CHAT = {
  /**
   * How long a proposed write can be confirmed (JEF-469). Short on purpose:
   * the saved arguments were chosen by the model against the data of that
   * moment, and an old card should not be able to apply them later.
   */
  PROPOSAL_TTL_MS: 15 * 60 * 1000,
  /** Hard cap on LLM<->tool round-trips within a single chat turn, to bound cost/latency. */
  MAX_TOOL_ITERATIONS: 5,
  /**
   * Longest message a user may send in one turn. Without it the only bound
   * was Fastify's 1 MB body limit — a message that size is ~250k tokens,
   * over most models' context, and it would have been stored and re-sent
   * on each of the next `MAX_HISTORY_MESSAGES` turns. Long enough to paste
   * a job description or a cover letter in full.
   */
  MAX_MESSAGE_CHARS: 8000,
  /**
   * Longest single string field a chat tool result may carry back to the
   * model, after which it is clipped with an ellipsis (T7). Generous — a
   * whole note or offer letter fits — but a bound: without it one
   * unbounded text column could cost more than the rest of the turn.
   */
  TOOL_RESULT_STRING_MAX_CHARS: 2000,
  /**
   * How much of a job description a chat list row carries (T1) — enough to
   * recognise the role, not the whole posting. `get_application` returns
   * the description up to `DETAIL_DESCRIPTION_MAX_CHARS` for questions
   * that need it.
   */
  LIST_DESCRIPTION_MAX_CHARS: 300,
  /**
   * Rows per `list_applications` page when the model does not ask for a
   * number (T5). Half of `PAGINATION.DEFAULT_LIMIT`: a chat answer
   * summarises, and a second page is one more tool call, whereas an
   * oversized first page is paid for on every later iteration of the turn.
   */
  LIST_DEFAULT_LIMIT: 10,
  /** How many result rows a persisted tool trace names before "+N more" (F10). */
  TOOL_TRACE_MAX_ROWS: 10,
  DETAIL_DESCRIPTION_MAX_CHARS: 3000,
  /** Auto-derived conversation title is truncated to this many characters of the first message. */
  TITLE_MAX_LENGTH: 50,
  /**
   * Only the most recent messages of a conversation's stored history are
   * sent back to the model on each turn — the rest is never resent (JEF-237).
   * Without this, a long-running conversation resends every prior turn on
   * every new message, so cost and latency both grow without bound as the
   * conversation gets longer. 40 messages is 20 user/assistant turns; a hard
   * cutoff rather than summarization — simpler, no extra LLM call, at the
   * cost of the assistant losing anything before the cutoff. Only what's
   * sent to the *model* is capped: `GetChatHistoryUseCase` and
   * `GetChatHistoryPageUseCase` (what the UI displays) still reach the
   * complete, uncapped history in the repository — this constant is
   * consulted only inside `StreamChatWithAssistantUseCase`.
   */
  MAX_HISTORY_MESSAGES: 40,
  /**
   * The same cap by size (T6): forty messages of a few words is nothing,
   * forty pasted cover letters is not. Oldest messages are dropped first
   * until the history fits, on top of the message-count cap above. Roughly
   * 6k tokens — a long conversation still fits comfortably under it.
   */
  MAX_HISTORY_CHARS: 24_000,
  /**
   * Messages per page of the history a client shows (JEF-730). Above
   * `MAX_HISTORY_MESSAGES`, so a conversation the model still sees in full
   * opens in one page; older ones load as the user scrolls back.
   */
  HISTORY_PAGE_SIZE: 50,
  /** The most a client may ask for in one history page. */
  HISTORY_PAGE_MAX: 100,
  /**
   * Tighter limits for a Free user's chat on the platform's key (JEF-448):
   * chat is the most expensive feature per credit. A Pro user and an own key
   * keep `MAX_TOOL_ITERATIONS` and `MAX_HISTORY_CHARS`.
   */
  HOSTED_FREE: { MAX_TOOL_ITERATIONS: 3, MAX_HISTORY_CHARS: 12_000 },
} as const;

/** Defaults/limits for cursor-paginated list queries. */
export const PAGINATION = {
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

/**
 * Per-user content quotas.
 *
 * Two enforcement shapes, chosen by how contended the resource is (JEF-339):
 * the first group keeps a counter column that a conditional `UPDATE` reserves
 * against, which is race-safe but costs a migration and decrement bookkeeping
 * on every delete path. The second group is a `COUNT(*)` pre-check in the use
 * case, which is cheap and has no migration; the one-over race it allows is
 * harmless for rows a user creates a few times a month. The asymmetry is
 * deliberate, not an oversight.
 *
 * Everything in the second group is an abuse ceiling that applies to every
 * plan, so it lives here rather than in `PLAN_LIMITS` (JEF-344). A user already
 * over a ceiling keeps their data and simply cannot add more.
 */
export const CONTENT_LIMITS = {
  // Counter column + conditional UPDATE.
  APPLICATIONS_PER_USER: 50,
  DOCUMENTS_PER_APPLICATION: 10,
  /** Total bytes of documents one user may store, across every application (Trash included, JEF-425). */
  DOCUMENT_STORAGE_LIMIT_BYTES: 100 * 1024 * 1024,
  QUESTIONS_PER_ROUND: 50,
  /** Practice questions have their own quota so they never use up the real one (JEF-393). */
  MOCK_QUESTIONS_PER_ROUND: 30,

  // COUNT(*) pre-check, per application (JEF-339).
  NOTES_PER_APPLICATION: 100,
  CONTACTS_PER_APPLICATION: 25,
  INTERVIEW_ROUNDS_PER_APPLICATION: 15,
  OFFERS_PER_APPLICATION: 10,
  /** Also bounds the tags array one create/update call may carry. */
  TAGS_PER_APPLICATION: 20,
  DOCUMENT_DRAFTS_PER_APPLICATION: 20,
  COMPANY_BRIEFINGS_PER_APPLICATION: 10,

  // COUNT(*) pre-check, per user (JEF-339).
  CONVERSATIONS_PER_USER: 100,
  WORK_EXPERIENCES_PER_USER: 30,
  EDUCATIONS_PER_USER: 15,
  SKILLS_PER_USER: 100,
  CERTIFICATIONS_PER_USER: 30,
  LANGUAGES_PER_USER: 20,
  PROJECTS_PER_USER: 30,
  AWARDS_PER_USER: 30,
  SHARE_LINKS_PER_USER: 50,
  API_TOKENS_PER_USER: 20,
  PUSH_SUBSCRIPTIONS_PER_USER: 10,
  EXPO_PUSH_TOKENS_PER_USER: 10,
  MCP_OAUTH_CLIENTS_PER_USER: 20,

  /**
   * Messages kept per conversation. Past this the oldest are trimmed rather
   * than the new one refused: the model is only ever shown the last
   * `CHAT.MAX_HISTORY_MESSAGES`, so older rows are stored but never read.
   */
  MESSAGES_PER_CONVERSATION: 500,
} as const;

/**
 * Longest free text accepted into columns that are otherwise unbounded (JEF-339).
 * Postgres `text` does not enforce a length, so the use case must. Over-long
 * input is refused with a `ValidationError`, never truncated.
 */
export const FIELD_LENGTH_LIMITS = {
  NOTE_CONTENT: 10_000,
  /**
   * `JobApplication.postingText` (JEF-591): the full posting, kept so AI
   * features read the employer's own words. Long postings run to about
   * 10,000 characters; a fetched page with its navigation is cut to this
   * before it is offered to the client.
   */
  POSTING_TEXT: 15_000,
  TAG_NAME: 50,
} as const;

/**
 * What each plan allows (JEF-344). The Free column is the per-user quotas
 * above, stated once and referenced, so a Free user is held to exactly what
 * the system already enforced before plans existed. `null` is "no limit".
 *
 * A change to what Pro includes is a change to this block alone.
 */
export const PLAN_LIMITS = {
  free: {
    applications: CONTENT_LIMITS.APPLICATIONS_PER_USER,
    documentBytes: CONTENT_LIMITS.DOCUMENT_STORAGE_LIMIT_BYTES,
    // Hosted AI is Pro-only for now: Free has no credits and gets no welcome bonus (JEF-451).
    aiCreditsPerMonth: 0,
  },
  pro: {
    applications: null,
    documentBytes: 2 * 1024 * 1024 * 1024,
    aiCreditsPerMonth: 300,
  },
} as const;

/**
 * What each plan switches on, per plan. Free users keep their data and can
 * still export it. AI actions with the user's own key are not here: they run
 * on a key the user pays the provider for, so neither plan limits them
 * (JEF-442), and neither is `mcpAccess`, which is on for both.
 */
export const PLAN_FEATURES = {
  free: {
    notifications: false,
    analytics: false,
    offers: false,
    shareLinks: false,
    apiAccess: false,
    mcpAccess: true,
    companyWebResearch: false,
  },
  pro: {
    notifications: true,
    analytics: true,
    offers: true,
    shareLinks: true,
    apiAccess: true,
    mcpAccess: true,
    companyWebResearch: true,
  },
} as const;

/** How long the operator's launch trial gives an existing user Pro for (JEF-344). */
export const PLAN_TRIAL = {
  LAUNCH_DAYS: 30,
  /** Monthly AI credits on a trial: between Free and Pro, so a trial shows the feature without the full Pro budget (JEF-447). */
  AI_CREDITS: 100,
} as const;

/**
 * The task sentence each practice-interview system prompt carries. The dev and
 * e2e fake LLM route (`fakeLlmCompletions.routes.ts`) reads them to pick its
 * canned reply, so they are stated once here rather than twice in prose.
 */
export const MOCK_INTERVIEW_PROMPT_TASK = {
  QUESTIONS: 'write realistic questions the candidate could be asked in that round',
  ANSWER: 'draft a strong answer the candidate can adapt',
  TALKING_POINTS:
    'suggest short talking points the candidate can say, each tied to their own experience',
} as const;

/**
 * The task sentence the CV import's system prompt carries (JEF-461). The dev
 * and e2e fake LLM route reads it to answer with a canned CV profile, as it
 * does for `MOCK_INTERVIEW_PROMPT_TASK`.
 */
export const CV_IMPORT_PROMPT_TASK = 'extract structured data from a CV';

/** The task sentence the polish prompt carries (JEF-506); the fake LLM route reads it to answer with canned markdown. */
/** Draft history (JEF-584): snapshots of a draft's content that can be restored. */
export const DRAFT_HISTORY = {
  /** Newest snapshots kept per draft; older ones are removed as new ones arrive. */
  MAX_VERSIONS: 30,
  /** At most one automatic snapshot this often while a draft is being edited. */
  AUTOSAVE_INTERVAL_MS: 5 * 60 * 1000,
} as const;

/**
 * How many more times a resume is asked for when the reply is JSON of the
 * wrong shape (JEF-734). One: the next reply is usually whole, and a second
 * failure is shown to the user rather than paid for again.
 */
export const RESUME_PARSE_RETRIES = 1;

export const POLISH_DRAFT_PROMPT_TASK = 'polish a resume or cover letter the user wrote';

/**
 * The task sentences the resume, resume match and company briefing prompts carry; the
 * fake LLM route reads them to pick a canned reply (JEF-714).
 */
export const RESUME_PROMPT_TASK = 'SELECT, ORDER and REWORD what you are given';
export const RESUME_MATCH_PROMPT_TASK = 'Compare a resume against a job description';
export const COMPANY_BRIEFING_PROMPT_TASK = 'write a concise pre-interview briefing';

/**
 * The gap questions shown beside an application's resumes (JEF-594). Short
 * lists on purpose: a few questions get answered, a wall of them does not.
 */
export const RESUME_GAPS = {
  MAX_REQUIREMENTS: 8,
  MAX_ROLES: 3,
  /** A dismissed question's key: a posting keyword, or `role:<id>`. */
  KEY_MAX_CHARS: 200,
  /** Bounds the dismissal table, whose key is free text from the client. */
  MAX_DISMISSED_PER_APPLICATION: 200,
} as const;

/** The sentence the fake LLM route finds to answer the posting requirements prompt (JEF-593). */
export const POSTING_REQUIREMENTS_PROMPT_TASK = 'list what a job posting requires of a candidate';

/**
 * Bounds on what is kept from a posting's requirements (JEF-593). The model
 * is asked for these sizes and its reply is cut to them: the lists go into
 * every resume prompt for the application, so they must stay short.
 */
export const POSTING_REQUIREMENTS = {
  /** Must-haves, and nice-to-haves, each. */
  MAX_ITEMS: 12,
  MAX_KEYWORDS: 25,
  ITEM_MAX_CHARS: 160,
  SENIORITY_MAX_CHARS: 40,
  /** Output budget: three short lists. The default (512) can cut a long posting's off. */
  MAX_OUTPUT_TOKENS: 1024,
} as const;

/** Output budget for a polished document (JEF-506); sized above POLISH_DOCUMENT_MAX_CHARS of prose. */
export const POLISH_DRAFT_MAX_TOKENS = 6000;

/** How many practice questions one generate request may ask the model for (JEF-393). */
export const MOCK_QUESTION_GENERATION = {
  DEFAULT_COUNT: 5,
  MAX_COUNT: 10,
  /** Output budget for a full batch of questions. */
  QUESTIONS_MAX_TOKENS: 1024,
  /** Output budget for one drafted answer; sized for INTERVIEW_QUESTION_LIMITS.ANSWER_MAX_CHARS. */
  ANSWER_MAX_TOKENS: 1024,
  /** Output budget for the talking points of one question (JEF-394). */
  TALKING_POINTS_MAX_TOKENS: 1024,
  /** Most talking points kept from one generation (JEF-394). */
  TALKING_POINTS_MAX_COUNT: 6,
} as const;

/** Length limits for the question and answer a user records against an interview round. */
export const INTERVIEW_QUESTION_LIMITS = {
  QUESTION_MAX_CHARS: 500,
  ANSWER_MAX_CHARS: 4000,
  /** One talking point, and the experience entry it cites (JEF-394). */
  TALKING_POINT_MAX_CHARS: 300,
  TALKING_POINT_SOURCE_MAX_CHARS: 120,
} as const;

/** Named MIME type constants, for referencing specific types instead of repeating string literals. */
export const MIME_TYPE = {
  PDF: 'application/pdf',
  DOC: 'application/msword',
  DOCX: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  TEXT_PLAIN: 'text/plain',
  PNG: 'image/png',
  JPEG: 'image/jpeg',
} as const;

/** MIME types accepted for document uploads (resumes, cover letters, portfolios). */
export const ALLOWED_DOCUMENT_MIME_TYPES = [
  MIME_TYPE.PDF,
  MIME_TYPE.DOC,
  MIME_TYPE.DOCX,
  MIME_TYPE.TEXT_PLAIN,
  MIME_TYPE.PNG,
  MIME_TYPE.JPEG,
] as const;

/** Max accepted document upload size, in bytes. */
export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Bounds on reading an uploaded resume back for analysis
 * (`ComputeResumeMatchScoreUseCase`). The size limit is the upload cap
 * restated at read time — storage is trusted, but a stale or oversized
 * object should not be parsed on the request path — and the timeouts keep a
 * pathological PDF from holding a request open indefinitely.
 */
export const RESUME_TEXT_EXTRACTION = {
  MAX_BYTES: MAX_DOCUMENT_SIZE_BYTES,
  FETCH_TIMEOUT_MS: 15_000,
  EXTRACT_TIMEOUT_MS: 20_000,
} as const;

/**
 * File types the CV import reads (JEF-461). Not `ALLOWED_DOCUMENT_MIME_TYPES`:
 * that list also admits legacy `.doc` and images, which `DocumentTextExtractor`
 * cannot read.
 */
export const CV_IMPORT_MIME_TYPES = [MIME_TYPE.PDF, MIME_TYPE.DOCX, MIME_TYPE.TEXT_PLAIN] as const;

/**
 * Bounds on the CV import (JEF-461). The file is read from memory and never
 * stored, so the size cap is the document upload cap rather than a second
 * number. The entry and field limits keep a model that rambles, or a CV that
 * lists everything, from filling the review list with noise.
 */
/** Caps on the contact details a profile holds and a resume header prints (JEF-527). */
export const PROFILE_CONTACT = {
  PHONE_MAX_CHARS: 30,
  LOCATION_MAX_CHARS: 100,
  /** LinkedIn, portfolio and GitHub: keeps the resume header on one line. */
  MAX_LINKS: 3,
  LINK_MAX_CHARS: 200,
  /** Digits, spaces and the punctuation a phone number is written with. */
  PHONE_PATTERN: /^\+?[0-9(][0-9 ()./-]*$/,
} as const;

/** Text typed into the profile sections added in JEF-592 (certifications, languages). */
export const PROFILE_ENTRY = {
  /** A name, issuer or level. */
  SHORT_FIELD_MAX_CHARS: 200,
  /** A credential or project link. */
  URL_MAX_CHARS: 500,
  /** A project or award description. */
  DESCRIPTION_MAX_CHARS: 2000,
} as const;

export const CV_IMPORT = {
  MAX_BYTES: MAX_DOCUMENT_SIZE_BYTES,
  /**
   * Output budget for the parsed profile: the provider ceiling, since the
   * default (512) cuts off the JSON of an ordinary CV. A very long CV can
   * still reach it, and then fails as "the AI ran out of room".
   */
  MAX_OUTPUT_TOKENS: LLM.MAX_OUTPUT_TOKENS_CAP,
  MAX_WORK_EXPERIENCES: 30,
  MAX_EDUCATIONS: 15,
  MAX_SKILLS: 60,
  MAX_CERTIFICATIONS: 30,
  MAX_LANGUAGES: 20,
  MAX_PROJECTS: 20,
  MAX_AWARDS: 20,
  /** Company, title, location, institution, degree, field, skill name, category and proficiency. */
  SHORT_FIELD_MAX_CHARS: 200,
  /** A work experience or education description. */
  DESCRIPTION_MAX_CHARS: 2000,
  /**
   * What the prompt asks for per role (JEF-590): the bullets as written, not a
   * one-sentence summary. Below `DESCRIPTION_MAX_CHARS` because the whole
   * profile has to fit in `MAX_OUTPUT_TOKENS`; a user can add more by hand.
   */
  PROMPT_DESCRIPTION_MAX_CHARS: 800,
  /**
   * What the prompt asks for in a project's or award's description (JEF-592):
   * short, because the four new sections share the output budget with the
   * roles. Storage allows `PROFILE_ENTRY.DESCRIPTION_MAX_CHARS`.
   */
  PROMPT_SECTION_DESCRIPTION_MAX_CHARS: 300,
  /** Roles that keep every bullet; older ones are asked for their two strongest, for the same budget. */
  PROMPT_FULL_DETAIL_ROLES: 5,
  /** The levels the profile's skill picker offers; anything else the model writes is dropped. */
  PROFICIENCY_LEVELS: ['beginner', 'intermediate', 'advanced', 'expert'],
  /** The years a date from the model may fall in; outside them it is read as a mistake. */
  MIN_YEAR: 1900,
  MAX_YEAR: 2100,
} as const;

/**
 * The ATS-readiness score (`scoreResumeText`). Every weight is points out of
 * 100, so `WEIGHTS` must sum to `MAX_SCORE` (asserted in the scorer's tests).
 * Retuning the score is a change to this block alone.
 */
export const ATS_SCORE = {
  MAX_SCORE: 100,
  WEIGHTS: {
    EMAIL: 8,
    PHONE: 7,
    EXPERIENCE_HEADING: 12,
    EDUCATION_HEADING: 9,
    SKILLS_HEADING: 9,
    DATES: 15,
    LENGTH: 10,
    BULLETS: 10,
    QUANTIFIED_RESULTS: 10,
    CLEAN_CHARACTERS: 10,
  },
  /** Fewer words than this and the text is treated as not extracted at all. */
  MIN_READABLE_WORDS: 20,
  /** A sensible resume length, in words. */
  WORDS: { MIN: 300, MAX: 1000 },
  /** Date mentions needed so at least one role has a start and an end. */
  MIN_DATES: 2,
  MIN_BULLETS: 3,
  MIN_QUANTIFIED_BULLETS: 3,
  /** Characters a parser drops (emoji, private-use glyphs, U+FFFD) before the check fails. */
  MAX_UNUSUAL_CHARS: 5,
  /** Lines that are mostly symbols before the check fails. */
  MAX_SYMBOL_LINES: 2,
  /** A line this long or longer, under the letter ratio below, is symbol-heavy. */
  SYMBOL_LINE_MIN_CHARS: 8,
  SYMBOL_LINE_MIN_ALNUM_RATIO: 0.5,
  /** Lower bound of each band; below `FAIR` the label is "Needs work". */
  BANDS: { EXCELLENT: 90, GOOD: 70, FAIR: 40 },
} as const;

/** MIME types accepted for avatar/profile-photo uploads. */
export const ALLOWED_AVATAR_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/** Max accepted avatar upload size, in bytes. */
export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * MCP OAuth token and client policy: prefixes, entropy, and lifetimes.
 *
 * The endpoint *paths* that MCP clients call live in `http/constants.ts` as
 * `MCP_OAUTH_ROUTES` — those are transport. `RESOURCE` stays here because it
 * is the OAuth resource identifier (the token audience these use cases
 * validate against), not a route the server registers.
 */
export const MCP_OAUTH = {
  /** Names a grant in the activity log when its client row is gone (JEF-466). */
  FALLBACK_CLIENT_NAME: 'MCP client',
  RESOURCE: '/mcp',
  CLIENT_ID_PREFIX: 'trakwyn_mcp_client_',
  CLIENT_ID_RANDOM_BYTES: 16,
  AUTHORIZATION_CODE_PREFIX: 'trakwyn_mcp_code_',
  AUTHORIZATION_CODE_RANDOM_BYTES: 32,
  AUTHORIZATION_CODE_TTL_MS: 5 * 60 * 1000,
  REFRESH_TOKEN_PREFIX: 'trakwyn_mcp_refresh_',
  REFRESH_TOKEN_RANDOM_BYTES: 32,
  REFRESH_TOKEN_TTL_MS: 30 * 24 * 60 * 60 * 1000,
  ACCESS_TOKEN_PREFIX: 'trakwyn_mcp_',
  ACCESS_TOKEN_RANDOM_BYTES: 32,
  ACCESS_TOKEN_TTL_MS: 60 * 60 * 1000,
  /** How long a rendered consent screen stays submittable. */
  CONSENT_TOKEN_TTL_MS: 10 * 60 * 1000,
} as const;

/**
 * Stable names for the failed-authentication log lines (JEF-354), carried as
 * `fields.event` so an Axiom monitor can key on them. These live with the use
 * cases that emit them; the repository-level `security.<type>` lines and the
 * JEF-350 pair are named in `infrastructure/config/constants.ts`.
 */
export const AUTH_FAILURE_EVENTS = {
  LOGIN_FAILED: 'auth.login.failed',
  TOTP_FAILED: 'auth.totp.failed',
} as const;

/**
 * How long a document's file link works (JEF-51). The link is handed out with
 * every `Document.url`, so it has to outlast a page left open in a tab: web
 * keeps the list it fetched and reads `url` when the user clicks, which can be
 * well after the query ran. An hour is that grace period; a link that leaks
 * dies on its own instead of working forever.
 */
export const DOCUMENT_FILE_LINK = {
  TTL_S: 60 * 60,
} as const;

/** Paying for Pro (JEF-426). */
export const BILLING = {
  /** Users who upgrade within this many days of joining (or of billing going live) get the founder price. */
  FOUNDER_WINDOW_DAYS: 60,
} as const;

/**
 * What the first-run welcome flow offers to help with (JEF-460). Stored on the
 * user and used to pick which onboarding steps and checklist items to show.
 * The AI goals are the ones whose output is written from the user's profile.
 */
export const ONBOARDING_GOALS = [
  'track_applications',
  'ai_documents',
  'assistant',
  'mcp',
] as const satisfies readonly OnboardingGoal[];

/**
 * Hidden reasoning allowed per AI feature (JEF-445). Reasoning tokens bill as
 * output and count against `LLM.MAX_OUTPUT_TOKENS_CAP`, so every feature
 * starts `off`; raising one is a quality decision to make with the JEF-114
 * evals. Applies to own-key users too.
 */
export const AI_REASONING_DEFAULTS = {
  CHAT: 'off',
  RESUME: 'off',
  COVER_LETTER: 'off',
  CV_IMPORT: 'off',
  JOB_DESCRIPTION: 'off',
  RESUME_MATCH: 'off',
  COMPANY_BRIEFING: 'off',
  MOCK_QUESTIONS: 'off',
  MOCK_ANSWER: 'off',
  TALKING_POINTS: 'off',
  TEST_API_KEY: 'off',
  POLISH_DRAFT: 'off',
  POSTING_REQUIREMENTS: 'off',
} as const satisfies Record<string, 'off' | 'low' | 'default'>;
