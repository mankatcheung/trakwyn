import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { LocaleProvider } from '#/lib/i18n';
import { mockGql, respond, respondError, respondWith } from '#/__tests__/helpers/gqlMock';

const { mockGqlRequest } = vi.hoisted(() => ({ mockGqlRequest: vi.fn() }));
vi.mock('#/graphql/client', () => ({
  gqlClient: { request: mockGqlRequest },
}));

import {
  ADMIN_SET_USER_PLAN_MUTATION,
  ADMIN_USERS_QUERY,
  type AdminUserItem,
} from '#/features/admin/graphql/adminQueries';
import { AdminUsersPage } from '../AdminUsersPage';

function makeAdminUser(overrides: Partial<AdminUserItem> = {}): AdminUserItem {
  return {
    id: 'u1',
    email: 'alice@example.com',
    name: 'Alice Chen',
    plan: 'free',
    planSource: null,
    planExpiresAt: null,
    planRenewsAt: null,
    createdAt: '2026-05-02T10:30:00.000Z',
    ...overrides,
  };
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <LocaleProvider>{children}</LocaleProvider>
      </QueryClientProvider>
    );
  };
}

describe('AdminUsersPage (JEF-196, JEF-753)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders registered users with name, email, plan tier, created date, and total count', async () => {
    mockGql(mockGqlRequest, [
      respond(ADMIN_USERS_QUERY, {
        adminUsers: {
          items: [
            makeAdminUser({
              id: 'u1',
              email: 'alice@example.com',
              name: 'Alice Chen',
              plan: 'free',
              planSource: null,
            }),
            makeAdminUser({
              id: 'u2',
              email: 'bob@example.com',
              name: null,
              plan: 'pro',
              planSource: 'subscription',
              createdAt: '2026-05-01T08:00:00.000Z',
            }),
            makeAdminUser({
              id: 'u3',
              email: 'carol@example.com',
              name: 'Carol Grant',
              plan: 'pro',
              planSource: 'grant',
              createdAt: '2026-05-01T07:00:00.000Z',
            }),
          ],
          nextCursor: null,
          hasNextPage: false,
          totalCount: 3,
        },
      }),
    ]);

    render(<AdminUsersPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getAllByText('alice@example.com').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getAllByText('Alice Chen').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('bob@example.com').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('No name').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByTestId('admin-user-plan-u1')[0]).toHaveTextContent('Free');
    expect(screen.getAllByTestId('admin-user-plan-u2')[0]).toHaveTextContent('Pro');
    expect(screen.getAllByText('Subscription').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Grant').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Managed by billing').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('admin-users-count')).toHaveTextContent('3 users');
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('upgrades a free user to Pro and downgrades a granted Pro user to Free', async () => {
    const user = userEvent.setup();
    let u1Plan: 'free' | 'pro' = 'free';
    let u1Source: 'grant' | null = null;
    const mutationCalls: Array<{ userId: string; plan: string }> = [];

    mockGql(mockGqlRequest, [
      respond(ADMIN_USERS_QUERY, () => ({
        adminUsers: {
          items: [
            makeAdminUser({
              id: 'u1',
              email: 'alice@example.com',
              name: 'Alice Chen',
              plan: u1Plan,
              planSource: u1Source,
            }),
          ],
          nextCursor: null,
          hasNextPage: false,
          totalCount: 1,
        },
      })),
      respond(ADMIN_SET_USER_PLAN_MUTATION, (vars) => {
        mutationCalls.push({ userId: vars.userId, plan: vars.plan });
        u1Plan = vars.plan;
        u1Source = vars.plan === 'pro' ? 'grant' : null;
        return {
          adminSetUserPlan: makeAdminUser({
            id: vars.userId,
            email: 'alice@example.com',
            name: 'Alice Chen',
            plan: u1Plan,
            planSource: u1Source,
          }),
        };
      }),
    ]);

    render(<AdminUsersPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Upgrade to Pro' }).length).toBeGreaterThan(0);
    });

    await user.click(screen.getAllByRole('button', { name: 'Upgrade to Pro' })[0]);

    await waitFor(() => {
      expect(screen.getAllByTestId('admin-user-plan-u1')[0]).toHaveTextContent('Pro');
    });
    expect(mutationCalls[0]).toEqual({ userId: 'u1', plan: 'pro' });

    await user.click(screen.getAllByRole('button', { name: 'Set to Free' })[0]);

    await waitFor(() => {
      expect(screen.getAllByTestId('admin-user-plan-u1')[0]).toHaveTextContent('Free');
    });
    expect(mutationCalls[1]).toEqual({ userId: 'u1', plan: 'free' });
  });

  it('does not render plan change buttons for active paid subscriptions or passes', async () => {
    mockGql(mockGqlRequest, [
      respond(ADMIN_USERS_QUERY, {
        adminUsers: {
          items: [
            makeAdminUser({
              id: 'sub-1',
              email: 'sub@example.com',
              name: 'Paid Sub',
              plan: 'pro',
              planSource: 'subscription',
              planRenewsAt: '2026-10-15T00:00:00.000Z',
            }),
            makeAdminUser({
              id: 'pass-1',
              email: 'pass@example.com',
              name: 'Paid Pass',
              plan: 'pro',
              planSource: 'pass',
              planExpiresAt: '2026-09-01T00:00:00.000Z',
            }),
            makeAdminUser({
              id: 'cancel-1',
              email: 'cancelling@example.com',
              name: 'Cancelling Sub',
              plan: 'pro',
              planSource: 'subscription',
              planExpiresAt: '2026-08-20T00:00:00.000Z',
              planRenewsAt: null,
            }),
          ],
          nextCursor: null,
          hasNextPage: false,
          totalCount: 3,
        },
      }),
    ]);

    render(<AdminUsersPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getAllByText('sub@example.com').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.queryByRole('button', { name: 'Upgrade to Pro' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Set to Free' })).not.toBeInTheDocument();
    expect(screen.getAllByText('Managed by billing').length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByTestId('admin-user-plan-date-sub-1')[0]).toHaveTextContent(
      /Renews .*2026/,
    );
    expect(screen.getAllByTestId('admin-user-plan-date-pass-1')[0]).toHaveTextContent(
      /Expires .*2026/,
    );
    expect(screen.getAllByTestId('admin-user-plan-date-cancel-1')[0]).toHaveTextContent(
      /Ends .*2026/,
    );
  });

  it('disables all plan action buttons while a plan update is in flight', async () => {
    const user = userEvent.setup();
    let resolveMutation!: (value: { adminSetUserPlan: AdminUserItem }) => void;

    mockGql(mockGqlRequest, [
      respond(ADMIN_USERS_QUERY, {
        adminUsers: {
          items: [
            makeAdminUser({ id: 'u1', email: 'alice@example.com', plan: 'free', planSource: null }),
            makeAdminUser({ id: 'u2', email: 'bob@example.com', plan: 'free', planSource: null }),
          ],
          nextCursor: null,
          hasNextPage: false,
          totalCount: 2,
        },
      }),
      respondWith(
        ADMIN_SET_USER_PLAN_MUTATION,
        () =>
          new Promise((resolve) => {
            resolveMutation = resolve;
          }),
      ),
    ]);

    render(<AdminUsersPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Upgrade to Pro' }).length).toBeGreaterThan(1);
    });

    await user.click(screen.getAllByRole('button', { name: 'Upgrade to Pro' })[0]);

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Updating…' })[0]).toBeDisabled();
    });
    for (const btn of screen.getAllByRole('button', { name: 'Upgrade to Pro' })) {
      expect(btn).toBeDisabled();
    }

    resolveMutation({
      adminSetUserPlan: makeAdminUser({ id: 'u1', plan: 'pro', planSource: 'grant' }),
    });
  });

  it('shows a dismissible error alert and refreshes the user list when updating a user plan fails', async () => {
    const user = userEvent.setup();
    let listCalls = 0;
    mockGql(mockGqlRequest, [
      respond(ADMIN_USERS_QUERY, () => {
        listCalls += 1;
        return {
          adminUsers: {
            items: [
              makeAdminUser({
                id: 'u1',
                plan: listCalls > 1 ? 'pro' : 'free',
                planSource: listCalls > 1 ? 'subscription' : null,
              }),
            ],
            nextCursor: null,
            hasNextPage: false,
            totalCount: 1,
          },
        };
      }),
      respondError(ADMIN_SET_USER_PLAN_MUTATION, new Error('Conflict')),
    ]);

    render(<AdminUsersPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Upgrade to Pro' }).length).toBeGreaterThan(0);
    });

    await user.click(screen.getAllByRole('button', { name: 'Upgrade to Pro' })[0]);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        "Couldn't update the user's plan. Please try again.",
      );
    });
    await waitFor(() => {
      expect(screen.getAllByText('Managed by billing').length).toBeGreaterThanOrEqual(1);
    });

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('loads the next page when Load more is clicked', async () => {
    const user = userEvent.setup();
    mockGql(mockGqlRequest, [
      respond(ADMIN_USERS_QUERY, (vars) =>
        vars?.cursor === 'u1'
          ? {
              adminUsers: {
                items: [
                  makeAdminUser({
                    id: 'u2',
                    email: 'second@example.com',
                    name: 'Second User',
                    createdAt: '2026-05-01T08:00:00.000Z',
                  }),
                ],
                nextCursor: null,
                hasNextPage: false,
                totalCount: 2,
              },
            }
          : {
              adminUsers: {
                items: [
                  makeAdminUser({
                    id: 'u1',
                    email: 'first@example.com',
                    name: 'First User',
                    createdAt: '2026-05-02T10:30:00.000Z',
                  }),
                ],
                nextCursor: 'u1',
                hasNextPage: true,
                totalCount: 2,
              },
            },
      ),
    ]);

    render(<AdminUsersPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getAllByText('first@example.com').length).toBeGreaterThanOrEqual(1);
    });

    await user.click(screen.getByRole('button', { name: 'Load more' }));

    await waitFor(() => {
      expect(screen.getAllByText('second@example.com').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('renders an empty state when there are no users', async () => {
    mockGql(mockGqlRequest, [
      respond(ADMIN_USERS_QUERY, {
        adminUsers: { items: [], nextCursor: null, hasNextPage: false, totalCount: 0 },
      }),
    ]);

    render(<AdminUsersPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText('No registered users yet.')).toBeInTheDocument();
    });
  });

  it('renders an error alert when loading fails', async () => {
    mockGql(mockGqlRequest, [respondError(ADMIN_USERS_QUERY, new Error('Forbidden'))]);

    render(<AdminUsersPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        "Couldn't load registered users. Please try again.",
      );
    });
  });

  it('keeps loaded users visible and offers inline retry when Load more fails', async () => {
    const user = userEvent.setup();
    let failedOnce = false;
    mockGql(mockGqlRequest, [
      respond(ADMIN_USERS_QUERY, (vars) => {
        if (vars?.cursor === 'u1') {
          if (!failedOnce) {
            failedOnce = true;
            throw new Error('Network error');
          }
          return {
            adminUsers: {
              items: [
                makeAdminUser({
                  id: 'u2',
                  email: 'second@example.com',
                  name: 'Second User',
                  createdAt: '2026-05-01T08:00:00.000Z',
                }),
              ],
              nextCursor: null,
              hasNextPage: false,
              totalCount: 2,
            },
          };
        }
        return {
          adminUsers: {
            items: [
              makeAdminUser({
                id: 'u1',
                email: 'first@example.com',
                name: 'First User',
                createdAt: '2026-05-02T10:30:00.000Z',
              }),
            ],
            nextCursor: 'u1',
            hasNextPage: true,
            totalCount: 2,
          },
        };
      }),
    ]);

    render(<AdminUsersPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getAllByText('first@example.com').length).toBeGreaterThanOrEqual(1);
    });

    await user.click(screen.getByRole('button', { name: 'Load more' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        "Couldn't load registered users. Please try again.",
      );
    });
    expect(screen.getAllByText('first@example.com').length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(screen.getAllByText('second@example.com').length).toBeGreaterThanOrEqual(1);
    });
  });
});
