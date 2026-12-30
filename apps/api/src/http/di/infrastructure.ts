import { nanoid } from 'nanoid';
import { asClass, asFunction, asValue, Lifetime, type NameAndRegistrationPair } from 'awilix';

import { db } from '#src/infrastructure/db/client.js';
import { buildBillingProvider } from '#src/infrastructure/billing/buildBillingProvider.js';
import { parseBillingLiveFrom } from '#src/infrastructure/billing/parseBillingLiveFrom.js';
import { resolveEmailVerificationRequired } from '#src/infrastructure/config/emailVerificationRequired.js';
import { resolveAutoVerifyEmail } from '#src/infrastructure/config/autoVerifyEmail.js';
import { buildCaptchaVerifier } from '#src/infrastructure/captcha/buildCaptchaVerifier.js';

import type { ICache } from '#src/infrastructure/cache/ICache.js';
import { MemoryCache } from '#src/infrastructure/cache/MemoryCache.js';
import { RedisCache } from '#src/infrastructure/cache/RedisCache.js';
import { CoalescingCache } from '#src/infrastructure/cache/CoalescingCache.js';
import type { IRedisClient } from '#src/infrastructure/cache/IRedisClient.js';
import { InstrumentedCache } from '#src/infrastructure/cache/InstrumentedCache.js';
import { TransactionAwareCache } from '#src/infrastructure/cache/TransactionAwareCache.js';
import { getRedisClient } from '#src/infrastructure/cache/redisClient.js';
import type { ISessionBlocklist } from '#src/use-cases/ports/ISessionBlocklist.js';
import { MemorySessionBlocklist } from '#src/infrastructure/sessionBlocklist/MemorySessionBlocklist.js';
import { RedisSessionBlocklist } from '#src/infrastructure/sessionBlocklist/RedisSessionBlocklist.js';
import { LocalStorageProvider } from '#src/infrastructure/storage/LocalStorageProvider.js';
import { VercelBlobStorageProvider } from '#src/infrastructure/storage/VercelBlobStorageProvider.js';
import { JwtTokenService } from '#src/infrastructure/auth/JwtTokenService.js';
import { TotpProvider } from '#src/infrastructure/auth/TotpProvider.js';
import { NodeRsPasswordHasher } from '#src/infrastructure/auth/NodeRsPasswordHasher.js';
import { GoogleOAuthProvider } from '#src/infrastructure/auth/GoogleOAuthProvider.js';
import { GitHubOAuthProvider } from '#src/infrastructure/auth/GitHubOAuthProvider.js';
import {
  FakeGoogleOAuthProvider,
  FakeGitHubOAuthProvider,
} from '#src/infrastructure/auth/FakeOAuthProvider.js';
import { OAuthProviderRegistry } from '#src/infrastructure/auth/OAuthProviderRegistry.js';
import { GoogleOidcTokenVerifier } from '#src/infrastructure/auth/GoogleOidcTokenVerifier.js';
import { McpOAuthConsentService } from '#src/infrastructure/auth/McpOAuthConsentService.js';
import { DocumentFileLinkService } from '#src/infrastructure/auth/DocumentFileLinkService.js';
import { OAuthStateService } from '#src/infrastructure/auth/OAuthStateService.js';
import { MobileOAuthHandoffService } from '#src/infrastructure/auth/MobileOAuthHandoffService.js';
import { parseExtensionOAuthIds } from '#src/infrastructure/auth/extensionOAuthIds.js';
import { BrevoEmailService } from '#src/infrastructure/email/BrevoEmailService.js';
import { ConsoleEmailService } from '#src/infrastructure/email/ConsoleEmailService.js';
import { DeviceLabelService } from '#src/infrastructure/device/DeviceLabelService.js';
import { IpLocationService } from '#src/infrastructure/device/IpLocationService.js';
import { WebPushService } from '#src/infrastructure/push/WebPushService.js';
import { ExpoPushService } from '#src/infrastructure/push/ExpoPushService.js';
import { DrizzleTransactionManager } from '#src/infrastructure/db/DrizzleTransactionManager.js';
import { DrizzleOwnerLock } from '#src/infrastructure/db/DrizzleOwnerLock.js';
import { LlmApiKeyCipher } from '#src/infrastructure/llm/LlmApiKeyCipher.js';
import { OutboundUrlPolicy } from '#src/infrastructure/net/OutboundUrlPolicy.js';
import { GcpMetadataAccessTokenProvider } from '#src/infrastructure/llm/GcpMetadataAccessTokenProvider.js';
import { PlatformLLMProviderFactory } from '#src/infrastructure/llm/PlatformLLMProviderFactory.js';
import { UserLLMProviderFactory } from '#src/infrastructure/llm/UserLLMProviderFactory.js';
import { HostedAiCircuits } from '#src/infrastructure/llm/HostedAiCircuits.js';
import { isObservabilityEnabled } from '#src/infrastructure/observability/tracing.js';
import { otelMetrics } from '#src/infrastructure/observability/metrics.js';
import { EntitlementService } from '#src/use-cases/plans/EntitlementService.js';
import { AiCreditService } from '#src/use-cases/plans/AiCreditService.js';
import { HostedAiSpendGuard } from '#src/infrastructure/llm/HostedAiSpendGuard.js';
import { RedisAiSpendCounter } from '#src/infrastructure/cache/RedisAiSpendCounter.js';
import { MemoryAiSpendCounter } from '#src/infrastructure/cache/MemoryAiSpendCounter.js';
import { LimitEnforcingLLMProviderFactory } from '#src/infrastructure/llm/LimitEnforcingLLMProviderFactory.js';
import { DocumentTextExtractor } from '#src/infrastructure/documents/DocumentTextExtractor.js';
import { ReactPdfDocumentRenderer } from '#src/infrastructure/pdf/ReactPdfDocumentRenderer.js';
import { CachedCompanyResearchSource } from '#src/infrastructure/companyResearch/CachedCompanyResearchSource.js';
import { FetchCompanySiteResearchSource } from '#src/infrastructure/companyResearch/FetchCompanySiteResearchSource.js';
import { CachedCompanySearchSource } from '#src/infrastructure/companyResearch/CachedCompanySearchSource.js';
import { SearchCompanyResearchSource } from '#src/infrastructure/companyResearch/SearchCompanyResearchSource.js';
import { buildWebSearchProvider } from '#src/infrastructure/search/buildWebSearchProvider.js';
import { CachedParsedPostingStore } from '#src/infrastructure/jobDescription/CachedParsedPostingStore.js';
import { FetchJobPostingSourceResolver } from '#src/infrastructure/jobDescription/FetchJobPostingSourceResolver.js';
import { buildAiAnalytics } from '#src/infrastructure/analytics/buildAiAnalytics.js';
import { AiFeedbackObserver } from '#src/infrastructure/observability/AiFeedbackObserver.js';
import { ToolCallObserver } from '#src/infrastructure/observability/ToolCallObserver.js';
import { TOOL_CATALOGUE } from '#src/interface-adapters/llm/toolCatalogue.js';

import {
  EMAIL_PROVIDER,
  ENV,
  OAUTH_PROVIDER_MODE,
  STORAGE_PROVIDER,
} from '#src/infrastructure/config/constants.js';
import type { Cradle } from './types.js';

type StorageProviderConstructor = new () => LocalStorageProvider | VercelBlobStorageProvider;
const StorageProvider: StorageProviderConstructor =
  process.env[ENV.STORAGE_PROVIDER] === STORAGE_PROVIDER.VERCEL_BLOB
    ? VercelBlobStorageProvider
    : LocalStorageProvider;

type EmailServiceConstructor = new () => BrevoEmailService | ConsoleEmailService;
const EmailService: EmailServiceConstructor =
  process.env[ENV.EMAIL_PROVIDER] === EMAIL_PROVIDER.CONSOLE
    ? ConsoleEmailService
    : BrevoEmailService;

const useFakeOAuth = process.env[ENV.OAUTH_PROVIDER_MODE] === OAUTH_PROVIDER_MODE.FAKE;
type GoogleOAuthProviderConstructor = new () => GoogleOAuthProvider | FakeGoogleOAuthProvider;
type GitHubOAuthProviderConstructor = new () => GitHubOAuthProvider | FakeGitHubOAuthProvider;
const GoogleOAuthProviderImpl: GoogleOAuthProviderConstructor = useFakeOAuth
  ? FakeGoogleOAuthProvider
  : GoogleOAuthProvider;
const GitHubOAuthProviderImpl: GitHubOAuthProviderConstructor = useFakeOAuth
  ? FakeGitHubOAuthProvider
  : GitHubOAuthProvider;

/** Exported so a test can check the layers with and without Redis (JEF-710). */
export function buildCache(redis: IRedisClient | null = getRedisClient()): ICache {
  // Concurrent misses on one instance share a call before reaching Redis.
  // MemoryCache already does that itself.
  const inner = redis
    ? new CoalescingCache({ inner: new RedisCache({ redis }) })
    : new MemoryCache();
  // Hit/miss counters are recorded at the port boundary so both
  // implementations are measured identically (JEF-129). The transaction
  // bypass sits outside them, so a skipped read is neither a hit nor a miss.
  return new TransactionAwareCache({ inner: new InstrumentedCache({ inner }) });
}

/**
 * Selected by the same CACHE_PROVIDER toggle as the cache and rate limiter,
 * reusing the one shared Redis client. In-memory is dev/test-only: a
 * per-instance blocklist can't see a revocation that happened on another
 * serverless instance, which is exactly the case this needs to cover in
 * production (JEF-164).
 */
function buildSessionBlocklist(): ISessionBlocklist {
  const redis = getRedisClient();
  return redis ? new RedisSessionBlocklist({ redis }) : new MemorySessionBlocklist();
}

export const infrastructure = {
  db: asValue(db),
  storageProvider: asClass(StorageProvider, { lifetime: Lifetime.SINGLETON }),
  generateId: asValue(() => nanoid()),
  now: asValue(() => new Date()),
  // asFunction so a test can set AUTO_VERIFY_EMAIL before the first sign-up (JEF-438).
  // asFunction so the kill switch is read on first use, and a test can set it (JEF-438).
  emailVerificationRequired: asFunction(() => resolveEmailVerificationRequired(), {
    lifetime: Lifetime.SINGLETON,
  }),
  autoVerifyEmail: asFunction(() => resolveAutoVerifyEmail(), { lifetime: Lifetime.SINGLETON }),
  plansEnforced: asValue(process.env[ENV.PLANS_ENFORCED] === 'true'),
  entitlementService: asClass(EntitlementService, { lifetime: Lifetime.SINGLETON }),
  aiCreditService: asClass(AiCreditService, { lifetime: Lifetime.SINGLETON }),
  webAppOrigin: asValue(
    process.env[ENV.CORS_ORIGIN]?.split(',')[0]?.trim() ?? 'http://localhost:3000',
  ),
  tokenService: asClass(JwtTokenService, { lifetime: Lifetime.SINGLETON }),
  cache: asValue(buildCache()),
  sessionBlocklist: asValue(buildSessionBlocklist()),
  transactionManager: asClass(DrizzleTransactionManager, { lifetime: Lifetime.SINGLETON }),
  // Row locks for the count-then-insert content caps (JEF-704).
  ownerLock: asClass(DrizzleOwnerLock, { lifetime: Lifetime.SINGLETON }),
  totpProvider: asClass(TotpProvider, { lifetime: Lifetime.SINGLETON }),
  passwordHasher: asClass(NodeRsPasswordHasher, { lifetime: Lifetime.SINGLETON }),
  googleOAuthProvider: asClass(GoogleOAuthProviderImpl, { lifetime: Lifetime.SINGLETON }),
  gitHubOAuthProvider: asClass(GitHubOAuthProviderImpl, { lifetime: Lifetime.SINGLETON }),
  oauthProviderRegistry: asClass(OAuthProviderRegistry, { lifetime: Lifetime.SINGLETON }),
  oauthStateService: asClass(OAuthStateService, { lifetime: Lifetime.SINGLETON }),
  mobileOAuthHandoffService: asClass(MobileOAuthHandoffService, { lifetime: Lifetime.SINGLETON }),
  // Read on first resolve, not at import, so a test can set the env var
  // before building its app.
  extensionOAuthIds: asFunction(
    () => parseExtensionOAuthIds(process.env[ENV.EXTENSION_OAUTH_IDS]),
    {
      lifetime: Lifetime.SINGLETON,
    },
  ),
  mcpOAuthConsentService: asClass(McpOAuthConsentService, { lifetime: Lifetime.SINGLETON }),
  documentFileLinks: asClass(DocumentFileLinkService, { lifetime: Lifetime.SINGLETON }),
  // asFunction for the same options-object reason as outboundUrlPolicy below:
  // BrevoEmailService takes optional `{ metrics }` (JEF-356).
  emailService: asFunction(() => new EmailService(), { lifetime: Lifetime.SINGLETON }),
  deviceLabeler: asClass(DeviceLabelService, { lifetime: Lifetime.SINGLETON }),
  ipLocationResolver: asClass(IpLocationService, { lifetime: Lifetime.SINGLETON }),
  webPushService: asClass(WebPushService, { lifetime: Lifetime.SINGLETON }),
  expoPushService: asClass(ExpoPushService, { lifetime: Lifetime.SINGLETON }),
  // Where the server may connect on a user's behalf (custom LLM base URLs,
  // job-posting links). Strict in production; see the class for why not
  // elsewhere.
  // asFunction, not asClass: the constructor takes an options object, and
  // Awilix's proxy injection would hand it the cradle instead — resolving
  // `options.strict` as a dependency named "strict".
  // asFunction so a mis-set CAPTCHA_PROVIDER throws on first use rather than at import.
  // asFunction so a missing or mis-set BILLING_PROVIDER throws on first use (JEF-426).
  billingProvider: asFunction(() => buildBillingProvider(), { lifetime: Lifetime.SINGLETON }),
  billingLiveFrom: asFunction(() => parseBillingLiveFrom(process.env[ENV.BILLING_LIVE_FROM]), {
    lifetime: Lifetime.SINGLETON,
  }),
  captchaVerifier: asFunction(({ logger }: Cradle) => buildCaptchaVerifier(logger), {
    lifetime: Lifetime.SINGLETON,
  }),
  outboundUrlPolicy: asFunction(({ logger }: Cradle) => new OutboundUrlPolicy({ logger }), {
    lifetime: Lifetime.SINGLETON,
  }),
  // Verifies Cloud Scheduler's OIDC tokens on the admin cron routes
  // (JEF-336). A singleton so jose's cached copy of Google's JWKS is shared;
  // asFunction for the same options-object reason as outboundUrlPolicy.
  oidcTokenVerifier: asFunction(({ logger }: Cradle) => new GoogleOidcTokenVerifier({ logger }), {
    lifetime: Lifetime.SINGLETON,
  }),
  // Every MCP and chat tool call passes through this (JEF-365). It is handed
  // the whole catalogue, not a surface's subset, because it only looks up
  // each tool's access tag and checks that a name is real. Spans are gated
  // on `isObservabilityEnabled` like use-case tracing; the refusal log is not.
  toolCallObserver: asFunction(
    ({ logger, aiAnalytics }: Cradle) =>
      new ToolCallObserver({
        tools: TOOL_CATALOGUE,
        logger,
        tracing: isObservabilityEnabled,
        aiAnalytics,
      }),
    { lifetime: Lifetime.SINGLETON },
  ),
  // PostHog in production with a key, otherwise a no-op (JEF-566). Flushed from
  // buildApp's onClose hook.
  aiAnalytics: asFunction(({ logger }: Cradle) => buildAiAnalytics(logger), {
    lifetime: Lifetime.SINGLETON,
  }),
  aiFeedbackObserver: asFunction(
    ({ logger, aiAnalytics }: Cradle) => new AiFeedbackObserver({ logger, aiAnalytics }),
    {
      lifetime: Lifetime.SINGLETON,
    },
  ),
  llmApiKeyCipher: asClass(LlmApiKeyCipher, { lifetime: Lifetime.SINGLETON }),
  // Fails closed, unlike the cache and rate limiter that share this Redis (JEF-449).
  aiSpendGuard: asFunction(
    ({ logger, now }: Cradle) => {
      const redis = getRedisClient();
      return new HostedAiSpendGuard({
        counter: redis ? new RedisAiSpendCounter(redis) : new MemoryAiSpendCounter(),
        logger,
        metrics: otelMetrics,
        now,
      });
    },
    { lifetime: Lifetime.SINGLETON },
  ),
  // One health circuit per hosted model (JEF-504). A singleton because the
  // platform factory below builds fresh providers on every call and cannot hold
  // state; process-local, like the Redis breaker. Not the spend guard above.
  hostedAiCircuits: asFunction(
    ({ logger }: Cradle) => new HostedAiCircuits({ logger, metrics: otelMetrics }),
    { lifetime: Lifetime.SINGLETON },
  ),
  // asFunction so missing Vertex AI config fails on first use, not at boot
  // (JEF-446, JEF-757); it reads env on every call and shares one token cache.
  platformLlmProviderFactory: asFunction(
    () =>
      new PlatformLLMProviderFactory({
        tokenProvider: new GcpMetadataAccessTokenProvider(),
      }),
    { lifetime: Lifetime.SINGLETON },
  ),
  // asFunction for the same options-object reason as outboundUrlPolicy: the
  // factory's optional `traceLlmCalls`/`metrics` (JEF-113) are not
  // registrations, and proxy injection would try to resolve them.
  userLlmProviderFactory: asFunction(
    ({
      userRepository,
      llmApiKeyRepository,
      llmApiKeyCipher,
      llmUsageEventRepository,
      outboundUrlPolicy,
      generateId,
      logger,
      platformLlmProviderFactory,
      aiSpendGuard,
      hostedAiCircuits,
      aiAnalytics,
      now,
    }: Cradle) =>
      new UserLLMProviderFactory({
        userRepository,
        llmApiKeyRepository,
        llmApiKeyCipher,
        llmUsageEventRepository,
        outboundUrlPolicy,
        generateId,
        logger,
        traceLlmCalls: isObservabilityEnabled,
        metrics: otelMetrics,
        platformLlmProviderFactory,
        aiSpendGuard,
        hostedAiCircuits,
        aiAnalytics,
        now,
      }),
    { lifetime: Lifetime.SINGLETON },
  ),
  // Decorates the factory so a key past its monthly token limit is refused
  // before any AI feature can use it (JEF-258) — same inner/outer shape as
  // BlocklistingSessionRepository and the Cached*Repository family, so every
  // call site is covered without having to remember.
  llmProviderFactory: asClass(LimitEnforcingLLMProviderFactory, {
    lifetime: Lifetime.SINGLETON,
  }),
  documentTextExtractor: asClass(DocumentTextExtractor, { lifetime: Lifetime.SINGLETON }),
  pdfRenderer: asFunction(({ logger }: Cradle) => new ReactPdfDocumentRenderer({ logger }), {
    lifetime: Lifetime.SINGLETON,
  }),
  jobPostingSourceResolver: asClass(FetchJobPostingSourceResolver, {
    lifetime: Lifetime.SINGLETON,
  }),
  parsedPostingCache: asClass(CachedParsedPostingStore, { lifetime: Lifetime.SINGLETON }),
  // The briefing's research reads the company's own site (JEF-475). The cache
  // wraps the fetcher here, inner/outer like the Cached*Repository family, so
  // a caller cannot reach the fetch without the cache. asFunction, not
  // asClass: the decorator takes the fetcher as `inner`, which is not a
  // container registration.
  companyResearchSource: asFunction(
    ({ cache, outboundUrlPolicy }: Cradle) =>
      new CachedCompanyResearchSource({
        cache,
        inner: new FetchCompanySiteResearchSource({ outboundUrlPolicy }),
      }),
    { lifetime: Lifetime.SINGLETON },
  ),
  // The paid search beside it (JEF-538): news, funding and reviews. `null`
  // when `SEARCH_PROVIDER` names none, so the use case can tell "not
  // configured" from "found nothing" and spends no rate limit on the former.
  companySearchSource: asFunction(
    ({ cache }: Cradle) => {
      const searchProvider = buildWebSearchProvider();
      return searchProvider
        ? new CachedCompanySearchSource({
            cache,
            inner: new SearchCompanyResearchSource({ searchProvider }),
          })
        : null;
    },
    { lifetime: Lifetime.SINGLETON },
  ),
} satisfies NameAndRegistrationPair<Cradle>;
