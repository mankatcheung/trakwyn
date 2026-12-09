import { createHash } from 'crypto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { VerifyEmailUseCase } from '#src/use-cases/auth/VerifyEmailUseCase.js';
import {
  makeEmailVerificationToken,
  makeEmailVerificationTokenRepository,
} from '#src/__tests__/helpers/mocks/auth.js';
import { makeUserRepository } from '#src/__tests__/helpers/mocks/user.js';

const RAW_TOKEN = 'raw-verify-token';
const TOKEN_HASH = createHash('sha256').update(RAW_TOKEN).digest('hex');

describe('VerifyEmailUseCase', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws UNAUTHORIZED when no token matches the hash', async () => {
    const emailVerificationTokenRepository = makeEmailVerificationTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(null),
    });
    const userRepository = makeUserRepository();

    const err = await new VerifyEmailUseCase({
      userRepository,
      emailVerificationTokenRepository,
    })
      .execute({ token: RAW_TOKEN })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('throws UNAUTHORIZED when the token was already used', async () => {
    const verificationToken = makeEmailVerificationToken({
      tokenHash: TOKEN_HASH,
      usedAt: new Date('2024-01-01T00:30:00.000Z'),
    });
    const emailVerificationTokenRepository = makeEmailVerificationTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(verificationToken),
    });
    const userRepository = makeUserRepository();

    const err = await new VerifyEmailUseCase({
      userRepository,
      emailVerificationTokenRepository,
    })
      .execute({ token: RAW_TOKEN })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('throws UNAUTHORIZED when the token has expired', async () => {
    const verificationToken = makeEmailVerificationToken({
      tokenHash: TOKEN_HASH,
      expiresAt: new Date(Date.now() - 1000),
    });
    const emailVerificationTokenRepository = makeEmailVerificationTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(verificationToken),
    });
    const userRepository = makeUserRepository();

    const err = await new VerifyEmailUseCase({
      userRepository,
      emailVerificationTokenRepository,
    })
      .execute({ token: RAW_TOKEN })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('refuses an email-change link and leaves the account unverified (JEF-747)', async () => {
    // `requestEmailChange` mails this token to the NEW address; spending it here
    // would verify the account's current address, which nobody has proved.
    const emailChangeToken = makeEmailVerificationToken({
      id: 'verify-1',
      tokenHash: TOKEN_HASH,
      newEmail: 'new@example.com',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const emailVerificationTokenRepository = makeEmailVerificationTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(emailChangeToken),
    });
    const userRepository = makeUserRepository();

    const err = await new VerifyEmailUseCase({ userRepository, emailVerificationTokenRepository })
      .execute({ token: RAW_TOKEN })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect((err as Error).message).toBe('Invalid or expired verification link');
    expect(emailVerificationTokenRepository.markUsed).not.toHaveBeenCalled();
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('marks the user verified and the token used for a valid token', async () => {
    const verificationToken = makeEmailVerificationToken({
      id: 'verify-1',
      userId: 'user-1',
      tokenHash: TOKEN_HASH,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const emailVerificationTokenRepository = makeEmailVerificationTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(verificationToken),
    });
    const userRepository = makeUserRepository();

    await new VerifyEmailUseCase({ userRepository, emailVerificationTokenRepository }).execute({
      token: RAW_TOKEN,
    });

    expect(userRepository.update).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ emailVerifiedAt: expect.any(Date) }),
    );
    expect(emailVerificationTokenRepository.markUsed).toHaveBeenCalledWith('verify-1');
  });

  it('throws UNAUTHORIZED and leaves the user unverified when a concurrent use spent the link first', async () => {
    const verificationToken = makeEmailVerificationToken({
      id: 'verify-1',
      tokenHash: TOKEN_HASH,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const emailVerificationTokenRepository = makeEmailVerificationTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(verificationToken),
      markUsed: vi.fn().mockResolvedValue(false),
    });
    const userRepository = makeUserRepository();

    const err = await new VerifyEmailUseCase({ userRepository, emailVerificationTokenRepository })
      .execute({ token: RAW_TOKEN })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect((err as Error).message).toBe('Invalid or expired verification link');
    expect(userRepository.update).not.toHaveBeenCalled();
  });
});
