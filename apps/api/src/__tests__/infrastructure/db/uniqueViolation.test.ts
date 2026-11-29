import { describe, it, expect } from 'vitest';
import { isUniqueViolation } from '#src/infrastructure/db/uniqueViolation.js';

const KEY = 'User_email_lower_key';
const driverError = (code: string, constraint?: string) =>
  Object.assign(new Error('duplicate key value violates unique constraint'), { code, constraint });

describe('isUniqueViolation (JEF-705)', () => {
  it('recognises the driver error itself (node-postgres shape)', () => {
    expect(isUniqueViolation(driverError('23505', KEY), KEY)).toBe(true);
  });

  it('recognises the driver error as the cause of a drizzle query error', () => {
    const wrapped = Object.assign(new Error('Failed query: insert into "User"'), {
      cause: driverError('23505', KEY),
    });
    expect(isUniqueViolation(wrapped, KEY)).toBe(true);
  });

  it('ignores a unique violation on another constraint', () => {
    expect(isUniqueViolation(driverError('23505', 'User_pkey'), KEY)).toBe(false);
  });

  it('ignores other error codes on the same constraint', () => {
    expect(isUniqueViolation(driverError('23503', KEY), KEY)).toBe(false);
  });

  it('ignores values that are not errors', () => {
    expect(isUniqueViolation(undefined, KEY)).toBe(false);
    expect(isUniqueViolation('23505', KEY)).toBe(false);
  });
});
