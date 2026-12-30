import { describe, expect, it } from 'vitest';
import {
  pseudonymousSessionId,
  pseudonymousUserId,
} from '#src/infrastructure/privacy/pseudonymousUserId.js';

describe('pseudonymousUserId', () => {
  it('is 16 hex characters, stable and distinct per user', () => {
    const hash = pseudonymousUserId('user-1');
    expect(hash).toMatch(/^[0-9a-f]{16}$/);
    expect(pseudonymousUserId('user-1')).toBe(hash);
    expect(pseudonymousUserId('user-2')).not.toBe(hash);
  });

  it('separates session hashes from user hashes for the same raw id', () => {
    expect(pseudonymousSessionId('same-id')).not.toBe(pseudonymousUserId('same-id'));
  });
});
