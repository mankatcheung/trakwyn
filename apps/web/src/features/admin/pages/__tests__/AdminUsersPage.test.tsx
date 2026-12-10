import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { LocaleProvider } from '#/lib/i18n';
import { mockGql, respond, respondError } from '#/__tests__/helpers/gqlMock';

const { mockGqlRequest } = vi.hoisted(() => ({ mockGqlRequest: vi.fn() }));
vi.mock('#/graphql/client', () => ({
  gqlClient: { request: mockGqlRequest },
}));

import { ADMIN_USERS_QUERY } from '#/features/admin/graphql/adminQueries';
import { AdminUsersPage } from '../AdminUsersPage';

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

describe('AdminUsersPage (JEF-196)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders registered users with name, email, created date, and total count', async () => {
    mockGql(mockGqlRequest, [
      respond(ADMIN_USERS_QUERY, {
        adminUsers: {
          items: [
            {
              id: 'u1',
              email: 'alice@example.com',
              name: 'Alice Chen',
              createdAt: '2026-05-02T10:30:00.000Z',
            },
            {
              id: 'u2',
              email: 'bob@example.com',
              name: null,
              createdAt: '2026-05-01T08:00:00.000Z',
            },
          ],
          nextCursor: null,
          hasNextPage: false,
          totalCount: 2,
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
    expect(screen.getByTestId('admin-users-count')).toHaveTextContent('2 users');
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('loads the next page when Load more is clicked', async () => {
    const user = userEvent.setup();
    mockGql(mockGqlRequest, [
      respond(ADMIN_USERS_QUERY, (vars) =>
        vars?.cursor === 'u1'
          ? {
              adminUsers: {
                items: [
                  {
                    id: 'u2',
                    email: 'second@example.com',
                    name: 'Second User',
                    createdAt: '2026-05-01T08:00:00.000Z',
                  },
                ],
                nextCursor: null,
                hasNextPage: false,
                totalCount: 2,
              },
            }
          : {
              adminUsers: {
                items: [
                  {
                    id: 'u1',
                    email: 'first@example.com',
                    name: 'First User',
                    createdAt: '2026-05-02T10:30:00.000Z',
                  },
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
                {
                  id: 'u2',
                  email: 'second@example.com',
                  name: 'Second User',
                  createdAt: '2026-05-01T08:00:00.000Z',
                },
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
              {
                id: 'u1',
                email: 'first@example.com',
                name: 'First User',
                createdAt: '2026-05-02T10:30:00.000Z',
              },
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
