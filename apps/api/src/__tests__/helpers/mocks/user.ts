/**
 * Test doubles for the user domain.
 *
 * One of the per-domain modules split out of the former 816-line
 * `helpers/mocks.ts` (JEF-254), which held all 68 factories together and was
 * imported by 157 test files.
 */

import { vi } from 'vitest';
import type { IUserRepository } from '#src/use-cases/ports/IUserRepository.js';
import type { User } from '#src/domain/user/User.js';

export const makeUserRepository = (overrides?: Partial<IUserRepository>): IUserRepository => ({
  findById: vi.fn(),
  findRoleById: vi.fn(),
  findByEmail: vi.fn(),
  findByBackupEmail: vi.fn(),
  findByBillingCustomerId: vi.fn(),
  findByIdForUpdate: vi.fn(),
  findByBillingCustomerIdForUpdate: vi.fn(),
  findAll: vi.fn().mockResolvedValue([]),
  findPage: vi.fn().mockResolvedValue({ items: [], hasNextPage: false, totalCount: 0 }),
  findScheduledForDeletionBefore: vi.fn().mockResolvedValue([]),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  reserveAiCredits: vi.fn().mockResolvedValue(true),
  releaseAiCredits: vi.fn().mockResolvedValue(undefined),
  updateLastDigestSentAt: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

export const makeUser = (overrides?: Partial<User>): User => ({
  id: 'user-1',
  email: 'test@example.com',
  role: 'user',
  passwordHash: 'hashed-pw',
  name: null,
  timezone: null,
  targetRole: null,
  phone: null,
  location: null,
  profileLinks: null,
  emailVerifiedAt: null,
  avatarKey: null,
  weeklyDigestEnabled: true,
  digestFrequency: 'weekly',
  lastDigestSentAt: null,
  followUpRemindersEnabled: true,
  pushNotificationsEnabled: false,
  weeklyApplicationGoal: 5,
  applicationCount: 0,
  documentBytes: 0,
  aiCreditsUsed: 0,
  aiCreditsPeriodStart: null,
  plan: 'free',
  planExpiresAt: null,
  planRenewsAt: null,
  planSource: null,
  billingCustomerId: null,
  billingSubscriptionId: null,
  totpSecret: null,
  totpEnabled: false,
  defaultLlmProvider: null,
  customAiPrompt: null,
  useCrossApplicationContext: false,
  llmFallbackWhenLimited: false,
  aiSource: 'auto',
  aiProviderOrder: null,
  backupEmail: null,
  backupEmailVerifiedAt: null,
  onboardingChecklistDismissedAt: null,
  onboardingGoals: [],
  onboardingCompletedAt: null,
  deletionScheduledAt: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  ...overrides,
});
