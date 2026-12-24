import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';

const { mockTrackCta } = vi.hoisted(() => ({ mockTrackCta: vi.fn() }));

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    search,
    onClick,
  }: {
    children: ReactNode;
    to: string;
    search: Record<string, string>;
    onClick: () => void;
  }) => (
    <a
      href={`${to}?${new URLSearchParams(search).toString()}`}
      onClick={(e) => (e.preventDefault(), onClick())}
    >
      {children}
    </a>
  ),
}));
vi.mock('#/lib/analytics', () => ({ trackCta: mockTrackCta }));

import { ArticleCta } from '#/features/articles/components/ArticleCta';

describe('ArticleCta', () => {
  it('links to sign-up with the article as the campaign', () => {
    render(<ArticleCta campaign="how-to-track-job-applications" />);
    expect(screen.getByRole('link', { name: 'Track this in Trakwyn, free' })).toHaveAttribute(
      'href',
      '/register?utm_source=trakwyn&utm_medium=article&utm_campaign=how-to-track-job-applications',
    );
  });

  it('reports the click as coming from an article', async () => {
    render(<ArticleCta campaign="x" />);
    await userEvent.click(screen.getByRole('link'));
    expect(mockTrackCta).toHaveBeenCalledExactlyOnceWith('start_free', 'article');
  });
});
