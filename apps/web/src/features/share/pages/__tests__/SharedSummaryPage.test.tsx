import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockGqlRequest, mockUseSearch, mockTrackCta } = vi.hoisted(() => ({
  mockGqlRequest: vi.fn(),
  mockTrackCta: vi.fn(),
  mockUseSearch: vi.fn().mockReturnValue({ token: 'valid-token' }),
}));

vi.mock('@tanstack/react-router', () => ({
  useSearch: mockUseSearch,
  Link: ({
    children,
    to,
    search,
    onClick,
    ...rest
  }: {
    children: ReactNode;
    to: string;
    search?: Record<string, string>;
    onClick?: () => void;
  }) => (
    <a
      href={search ? `${to}?${new URLSearchParams(search).toString()}` : to}
      onClick={(e) => (e.preventDefault(), onClick?.())}
      {...rest}
    >
      {children}
    </a>
  ),
}));

vi.mock('#/lib/analytics', () => ({ trackCta: mockTrackCta }));

vi.mock('#/graphql/client', () => ({
  gqlClient: { request: mockGqlRequest },
}));

import { SharedSummaryPage } from '#/features/share/pages/SharedSummaryPage';
import { gqlContaining } from '#/__tests__/helpers/gqlText';

const makeClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function renderPage() {
  const client = makeClient();
  return render(
    <QueryClientProvider client={client}>
      <SharedSummaryPage />
    </QueryClientProvider>,
  );
}

const summary = {
  statusCounts: [
    { status: 'applied', count: 3 },
    { status: 'interviewing', count: 1 },
  ],
  totalApplications: 4,
  totalInterviews: 2,
  upcomingInterviews: 1,
  applicationsUpdatedLast7Days: 2,
  generatedAt: '2024-06-15T12:00:00.000Z',
};

describe('SharedSummaryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSearch.mockReturnValue({ token: 'valid-token' });
  });

  it('shows a missing-token message when there is no token, without querying', () => {
    mockUseSearch.mockReturnValue({});
    renderPage();

    expect(screen.getByText(/this link is missing a token/i)).toBeInTheDocument();
    expect(mockGqlRequest).not.toHaveBeenCalled();
  });

  it('queries sharedSummary with the token and renders the headline numbers and status breakdown', async () => {
    mockGqlRequest.mockResolvedValue({ sharedSummary: summary });
    renderPage();

    await waitFor(() => {
      expect(mockGqlRequest).toHaveBeenCalledWith(gqlContaining('SharedSummary'), {
        token: 'valid-token',
      });
    });

    expect(await screen.findByText('4')).toBeInTheDocument(); // totalApplications
    expect(screen.getByText('Applied')).toBeInTheDocument();
    expect(screen.getByText('Interviewing')).toBeInTheDocument();
  });

  it('shows an invalid-or-revoked message when the query returns null', async () => {
    mockGqlRequest.mockResolvedValue({ sharedSummary: null });
    renderPage();

    await waitFor(() => {
      expect(screen.getByText(/invalid or has been revoked/i)).toBeInTheDocument();
    });
  });

  it('never renders company, role, or other per-application fields', async () => {
    mockGqlRequest.mockResolvedValue({ sharedSummary: summary });
    const { container } = renderPage();

    await waitFor(() => {
      expect(mockGqlRequest).toHaveBeenCalled();
    });

    expect(container.textContent).not.toMatch(/company|salary|notes/i);
  });

  describe('sign-up call to action', () => {
    it('shows under a loaded summary, linking to register with UTM parameters', async () => {
      mockGqlRequest.mockResolvedValue({ sharedSummary: summary });
      renderPage();

      const cta = await screen.findByRole('link', { name: 'Start free' });
      expect(cta).toHaveAttribute(
        'href',
        '/register?utm_source=trakwyn&utm_medium=share_link&utm_campaign=shared_summary',
      );
      expect(screen.getByText('Track your own job search, free')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Trakwyn' })).toHaveAttribute('href', '/');
    });

    it('reports the click as start_free from shared_summary', async () => {
      const user = userEvent.setup();
      mockGqlRequest.mockResolvedValue({ sharedSummary: summary });
      renderPage();

      await user.click(await screen.findByRole('link', { name: 'Start free' }));

      expect(mockTrackCta).toHaveBeenCalledWith('start_free', 'shared_summary');
    });

    it('is absent for a missing token', () => {
      mockUseSearch.mockReturnValue({});
      renderPage();

      expect(screen.queryByRole('link', { name: 'Start free' })).not.toBeInTheDocument();
    });

    it('is absent while loading and for an invalid or revoked token', async () => {
      mockGqlRequest.mockResolvedValue({ sharedSummary: null });
      renderPage();

      expect(screen.queryByRole('link', { name: 'Start free' })).not.toBeInTheDocument();
      await screen.findByText(/invalid or has been revoked/i);
      expect(screen.queryByRole('link', { name: 'Start free' })).not.toBeInTheDocument();
      expect(mockTrackCta).not.toHaveBeenCalled();
    });
  });
});
