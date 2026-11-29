import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DATABASE } from '#src/infrastructure/config/constants.js';

/**
 * The API's session limits are set on the Neon role by hand (JEF-703), with
 * the SQL in `infra/neon/README.md`, because the pooler refuses them as
 * connection options. This keeps that SQL and the `DATABASE` values, which
 * the timeout log lines report, the same numbers. It reads the README the way
 * `aiDataHandling.test.ts` reads Terraform.
 */

const README = readFileSync(join(process.cwd(), '..', '..', 'infra', 'neon', 'README.md'), 'utf8');

const LIMITS = {
  statement_timeout: DATABASE.STATEMENT_TIMEOUT_MS,
  lock_timeout: DATABASE.LOCK_TIMEOUT_MS,
  idle_in_transaction_session_timeout: DATABASE.IDLE_IN_TRANSACTION_SESSION_TIMEOUT_MS,
} as const;

describe('Neon role session limits (infra/neon/README.md)', () => {
  it.each(Object.entries(LIMITS))('sets %s to DATABASE’s %d ms', (setting, ms) => {
    const statements = [
      ...README.matchAll(new RegExp(`ALTER ROLE \\w+ SET ${setting} = '(\\d+)s';`, 'g')),
    ];

    expect(statements, `one ALTER ROLE … SET ${setting} in the README`).toHaveLength(1);
    expect(Number(statements[0][1]) * 1000).toBe(ms);
  });

  it('keeps every limit below Cloud Run’s request timeout', () => {
    const cloudRun = readFileSync(
      join(process.cwd(), '..', '..', 'infra', 'gcp', 'cloud_run.tf'),
      'utf8',
    );
    const requestTimeoutS = Number(/^\s*timeout\s*=\s*"(\d+)s"/m.exec(cloudRun)?.[1]);

    expect(requestTimeoutS).toBeGreaterThan(0);
    expect(DATABASE.STATEMENT_TIMEOUT_MS).toBeLessThan(requestTimeoutS * 1000);
  });
});
