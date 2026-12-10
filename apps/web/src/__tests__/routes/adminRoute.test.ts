import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockCheckSessionGate } = vi.hoisted(() => ({ mockCheckSessionGate: vi.fn() }));

vi.mock('#/features/auth/graphql/sessionGate', () => ({
  checkSessionGate: mockCheckSessionGate,
}));

import { Route } from '#/routes/_authenticated/admin/route';

describe('/_authenticated/admin route guard (JEF-196)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows admin users through', async () => {
    mockCheckSessionGate.mockResolvedValue({
      verification: null,
      onboarding: null,
      role: 'admin',
    });

    const beforeLoad = Route.options.beforeLoad!;
    await expect(beforeLoad({} as never)).resolves.toBeUndefined();
  });

  it('redirects regular users to /dashboard', async () => {
    mockCheckSessionGate.mockResolvedValue({
      verification: null,
      onboarding: null,
      role: 'user',
    });

    const beforeLoad = Route.options.beforeLoad!;
    await expect(beforeLoad({} as never)).rejects.toMatchObject({
      options: { to: '/dashboard' },
    });
  });

  it('redirects to /dashboard when role cannot be resolved', async () => {
    mockCheckSessionGate.mockResolvedValue({
      verification: null,
      onboarding: null,
      role: null,
    });

    const beforeLoad = Route.options.beforeLoad!;
    await expect(beforeLoad({} as never)).rejects.toMatchObject({
      options: { to: '/dashboard' },
    });
  });
});
