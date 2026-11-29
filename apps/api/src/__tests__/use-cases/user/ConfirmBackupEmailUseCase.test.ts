import { createHash } from 'crypto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConfirmBackupEmailUseCase } from '#src/use-cases/user/ConfirmBackupEmailUseCase.js';
import { makeBackupEmailVerificationTokenRepository } from '#src/__tests__/helpers/mocks/auth.js';
import { makeUserRepository } from '#src/__tests__/helpers/mocks/user.js';
import type { BackupEmailVerificationToken } from '#src/domain/backupEmailVerificationToken/BackupEmailVerificationToken.js';

const RAW_TOKEN = 'raw-backup-token';
const TOKEN_HASH = createHash('sha256').update(RAW_TOKEN).digest('hex');

const makeToken = (
  overrides?: Partial<BackupEmailVerificationToken>,
): BackupEmailVerificationToken => ({
  id: 'backup-1',
  userId: 'user-1',
  tokenHash: TOKEN_HASH,
  newBackupEmail: 'backup@example.com',
  expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  usedAt: null,
  createdAt: new Date(),
  ...overrides,
});

describe('ConfirmBackupEmailUseCase', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws UNAUTHORIZED when the token was already used', async () => {
    const backupEmailVerificationTokenRepository = makeBackupEmailVerificationTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(makeToken({ usedAt: new Date() })),
    });
    const userRepository = makeUserRepository();

    const err = await new ConfirmBackupEmailUseCase({
      userRepository,
      backupEmailVerificationTokenRepository,
    })
      .execute({ token: RAW_TOKEN })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect(backupEmailVerificationTokenRepository.markUsed).not.toHaveBeenCalled();
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('sets the verified backup email and spends the link for a valid token', async () => {
    const backupEmailVerificationTokenRepository = makeBackupEmailVerificationTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(makeToken()),
    });
    const userRepository = makeUserRepository();

    await new ConfirmBackupEmailUseCase({
      userRepository,
      backupEmailVerificationTokenRepository,
    }).execute({ token: RAW_TOKEN });

    expect(backupEmailVerificationTokenRepository.markUsed).toHaveBeenCalledWith('backup-1');
    expect(userRepository.update).toHaveBeenCalledWith('user-1', {
      backupEmail: 'backup@example.com',
      backupEmailVerifiedAt: expect.any(Date) as Date,
    });
    expect(backupEmailVerificationTokenRepository.deleteAllForUser).toHaveBeenCalledWith('user-1');
  });

  it('throws UNAUTHORIZED and sets no backup email when a concurrent use spent the link first', async () => {
    const backupEmailVerificationTokenRepository = makeBackupEmailVerificationTokenRepository({
      findByTokenHash: vi.fn().mockResolvedValue(makeToken()),
      markUsed: vi.fn().mockResolvedValue(false),
    });
    const userRepository = makeUserRepository();

    const err = await new ConfirmBackupEmailUseCase({
      userRepository,
      backupEmailVerificationTokenRepository,
    })
      .execute({ token: RAW_TOKEN })
      .catch((e) => e);

    expect((err as { code: string }).code).toBe('UNAUTHORIZED');
    expect((err as Error).message).toBe('Invalid or expired confirmation link');
    expect(userRepository.update).not.toHaveBeenCalled();
    expect(backupEmailVerificationTokenRepository.deleteAllForUser).not.toHaveBeenCalled();
  });
});
