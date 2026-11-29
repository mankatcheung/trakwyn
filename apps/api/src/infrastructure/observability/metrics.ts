import { metrics, type Counter, type Histogram } from '@opentelemetry/api';
import { AXIOM } from '#src/infrastructure/config/constants.js';
import type { OutboundUrlPurpose } from '#src/use-cases/ports/IOutboundUrlPolicy.js';
import type { SecurityEventType } from '#src/domain/securityEvent/SecurityEvent.js';
import type { ApiTokenScope } from '#src/domain/apiToken/ApiToken.js';
import type { ToolCallOutcome, ToolSurface } from '#src/use-cases/ports/IToolCallObserver.js';
import type { LlmProviderErrorKind } from '#src/use-cases/errors/DomainError.js';

/**
 * OpenTelemetry metric names (JEF-129). Dot-separated per OTel naming
 * convention, and prefixed so they're distinguishable from the metrics the
 * auto-instrumentations emit.
 *
 * Kept beside the counters rather than in `infrastructure/config/constants.ts`:
 * this module is their only reader (JEF-356).
 */
export const METRICS = {
  CACHE_HITS: 'trakwyn.cache.hits',
  CACHE_MISSES: 'trakwyn.cache.misses',
  /** Redis call degraded gracefully rather than failing the request — attributes: component, reason. */
  REDIS_FAIL_OPEN: 'trakwyn.redis.fail_open',
  /** Circuit breaker state change — attributes: component, from, to. */
  CIRCUIT_TRANSITIONS: 'trakwyn.redis.circuit_transitions',
  /**
   * Postgres pool errors on an idle client (JEF-351). Neon closes idle
   * sockets, so a non-zero rate is normal; a rising one means POOL_IDLE_TIMEOUT_MS
   * is out of step with how long Neon actually keeps a connection.
   */
  DB_POOL_ERRORS: 'trakwyn.db.pool_errors',
  /**
   * Postgres pool connections, as a gauge — attribute: state (`used`/`idle`)
   * (JEF-372). Read from the pool at every export rather than taken from
   * instrumentation-pg's `db.client.connection.count`, which only moves on a
   * pool event and so stands still exactly when every client is stuck.
   */
  DB_POOL_CONNECTIONS: 'trakwyn.db.pool.connections',
  /** Requests queued for a Postgres connection, as a gauge (JEF-372). Above 0 for long means the pool is saturated. */
  DB_POOL_WAITING_REQUESTS: 'trakwyn.db.pool.waiting_requests',
  /**
   * A query that failed because it never got a connection — attribute: phase
   * (JEF-372). Kept apart from other database errors, which all reach the
   * client as the same INTERNAL_ERROR.
   */
  DB_POOL_ACQUIRE_TIMEOUTS: 'trakwyn.db.pool_acquire_timeouts',
  /**
   * A statement, lock wait or open transaction the server cut off — attribute:
   * kind (JEF-703). The limits are `DATABASE.*_TIMEOUT_MS`, set on the Neon role.
   */
  DB_TIMEOUTS: 'trakwyn.db.timeouts',
  /** A request a rate limiter rejected — attributes: route, subject (JEF-350). */
  RATE_LIMITED: 'trakwyn.security.rate_limited',
  /** A URL `OutboundUrlPolicy` refused — attributes: reason, purpose (JEF-350). */
  OUTBOUND_URL_REFUSED: 'trakwyn.security.outbound_url.refused',
  /** One Brevo send attempt — attributes: template, outcome (JEF-356). */
  EMAILS_SENT: 'trakwyn.email.sent',
  /** A row written to the `SecurityEvent` audit table — attributes: event_type (JEF-354). */
  SECURITY_EVENTS: 'trakwyn.security.events',
  /**
   * One MCP or chat tool call — attributes: surface, tool, outcome (JEF-365).
   * `tool` is a catalogue name or `unknown`, never what a client made up.
   */
  TOOL_CALLS: 'trakwyn.tool.calls',
  /** A write tool refused to a read-scoped MCP token — attributes: tool, scope (JEF-365). */
  MCP_TOOL_REFUSED: 'trakwyn.mcp.tool_refused',
  /** A document the schema refused to validate — attributes: client, client_version (JEF-472). Shows an old build dying out, or not. */
  GRAPHQL_VALIDATION_FAILURES: 'trakwyn.graphql.validation_failures',
  /** A hosted AI call refused by the daily spend breaker — attribute: reason (JEF-449). */
  HOSTED_AI_BREAKER_OPEN: 'trakwyn.hosted_ai.breaker_open',
  /** A hosted model's health circuit changed state — attributes: model, from, to (JEF-504). Not the spend breaker. */
  HOSTED_AI_CIRCUIT_TRANSITIONS: 'trakwyn.hosted_ai.circuit_transitions',
  /** A hosted call refused because its model's circuit is open — attribute: model (JEF-504). */
  HOSTED_AI_CIRCUIT_SHORT_CIRCUITS: 'trakwyn.hosted_ai.circuit_short_circuits',
  /** One LLM call through `forUser` — attributes: provider, model, operation, outcome, error_kind (JEF-113). */
  LLM_CALLS: 'trakwyn.llm.calls',
  /** Tokens an LLM call used — attributes: provider, direction (JEF-113). */
  LLM_TOKENS: 'trakwyn.llm.tokens',
  /** Provider latency of one LLM call, in ms — same attributes as `LLM_CALLS` (JEF-113). */
  LLM_DURATION: 'trakwyn.llm.duration',
  /** Estimated spend of LLM calls, in micro-USD — attributes: provider, model, feature, source (JEF-444). Unpriced models add nothing. */
  LLM_COST_MICROS: 'trakwyn.llm.cost_micros',
  /** Cost of platform calls from Workers AI's own neurons, in micro-USD — attributes: model, feature (JEF-497). Chart beside `LLM_COST_MICROS`. */
  LLM_NEURON_COST_MICROS: 'trakwyn.llm.neuron_cost_micros',
  /** A platform call whose neurons-based cost and price-table estimate disagree beyond tolerance — attributes: model, direction (JEF-497). */
  LLM_COST_MISMATCH: 'trakwyn.llm.cost_mismatch',
} as const;

/** Which Redis-backed subsystem a resilience event came from. */
export type MetricComponent = 'cache' | 'rate_limit' | 'session_blocklist';

/** Why a call fell back to its fail-open path. */
export type FailOpenReason = 'error' | 'circuit_open';

/**
 * What a rate-limit bucket is keyed on, as a category rather than the value
 * (JEF-350). The raw key holds a user id, an email or an IP address; only
 * which *kind* of subject was limited is ever recorded.
 */
export type RateLimitSubject = 'user' | 'ip' | 'email' | 'unknown';

/** Why `OutboundUrlPolicy` refused a URL — one stable code per rejection branch. */
export type OutboundUrlRefusalReason =
  | 'invalid_url'
  | 'unsupported_scheme'
  | 'embedded_credentials'
  | 'insecure_provider_url'
  | 'blocked_port'
  | 'reserved_hostname'
  | 'unresolvable_host'
  | 'private_address';

/**
 * Where a connection acquire timed out: `queued` behind a saturated pool, or
 * `connecting` a new client (Neon waking, the network).
 */
export type PoolAcquirePhase = 'queued' | 'connecting';

/** Which server-side limit cut a session off (JEF-703): `statement_timeout`, `lock_timeout` or `idle_in_transaction_session_timeout`. */
export type DatabaseTimeoutKind = 'statement' | 'lock' | 'idle_in_transaction';

/** The pool's own counts at one moment — pg's `totalCount`, `idleCount` and `waitingCount`. */
export interface DatabasePoolState {
  total: number;
  idle: number;
  waiting: number;
}

/** Which transactional email a send was — one per `IEmailService` method (JEF-356). */
export type EmailTemplate =
  | 'follow_up_reminder'
  | 'weekly_digest'
  | 'password_reset'
  | 'email_verification'
  | 'backup_email_verification'
  | 'new_device_login_alert'
  | 'step_up_code'
  | 'account_deletion_confirmation'
  | 'account_deletion_scheduled'
  | 'account_deletion_cancelled';

/** Whether the provider accepted the message. `failed` covers a non-2xx answer and a request that never got one. */
export type EmailOutcome = 'sent' | 'failed';

/** `complete()` or `completeWithToolsStream()` — the two `ILLMProvider` methods (JEF-113). */
export type LlmOperation = 'complete' | 'stream';

/**
 * How an LLM call ended. `aborted` is a stream the consumer stopped before
 * `done` (client disconnect, idle timeout) — not a provider fault, so it is
 * kept apart from `error` rather than inflating the error rate.
 */
export type LlmCallOutcome = 'success' | 'error' | 'aborted';

/** Which side of a call a token count is for. The cache directions break `input` down, as `LLMUsage` does. */
export type LlmTokenDirection = 'input' | 'output' | 'cache_read' | 'cache_write';

/** Which way the price-table estimate missed the neurons-based cost (JEF-497). */
export type CostMismatchDirection = 'over' | 'under';

/** The cost of one priced LLM call, as `recordLlmCost` receives it (JEF-444). Bounded labels and a number, no content. */
export interface LlmCostMetric {
  provider: string;
  model: string | null;
  feature: string;
  source: string;
  /** The hosted model tier (JEF-448); absent on the user's own key. */
  tier?: string;
  costMicros: number;
}

/** One LLM call, as `recordLlmCall` receives it. No content: every field is a bounded label or a number. */
export interface LlmCallMetric {
  provider: string;
  model: string | null;
  operation: LlmOperation;
  outcome: LlmCallOutcome;
  /** `LlmProviderError.kind` on a provider refusal; null otherwise. */
  errorKind: LlmProviderErrorKind | null;
  durationMs: number;
}

/**
 * Counters for cache effectiveness and Redis resilience (JEF-129), and for
 * the security mechanisms that would otherwise refuse a request silently
 * (JEF-350).
 *
 * An interface rather than direct OTel calls so tests can assert on
 * recorded events by injecting a fake, the same way `CircuitBreaker` is
 * injectable into the classes that use it.
 */
export type GraphqlClientKind = 'mobile' | 'extension' | 'other';

/** Why the hosted AI breaker refused a call (JEF-449). */
export type BreakerOpenReason = 'over_budget' | 'store_error';

export interface IMetrics {
  recordCacheHit(): void;
  recordCacheMiss(): void;
  /** A Redis call failed (or was short-circuited) and the caller degraded gracefully instead of erroring. */
  recordFailOpen(component: MetricComponent, reason: FailOpenReason): void;
  recordCircuitTransition(component: MetricComponent, from: string, to: string): void;
  /**
   * The Postgres pool reported an error on an idle client — its socket was
   * closed from the other end (JEF-351). Charted alongside the fail-open
   * counters for the same reason: the pool recovers on its own, so without a
   * count a worsening rate is invisible.
   */
  recordDatabasePoolError(): void;
  /**
   * Report the pool's connection and waiting counts as gauges, by calling
   * `read` at every metric export (JEF-372). Called once per pool.
   */
  observeDatabasePool(read: () => DatabasePoolState): void;
  /** A query never got a connection within POOL_CONNECTION_TIMEOUT_MS (JEF-372). */
  recordDatabasePoolAcquireTimeout(phase: PoolAcquirePhase): void;
  /** The server cancelled a statement or lock wait, or ended an idle transaction, at its limit (JEF-703). */
  recordDatabaseTimeout(kind: DatabaseTimeoutKind): void;
  /** A rate limiter rejected a request (JEF-350). `route` and `subject` are both bounded sets. */
  recordRateLimited(route: string, subject: RateLimitSubject): void;
  /** `OutboundUrlPolicy` refused to let the server connect somewhere (JEF-350). */
  recordOutboundUrlRefused(reason: OutboundUrlRefusalReason, purpose: OutboundUrlPurpose): void;
  /** One attempt to hand an email to the provider (JEF-356). No recipient: `template` is the only label. */
  recordEmailSent(template: EmailTemplate, outcome: EmailOutcome): void;
  /** A security event was written to the audit table (JEF-354). `type` is a bounded set. */
  recordSecurityEvent(type: SecurityEventType): void;
  /** One MCP or chat tool call and how it ended (JEF-365). `tool` is already bounded to the catalogue. */
  recordToolCall(surface: ToolSurface, tool: string, outcome: ToolCallOutcome): void;
  /** A write tool refused to an MCP token whose scope does not cover it (JEF-365). */
  recordMcpToolRefused(tool: string, scope: ApiTokenScope): void;
  /** A GraphQL document failed validation against the schema (JEF-472). `clientVersion` is only known for the mobile app. */
  recordGraphqlValidationFailure(client: GraphqlClientKind, clientVersion?: string): void;
  /** One LLM call finished, succeeded or not — counted and timed (JEF-113). */
  recordLlmCall(call: LlmCallMetric): void;
  /** Tokens one LLM call used in one direction (JEF-113). */
  recordLlmTokens(provider: string, direction: LlmTokenDirection, count: number): void;
  recordLlmCost(cost: LlmCostMetric): void;
  /** What Workers AI's neurons say a platform call cost (JEF-497). */
  recordLlmNeuronCost(model: string | null, feature: string, costMicros: number): void;
  /** The estimate is `over` or `under` the neurons-based cost beyond tolerance (JEF-497). */
  recordLlmCostMismatch(model: string | null, direction: CostMismatchDirection): void;
  /** The daily spend breaker refused a hosted AI call (JEF-449). */
  recordHostedAiBreakerOpen(reason: BreakerOpenReason): void;
  /** A hosted model's health circuit moved between closed, open and half-open (JEF-504). */
  recordHostedAiCircuitTransition(model: string, from: string, to: string): void;
  /** A hosted call was refused without a request because its model's circuit is open (JEF-504). */
  recordHostedAiCircuitShortCircuit(model: string): void;
}

/** Used in tests and wherever metrics are irrelevant. */
export const noopMetrics: IMetrics = {
  recordCacheHit: () => {},
  recordCacheMiss: () => {},
  recordFailOpen: () => {},
  recordCircuitTransition: () => {},
  recordDatabasePoolError: () => {},
  observeDatabasePool: () => {},
  recordDatabasePoolAcquireTimeout: () => {},
  recordDatabaseTimeout: () => {},
  recordRateLimited: () => {},
  recordOutboundUrlRefused: () => {},
  recordEmailSent: () => {},
  recordSecurityEvent: () => {},
  recordToolCall: () => {},
  recordMcpToolRefused: () => {},
  recordGraphqlValidationFailure: () => {},
  recordLlmCall: () => {},
  recordLlmTokens: () => {},
  recordLlmCost: () => {},
  recordLlmNeuronCost: () => {},
  recordLlmCostMismatch: () => {},
  recordHostedAiBreakerOpen: () => {},
  recordHostedAiCircuitTransition: () => {},
  recordHostedAiCircuitShortCircuit: () => {},
};

/**
 * OTel-backed IMetrics, exported to the same Axiom metrics dataset the rest
 * of the observability stack uses (see tracing.ts).
 *
 * Counters are created lazily on first use, not at module load: the OTel
 * SDK is started by `startObservability()` in index.ts, and a meter obtained
 * before that would be a no-op that never upgrades. Deferring until the
 * first recorded event guarantees the SDK is live by then. When metrics
 * aren't configured at all (local dev, tests) `getMeter` yields a no-op
 * meter, so this stays safe and allocation-cheap either way.
 */
class OtelMetrics implements IMetrics {
  private cacheHits?: Counter;
  private cacheMisses?: Counter;
  private failOpens?: Counter;
  private circuitTransitions?: Counter;
  private databasePoolErrors?: Counter;
  private databasePoolAcquireTimeouts?: Counter;
  private databaseTimeouts?: Counter;
  private rateLimited?: Counter;
  private outboundUrlRefused?: Counter;
  private emailsSent?: Counter;
  private securityEvents?: Counter;
  private toolCalls?: Counter;
  private mcpToolRefused?: Counter;
  private graphqlValidationFailures?: Counter;
  private llmCalls?: Counter;
  private llmTokens?: Counter;
  private llmCost?: Counter;
  private llmNeuronCost?: Counter;
  private llmCostMismatch?: Counter;
  private hostedAiBreakerOpen?: Counter;
  private hostedAiCircuitTransitions?: Counter;
  private hostedAiCircuitShortCircuits?: Counter;
  private llmDuration?: Histogram;

  private get meter() {
    return metrics.getMeter(AXIOM.SERVICE_NAME);
  }

  recordCacheHit(): void {
    this.cacheHits ??= this.meter.createCounter(METRICS.CACHE_HITS, {
      description: 'Cache reads served without invoking the underlying fetch',
    });
    this.cacheHits.add(1);
  }

  recordCacheMiss(): void {
    this.cacheMisses ??= this.meter.createCounter(METRICS.CACHE_MISSES, {
      description: 'Cache reads that fell through to the underlying fetch',
    });
    this.cacheMisses.add(1);
  }

  recordFailOpen(component: MetricComponent, reason: FailOpenReason): void {
    this.failOpens ??= this.meter.createCounter(METRICS.REDIS_FAIL_OPEN, {
      description: 'Redis calls that degraded gracefully instead of failing the request',
    });
    this.failOpens.add(1, { component, reason });
  }

  recordCircuitTransition(component: MetricComponent, from: string, to: string): void {
    this.circuitTransitions ??= this.meter.createCounter(METRICS.CIRCUIT_TRANSITIONS, {
      description: 'Circuit breaker state changes',
    });
    this.circuitTransitions.add(1, { component, from, to });
  }

  recordDatabasePoolError(): void {
    this.databasePoolErrors ??= this.meter.createCounter(METRICS.DB_POOL_ERRORS, {
      description: 'Postgres pool errors on an idle client, whose connection was already discarded',
    });
    this.databasePoolErrors.add(1);
  }

  observeDatabasePool(read: () => DatabasePoolState): void {
    const connections = this.meter.createObservableGauge(METRICS.DB_POOL_CONNECTIONS, {
      description: 'Postgres pool connections, by state',
      unit: '{connection}',
    });
    const waiting = this.meter.createObservableGauge(METRICS.DB_POOL_WAITING_REQUESTS, {
      description: 'Requests waiting for a Postgres pool connection',
      unit: '{request}',
    });
    // One batch callback, so the three numbers come from a single read of
    // the pool and always add up.
    this.meter.addBatchObservableCallback(
      (result) => {
        const { total, idle, waiting: queued } = read();
        result.observe(connections, total - idle, { state: 'used' });
        result.observe(connections, idle, { state: 'idle' });
        result.observe(waiting, queued);
      },
      [connections, waiting],
    );
  }

  recordDatabasePoolAcquireTimeout(phase: PoolAcquirePhase): void {
    this.databasePoolAcquireTimeouts ??= this.meter.createCounter(
      METRICS.DB_POOL_ACQUIRE_TIMEOUTS,
      {
        description: 'Queries that failed because no Postgres connection was acquired in time',
      },
    );
    this.databasePoolAcquireTimeouts.add(1, { phase });
  }

  recordDatabaseTimeout(kind: DatabaseTimeoutKind): void {
    this.databaseTimeouts ??= this.meter.createCounter(METRICS.DB_TIMEOUTS, {
      description:
        'Postgres statements, lock waits and idle transactions cut off by a server limit',
    });
    this.databaseTimeouts.add(1, { kind });
  }

  recordRateLimited(route: string, subject: RateLimitSubject): void {
    this.rateLimited ??= this.meter.createCounter(METRICS.RATE_LIMITED, {
      description: 'Requests rejected by a rate limiter',
    });
    this.rateLimited.add(1, { route, subject });
  }

  recordOutboundUrlRefused(reason: OutboundUrlRefusalReason, purpose: OutboundUrlPurpose): void {
    this.outboundUrlRefused ??= this.meter.createCounter(METRICS.OUTBOUND_URL_REFUSED, {
      description: 'Outbound URLs refused before the server connected to them',
    });
    this.outboundUrlRefused.add(1, { reason, purpose });
  }

  recordEmailSent(template: EmailTemplate, outcome: EmailOutcome): void {
    this.emailsSent ??= this.meter.createCounter(METRICS.EMAILS_SENT, {
      description: 'Transactional emails handed to the provider, by template and outcome',
    });
    this.emailsSent.add(1, { template, outcome });
  }

  recordSecurityEvent(type: SecurityEventType): void {
    this.securityEvents ??= this.meter.createCounter(METRICS.SECURITY_EVENTS, {
      description: 'Security events written to the audit table, by type',
    });
    this.securityEvents.add(1, { event_type: type });
  }

  recordToolCall(surface: ToolSurface, tool: string, outcome: ToolCallOutcome): void {
    this.toolCalls ??= this.meter.createCounter(METRICS.TOOL_CALLS, {
      description: 'MCP and chat tool calls, by surface, tool and outcome',
    });
    this.toolCalls.add(1, { surface, tool, outcome });
  }

  recordMcpToolRefused(tool: string, scope: ApiTokenScope): void {
    this.mcpToolRefused ??= this.meter.createCounter(METRICS.MCP_TOOL_REFUSED, {
      description: 'Write tools refused to an MCP token whose scope does not cover them',
    });
    this.mcpToolRefused.add(1, { tool, scope });
  }

  recordGraphqlValidationFailure(client: GraphqlClientKind, clientVersion?: string): void {
    this.graphqlValidationFailures ??= this.meter.createCounter(
      METRICS.GRAPHQL_VALIDATION_FAILURES,
      { description: 'GraphQL documents that failed schema validation' },
    );
    this.graphqlValidationFailures.add(1, { client, client_version: clientVersion ?? 'unknown' });
  }

  recordLlmCall({
    provider,
    model,
    operation,
    outcome,
    errorKind,
    durationMs,
  }: LlmCallMetric): void {
    this.llmCalls ??= this.meter.createCounter(METRICS.LLM_CALLS, {
      description: "LLM calls made on a user's key, by provider, model and outcome",
    });
    this.llmDuration ??= this.meter.createHistogram(METRICS.LLM_DURATION, {
      description: 'Provider latency of LLM calls',
      unit: 'ms',
    });
    const attributes = {
      provider,
      model: model ?? 'unknown',
      operation,
      outcome,
      ...(errorKind ? { error_kind: errorKind } : {}),
    };
    this.llmCalls.add(1, attributes);
    this.llmDuration.record(durationMs, attributes);
  }

  recordLlmTokens(provider: string, direction: LlmTokenDirection, count: number): void {
    this.llmTokens ??= this.meter.createCounter(METRICS.LLM_TOKENS, {
      description: "Tokens used by LLM calls on a user's key, by provider and direction",
    });
    this.llmTokens.add(count, { provider, direction });
  }

  recordLlmCost({ provider, model, feature, source, tier, costMicros }: LlmCostMetric): void {
    this.llmCost ??= this.meter.createCounter(METRICS.LLM_COST_MICROS, {
      description:
        'Estimated cost of LLM calls in micro-USD, by provider, model, feature, source and tier',
    });
    this.llmCost.add(costMicros, {
      provider,
      model: model ?? 'unknown',
      feature,
      source,
      tier: tier ?? 'none',
    });
  }

  recordLlmNeuronCost(model: string | null, feature: string, costMicros: number): void {
    this.llmNeuronCost ??= this.meter.createCounter(METRICS.LLM_NEURON_COST_MICROS, {
      description: "Cost of platform LLM calls from Workers AI's neurons, in micro-USD",
    });
    this.llmNeuronCost.add(costMicros, { model: model ?? 'unknown', feature });
  }

  recordLlmCostMismatch(model: string | null, direction: CostMismatchDirection): void {
    this.llmCostMismatch ??= this.meter.createCounter(METRICS.LLM_COST_MISMATCH, {
      description:
        'Platform LLM calls whose price-table estimate and neurons-based cost disagree, by model and direction',
    });
    this.llmCostMismatch.add(1, { model: model ?? 'unknown', direction });
  }

  recordHostedAiBreakerOpen(reason: BreakerOpenReason): void {
    this.hostedAiBreakerOpen ??= this.meter.createCounter(METRICS.HOSTED_AI_BREAKER_OPEN, {
      description: 'Hosted AI calls refused by the daily spend breaker, by reason',
    });
    this.hostedAiBreakerOpen.add(1, { reason });
  }

  recordHostedAiCircuitTransition(model: string, from: string, to: string): void {
    this.hostedAiCircuitTransitions ??= this.meter.createCounter(
      METRICS.HOSTED_AI_CIRCUIT_TRANSITIONS,
      { description: 'Hosted AI model health circuit state changes, by model' },
    );
    this.hostedAiCircuitTransitions.add(1, { model, from, to });
  }

  recordHostedAiCircuitShortCircuit(model: string): void {
    this.hostedAiCircuitShortCircuits ??= this.meter.createCounter(
      METRICS.HOSTED_AI_CIRCUIT_SHORT_CIRCUITS,
      {
        description: 'Hosted AI calls refused without a request because the model circuit is open',
      },
    );
    this.hostedAiCircuitShortCircuits.add(1, { model });
  }
}

/** The shared instance wired into production code paths. */
export const otelMetrics: IMetrics = new OtelMetrics();
