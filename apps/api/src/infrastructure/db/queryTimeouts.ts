import type pg from 'pg';
import { DATABASE } from '#src/infrastructure/config/constants.js';
import type { DatabaseTimeoutKind, IMetrics } from '#src/infrastructure/observability/metrics.js';
import type { ILogger } from '#src/use-cases/ports/ILogger.js';

/**
 * The SQLSTATEs the three server-side limits fail with (JEF-703), and the log
 * event for any of them. The limits themselves are set on the Neon role, not
 * here: see `DATABASE.STATEMENT_TIMEOUT_MS`.
 *
 * Matched by code alone. `57014` is also what a cancel request produces and
 * `55P03` what `NOWAIT` produces, but the API sends neither, so here they
 * can only be the timeouts.
 *
 * Kept beside their only reader rather than in `DATABASE`, as
 * `POOL_ACQUIRE_TIMEOUT` is.
 */
export const DATABASE_TIMEOUT = {
  CODE: {
    /** `query_canceled`: `statement_timeout` cancelled a running statement. */
    STATEMENT: '57014',
    /** `lock_not_available`: `lock_timeout` gave up waiting for a lock. */
    LOCK: '55P03',
    /** `idle_in_transaction_session_timeout`: the server ended a session left open in a transaction. */
    IDLE_IN_TRANSACTION: '25P03',
  },
  EVENT: 'db.timeout',
} as const;

const KIND_BY_CODE: Readonly<Record<string, DatabaseTimeoutKind>> = {
  [DATABASE_TIMEOUT.CODE.STATEMENT]: 'statement',
  [DATABASE_TIMEOUT.CODE.LOCK]: 'lock',
  [DATABASE_TIMEOUT.CODE.IDLE_IN_TRANSACTION]: 'idle_in_transaction',
};

const LIMIT_MS: Readonly<Record<DatabaseTimeoutKind, number>> = {
  statement: DATABASE.STATEMENT_TIMEOUT_MS,
  lock: DATABASE.LOCK_TIMEOUT_MS,
  idle_in_transaction: DATABASE.IDLE_IN_TRANSACTION_SESSION_TIMEOUT_MS,
};

const MESSAGE: Readonly<Record<DatabaseTimeoutKind, string>> = {
  statement: 'Postgres: statement cancelled by statement_timeout',
  lock: 'Postgres: gave up waiting for a lock (lock_timeout)',
  idle_in_transaction: 'Postgres: session ended by idle_in_transaction_session_timeout',
};

/** Which of the three limits `err` is, or null for any other failure. */
export function databaseTimeoutKind(err: unknown): DatabaseTimeoutKind | null {
  if (typeof err !== 'object' || err === null) return null;
  const { code } = err as { code?: unknown };
  return typeof code === 'string' ? (KIND_BY_CODE[code] ?? null) : null;
}

/** The parts of a `pg.PoolClient` this module wraps or listens on. */
export type InstrumentableClient = Pick<pg.PoolClient, 'query' | 'on' | 'release'>;

interface Deps {
  logger: ILogger;
  metrics: IMetrics;
}

type QueryCallback = (err: Error | undefined, result: unknown) => void;

/** Clients already wrapped, and the ones checked out right now. */
const instrumented = new WeakSet<object>();
const checkedOut = new WeakSet<object>();

function isThenable(value: unknown): value is Promise<unknown> {
  return typeof (value as { then?: unknown } | null)?.then === 'function';
}

/**
 * Counts and logs every statement, lock or idle-in-transaction timeout on
 * `client` (JEF-703), and keeps an error on it from crashing the process
 * while it is checked out. Called on every checkout; a client is wrapped
 * once, the first time, since the pool hands the same clients out again.
 *
 * Two ways an error arrives:
 *
 * - **As a query's failure** (`57014`, `55P03`). `client.query` is wrapped,
 *   in both the promise form Drizzle uses and the callback form `pool.query`
 *   uses, and the error is passed on unchanged.
 * - **As an `'error'` event** (`25P03`). The server ends an idle-in-transaction
 *   session while no query is running, so pg has nothing to reject and emits
 *   `'error'` on the client instead. pg-pool listens only while the client is
 *   idle in the pool; on a checked-out client nothing did, and an unhandled
 *   `'error'` exits the process, which is what turned one leaked transaction
 *   into a dead instance. This listener covers the checked-out stretch only
 *   (the pool's own `'error'` handler covers the rest) and logs anything that
 *   is not a timeout as an error. Through Neon's pooler the client may see the
 *   pooler drop the connection rather than the `25P03` itself, which lands
 *   in that second, generic line.
 *
 * Only the error is logged, through the allow-listing serializer: never the
 * SQL or its parameters.
 */
function instrumentClient(client: InstrumentableClient, { logger, metrics }: Deps): void {
  if (instrumented.has(client)) return;
  instrumented.add(client);

  const record = (err: unknown): boolean => {
    const kind = databaseTimeoutKind(err);
    if (!kind) return false;
    metrics.recordDatabaseTimeout(kind);
    logger.warn(MESSAGE[kind], err, {
      event: DATABASE_TIMEOUT.EVENT,
      kind,
      limitMs: LIMIT_MS[kind],
    });
    return true;
  };

  const query = client.query.bind(client) as (...args: unknown[]) => unknown;
  const wrappedQuery = (...args: unknown[]): unknown => {
    const last = args[args.length - 1];
    if (typeof last === 'function') {
      const callback = last as QueryCallback;
      return query(...args.slice(0, -1), (err: Error | undefined, result: unknown) => {
        if (err) record(err);
        callback(err, result);
      });
    }
    const result = query(...args);
    if (!isThenable(result)) return result;
    return result.catch((err: unknown) => {
      record(err);
      throw err;
    });
  };
  client.query = wrappedQuery as pg.PoolClient['query'];

  // pg emits once for the server's error and again when the socket then
  // closes. The client is unusable after the first, so only that one counts.
  let failed = false;
  client.on('error', (err: Error) => {
    if (!checkedOut.has(client) || failed) return;
    failed = true;
    if (record(err)) return;
    logger.error('Postgres pool: checked-out client error', err);
  });
}

/**
 * What `instrumentPool` calls on every successful checkout: wraps the client
 * the first time, and marks it checked out until its `release` is called.
 * pg-pool sets a fresh `release` on every checkout, so that one is wrapped
 * every time.
 */
export function instrumentCheckout(client: InstrumentableClient, deps: Deps): void {
  instrumentClient(client, deps);
  checkedOut.add(client);
  const release = client.release.bind(client);
  client.release = ((err?: Error | boolean) => {
    checkedOut.delete(client);
    return release(err);
  }) as pg.PoolClient['release'];
}
