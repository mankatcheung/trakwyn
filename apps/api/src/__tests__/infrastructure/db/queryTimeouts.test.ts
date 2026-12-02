import { EventEmitter } from 'node:events';
import pg from 'pg';
import { describe, it, expect, vi } from 'vitest';
import { DATABASE } from '#src/infrastructure/config/constants.js';
import {
  DATABASE_TIMEOUT,
  databaseTimeoutKind,
  instrumentCheckout,
  type InstrumentableClient,
} from '#src/infrastructure/db/queryTimeouts.js';
import { instrumentPool } from '#src/infrastructure/db/poolInstrumentation.js';
import { makeFakeMetrics } from '#src/__tests__/helpers/fakeMetrics.js';
import { makeLogger } from '#src/__tests__/helpers/mocks/infrastructure.js';

/** A server error the way pg reports one: a `DatabaseError` carrying the SQLSTATE. */
function serverError(code: string, message: string): pg.DatabaseError {
  const err = new pg.DatabaseError(message, message.length, 'error');
  err.code = code;
  return err;
}

const statementTimeout = () =>
  serverError(DATABASE_TIMEOUT.CODE.STATEMENT, 'canceling statement due to statement timeout');
const lockTimeout = () =>
  serverError(DATABASE_TIMEOUT.CODE.LOCK, 'canceling statement due to lock timeout');
const idleTimeout = () =>
  serverError(
    DATABASE_TIMEOUT.CODE.IDLE_IN_TRANSACTION,
    'terminating connection due to idle-in-transaction timeout',
  );

/** A checked-out client whose `query` does what the test says. */
class FakeClient extends EventEmitter {
  constructor(public query: InstrumentableClient['query']) {
    super();
  }
  release = vi.fn();
}

function checkOut(query: (...args: unknown[]) => unknown) {
  const client = new FakeClient(query as InstrumentableClient['query']);
  const logger = makeLogger();
  const metrics = makeFakeMetrics();
  instrumentCheckout(client as unknown as InstrumentableClient, { logger, metrics });
  return { client, logger, metrics };
}

describe('databaseTimeoutKind', () => {
  it('maps the three SQLSTATEs to the limit that raised them', () => {
    expect(databaseTimeoutKind(statementTimeout())).toBe('statement');
    expect(databaseTimeoutKind(lockTimeout())).toBe('lock');
    expect(databaseTimeoutKind(idleTimeout())).toBe('idle_in_transaction');
  });

  it('is null for every other failure', () => {
    expect(databaseTimeoutKind(serverError('23505', 'duplicate key'))).toBeNull();
    expect(databaseTimeoutKind(new Error('Connection terminated unexpectedly'))).toBeNull();
    expect(databaseTimeoutKind({ code: 57014 })).toBeNull();
    expect(databaseTimeoutKind(DATABASE_TIMEOUT.CODE.STATEMENT)).toBeNull();
    expect(databaseTimeoutKind(undefined)).toBeNull();
  });
});

describe('instrumentCheckout (JEF-703)', () => {
  it('counts and logs a statement timeout from the promise form, and still rejects with it', async () => {
    const err = statementTimeout();
    const { client, logger, metrics } = checkOut(vi.fn().mockRejectedValue(err));

    await expect(client.query('SELECT pg_sleep(60)')).rejects.toBe(err);

    expect(metrics.databaseTimeouts).toEqual(['statement']);
    // The limit that applied, and the error through the allow-listing
    // serializer; nothing about the statement or its parameters.
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('statement_timeout'), err, {
      event: DATABASE_TIMEOUT.EVENT,
      kind: 'statement',
      limitMs: DATABASE.STATEMENT_TIMEOUT_MS,
    });
  });

  it('counts a lock timeout from the callback form, which pool.query uses', () => {
    const err = lockTimeout();
    const { client, metrics, logger } = checkOut((...args: unknown[]) =>
      (args[2] as (e: Error) => void)(err),
    );

    const callback = vi.fn();
    (client.query as unknown as (...args: unknown[]) => void)('UPDATE x', [], callback);

    expect(callback).toHaveBeenCalledWith(err, undefined);
    expect(metrics.databaseTimeouts).toEqual(['lock']);
    expect(logger.warn).toHaveBeenCalledWith(expect.any(String), err, {
      event: DATABASE_TIMEOUT.EVENT,
      kind: 'lock',
      limitMs: DATABASE.LOCK_TIMEOUT_MS,
    });
  });

  it('leaves successful queries and other failures uncounted and unlogged', async () => {
    const result = { rows: [] };
    const ok = checkOut(vi.fn().mockResolvedValue(result));
    await expect(ok.client.query('SELECT 1')).resolves.toBe(result);

    const failing = checkOut(vi.fn().mockRejectedValue(serverError('23505', 'duplicate key')));
    await expect(failing.client.query('INSERT')).rejects.toThrow('duplicate key');

    expect([...ok.metrics.databaseTimeouts, ...failing.metrics.databaseTimeouts]).toEqual([]);
    expect(failing.logger.warn).not.toHaveBeenCalled();
  });

  it('wraps a client once, however many times the pool hands it out', async () => {
    const client = new FakeClient(
      vi.fn().mockRejectedValue(statementTimeout()) as InstrumentableClient['query'],
    );
    const deps = { logger: makeLogger(), metrics: makeFakeMetrics() };
    instrumentCheckout(client as unknown as InstrumentableClient, deps);
    instrumentCheckout(client as unknown as InstrumentableClient, deps);

    await expect(client.query('SELECT 1')).rejects.toThrow();

    expect(deps.metrics.databaseTimeouts).toEqual(['statement']);
    expect(client.listenerCount('error')).toBe(1);
  });

  /**
   * The server ends an idle-in-transaction session while no query runs, so pg
   * emits 'error' on the client. Nothing listened while it was checked out,
   * and an unhandled 'error' exits the process.
   */
  it('counts the idle-in-transaction timeout from the client error event, without throwing', () => {
    const { client, logger, metrics } = checkOut(vi.fn());
    const err = idleTimeout();

    expect(() => client.emit('error', err)).not.toThrow();
    // pg's second event, for the socket the server then closed: the same failure.
    client.emit('error', new Error('Connection terminated unexpectedly'));

    expect(metrics.databaseTimeouts).toEqual(['idle_in_transaction']);
    expect(logger.error).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(expect.any(String), err, {
      event: DATABASE_TIMEOUT.EVENT,
      kind: 'idle_in_transaction',
      limitMs: DATABASE.IDLE_IN_TRANSACTION_SESSION_TIMEOUT_MS,
    });
  });

  it('logs any other error on a checked-out client instead of crashing on it', () => {
    const { client, logger, metrics } = checkOut(vi.fn());
    const err = new Error('Connection terminated unexpectedly');

    expect(() => client.emit('error', err)).not.toThrow();

    expect(metrics.databaseTimeouts).toEqual([]);
    expect(logger.error).toHaveBeenCalledWith('Postgres pool: checked-out client error', err);
  });

  it("leaves an idle client's errors to the pool's own handler once it is released", () => {
    const client = new FakeClient(vi.fn() as InstrumentableClient['query']);
    const release = client.release;
    const logger = makeLogger();
    const metrics = makeFakeMetrics();
    instrumentCheckout(client as unknown as InstrumentableClient, { logger, metrics });

    (client.release as () => void)();
    client.emit('error', idleTimeout());

    expect(release).toHaveBeenCalledOnce();
    expect(metrics.databaseTimeouts).toEqual([]);
    expect(logger.warn).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });
});

describe('instrumentPool and the installed pg-pool (JEF-703)', () => {
  /**
   * Drives the real pg-pool, so the wiring is covered too: `pool.query`
   * checks a client out through the instrumented `connect` and calls its
   * `query` in the callback form.
   */
  it('counts a timeout that reaches pool.query', async () => {
    const err = statementTimeout();
    class TimingOutClient extends EventEmitter {
      connect(cb: (err?: Error) => void) {
        cb();
      }
      query(_text: unknown, _values: unknown, cb: (e: Error) => void) {
        cb(err);
      }
      end(cb?: () => void) {
        cb?.();
      }
    }
    const pool = new pg.Pool({ Client: TimingOutClient as unknown as typeof pg.Client });
    const metrics = makeFakeMetrics();
    instrumentPool(pool, { logger: makeLogger(), metrics });

    await expect(pool.query('SELECT pg_sleep(60)')).rejects.toBe(err);
    expect(metrics.databaseTimeouts).toEqual(['statement']);

    await pool.end();
  });
});
