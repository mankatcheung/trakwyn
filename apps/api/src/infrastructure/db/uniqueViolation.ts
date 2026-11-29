import { DATABASE } from '#src/infrastructure/config/constants.js';

/** How far down a `.cause` chain to look; drizzle wraps the driver error once. */
const MAX_CAUSE_DEPTH = 5;

interface PgErrorFields {
  code?: unknown;
  constraint?: unknown;
  cause?: unknown;
}

/**
 * Whether `error` is a Postgres unique violation on `constraint` (JEF-705).
 *
 * Drizzle wraps the driver's error in a `DrizzleQueryError` whose `.cause` is
 * the node-postgres or PGlite error, and both of those carry `code` and
 * `constraint`. So the chain is walked rather than the top error read.
 */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < MAX_CAUSE_DEPTH && current; depth++) {
    if (typeof current !== 'object') return false;
    const fields = current as PgErrorFields;
    if (fields.code === DATABASE.UNIQUE_VIOLATION_CODE && fields.constraint === constraint) {
      return true;
    }
    current = fields.cause;
  }
  return false;
}
