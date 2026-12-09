import { createHash } from 'crypto';
import { makePasswordHasher } from '#src/__tests__/helpers/mocks/auth.js';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ResetPasswordUseCase } from '#src/use-cases/auth/ResetPasswordUseCase.js';
import {
  makePasswordResetToken,
  makePasswordResetTokenRepository,
} from '#src/__tests__/helpers/mocks/auth.js';
import { makeSessionRepository } from '#src/__tests__/helpers/mocks/sessions.js';
import { makeUserRepository } from '#src/__tests__/helpers/mocks/user.js';
import { makeApiTokenRepository } from '#src/__tests__/helpers/mocks/apiTokens.js';

const makeMcpTokenRepositories = () => ({
  mcpOAuthTokenRepository: {
    create: vi.fn(),
    findByTokenHash: vi.fn(),
    updateLastUsed: vi.fn(),
    revoke: vi.fn(),
    revokeFamily: vi.fn(),
    revokeAllForUser: vi.fn().mockResolvedValue([]),
  },
  mcpOAuthRefreshTokenRepository: {
    create: vi.fn(),
    findByTokenHash: vi.fn(),
    markUsed: vi.fn(),
    revokeFamily: vi.fn(),
    revokeAllForUser: vi.fn(),
  },
  mcpOAuthAuthorizationCodeRepository: {
    create: vi.fn(),
    findByCodeHash: vi.fn(),
    consume: vi.fn(),
    expirePendingForUser: vi.fn(),
  },
});

const passwordHasher = makePasswordHasher();

const RAW_TOKEN = 'raw-reset-token';
const TOKEN_HASH = createHash('sha256').update(RAW_TOKEN).digest('hex');

const makeDeps = (overrides?: object) => ({
  passwordHasher,
  userRepository: makeUserRepository(),
  passwordResetTokenRepository: makePasswordResetTokenRepository(),
  sessionRepository: makeSessionRepository(),
  apiTokenRepository: makeApiTokenRepository(),
  ...makeMcpTokenRepositories(),
  ...overrides,
});

describe('ResetPasswordUseCase', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws VALIDATION when the new password is too short', async () => {
    const userRepository = makeUserRepository();

    const err = await new ResetPasswordUseCase(makeDeps({ userRepository }))
      .execute({ token: RAW_TOKEN, newPassword: 'short1' })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('VALIDATION');
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('throws UNAUTHORIZED when no token matches the hash', async () => {
    const passwordResetTokenRepository = makePasswordResetTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(null),
    });
    const userRepository = makeUserRepository();

    const err = await new ResetPasswordUseCase(
      makeDeps({ userRepository, passwordResetTokenRepository }),
    )
      .execute({ token: RAW_TOKEN, newPassword: 'newPassword123' })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('throws UNAUTHORIZED when the token was already used', async () => {
    const resetToken = makePasswordResetToken({
      tokenHash: TOKEN_HASH,
      usedAt: new Date('2024-01-01T00:30:00.000Z'),
    });
    const passwordResetTokenRepository = makePasswordResetTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(resetToken),
    });
    const userRepository = makeUserRepository();

    const err = await new ResetPasswordUseCase(
      makeDeps({ userRepository, passwordResetTokenRepository }),
    )
      .execute({ token: RAW_TOKEN, newPassword: 'newPassword123' })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('throws UNAUTHORIZED when the token has expired', async () => {
    const resetToken = makePasswordResetToken({
      tokenHash: TOKEN_HASH,
      expiresAt: new Date(Date.now() - 1000),
    });
    const passwordResetTokenRepository = makePasswordResetTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(resetToken),
    });
    const userRepository = makeUserRepository();

    const err = await new ResetPasswordUseCase(
      makeDeps({ userRepository, passwordResetTokenRepository }),
    )
      .execute({ token: RAW_TOKEN, newPassword: 'newPassword123' })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('updates the password, marks the token used, and revokes all sessions for a valid token', async () => {
    const resetToken = makePasswordResetToken({
      id: 'reset-1',
      userId: 'user-1',
      tokenHash: TOKEN_HASH,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const passwordResetTokenRepository = makePasswordResetTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(resetToken),
    });
    const userRepository = makeUserRepository();
    const sessionRepository = makeSessionRepository();
    vi.mocked(passwordHasher.hash).mockResolvedValue('new-hashed-password' as never);

    await new ResetPasswordUseCase(
      makeDeps({ userRepository, passwordResetTokenRepository, sessionRepository }),
    ).execute({
      token: RAW_TOKEN,
      newPassword: 'newPassword123',
    });

    expect(passwordHasher.hash).toHaveBeenCalledWith('newPassword123');
    expect(userRepository.update).toHaveBeenCalledWith('user-1', {
      passwordHash: 'new-hashed-password',
    });
    expect(passwordResetTokenRepository.markUsed).toHaveBeenCalledWith('reset-1');
    expect(sessionRepository.revokeAllForUser).toHaveBeenCalledWith('user-1');
  });

  it('also deletes the user API tokens and revokes MCP access and refresh tokens (JEF-747)', async () => {
    const resetToken = makePasswordResetToken({
      id: 'reset-1',
      userId: 'user-1',
      tokenHash: TOKEN_HASH,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const passwordResetTokenRepository = makePasswordResetTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(resetToken),
    });
    const apiTokenRepository = makeApiTokenRepository();
    const {
      mcpOAuthTokenRepository,
      mcpOAuthRefreshTokenRepository,
      mcpOAuthAuthorizationCodeRepository,
    } = makeMcpTokenRepositories();

    await new ResetPasswordUseCase(
      makeDeps({
        passwordResetTokenRepository,
        apiTokenRepository,
        mcpOAuthTokenRepository,
        mcpOAuthRefreshTokenRepository,
        mcpOAuthAuthorizationCodeRepository,
      }),
    ).execute({ token: RAW_TOKEN, newPassword: 'newPassword123' });

    expect(apiTokenRepository.deleteAllForUser).toHaveBeenCalledWith('user-1');
    expect(mcpOAuthTokenRepository.revokeAllForUser).toHaveBeenCalledWith(
      'user-1',
      expect.any(Date),
    );
    expect(mcpOAuthRefreshTokenRepository.revokeAllForUser).toHaveBeenCalledWith(
      'user-1',
      expect.any(Date),
    );
    expect(mcpOAuthAuthorizationCodeRepository.expirePendingForUser).toHaveBeenCalledWith(
      'user-1',
      expect.any(Date),
    );
  });

  it('throws UNAUTHORIZED and changes nothing when a concurrent reset spent the link first', async () => {
    const resetToken = makePasswordResetToken({
      id: 'reset-1',
      userId: 'user-1',
      tokenHash: TOKEN_HASH,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const passwordResetTokenRepository = makePasswordResetTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(resetToken),
      markUsed: vi.fn().mockResolvedValue(false),
    });
    const userRepository = makeUserRepository();
    const sessionRepository = makeSessionRepository();

    const err = await new ResetPasswordUseCase(
      makeDeps({ userRepository, passwordResetTokenRepository, sessionRepository }),
    )
      .execute({ token: RAW_TOKEN, newPassword: 'newPassword123' })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect((err as Error).message).toBe('Invalid or expired reset link');
    expect(passwordResetTokenRepository.markUsed).toHaveBeenCalledWith('reset-1');
    expect(userRepository.update).not.toHaveBeenCalled();
    expect(sessionRepository.revokeAllForUser).not.toHaveBeenCalled();
  });

  it('revokes no API token or MCP grant when the link was already spent', async () => {
    const resetToken = makePasswordResetToken({
      tokenHash: TOKEN_HASH,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const passwordResetTokenRepository = makePasswordResetTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(resetToken),
      markUsed: vi.fn().mockResolvedValue(false),
    });
    const apiTokenRepository = makeApiTokenRepository();
    const {
      mcpOAuthTokenRepository,
      mcpOAuthRefreshTokenRepository,
      mcpOAuthAuthorizationCodeRepository,
    } = makeMcpTokenRepositories();

    await new ResetPasswordUseCase(
      makeDeps({
        passwordResetTokenRepository,
        apiTokenRepository,
        mcpOAuthTokenRepository,
        mcpOAuthRefreshTokenRepository,
        mcpOAuthAuthorizationCodeRepository,
      }),
    )
      .execute({ token: RAW_TOKEN, newPassword: 'newPassword123' })
      .catch(() => undefined);

    expect(apiTokenRepository.deleteAllForUser).not.toHaveBeenCalled();
    expect(mcpOAuthTokenRepository.revokeAllForUser).not.toHaveBeenCalled();
    expect(mcpOAuthRefreshTokenRepository.revokeAllForUser).not.toHaveBeenCalled();
    expect(mcpOAuthAuthorizationCodeRepository.expirePendingForUser).not.toHaveBeenCalled();
  });
});
