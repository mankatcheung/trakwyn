import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    params,
    search,
    ...rest
  }: {
    children: ReactNode;
    to: string;
    params?: { slug: string };
    search?: Record<string, string>;
  }) => (
    <a
      href={
        (params ? to.replace('$slug', params.slug) : to) +
        (search ? `?${new URLSearchParams(search).toString()}` : '')
      }
      {...rest}
    >
      {children}
    </a>
  ),
}));

import { ContentHeader } from '#/components/ContentHeader';
import { ContentList } from '#/components/ContentList';
import { ContentMarkdown } from '#/components/ContentMarkdown';
import { RelatedFeature } from '#/components/RelatedFeature';
import { TagFilter } from '#/components/TagFilter';

/** The parts a guide and an article page share (JEF-722). */

const FRONTMATTER = {
  title: 'Track applications',
  description: 'What to write down.',
  date: '2026-12-24',
  tags: ['job-search', 'tracking'],
};

describe('ContentHeader', () => {
  it('shows the title, description and publish date', () => {
    const { container } = render(<ContentHeader listPath="/guides" frontmatter={FRONTMATTER} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Track applications' }),
    ).toBeInTheDocument();
    expect(screen.getByText('What to write down.')).toBeInTheDocument();
    const published = screen.getByText('Published December 24, 2026');
    expect(published).toHaveAttribute('datetime', '2026-12-24');
    expect(container.querySelectorAll('time')).toHaveLength(1);
  });

  it('puts a byline in front of the date, and adds the update date', () => {
    render(
      <ContentHeader
        listPath="/articles"
        frontmatter={{ ...FRONTMATTER, updated: '2027-01-05' }}
        byline="By Trakwyn"
      />,
    );
    expect(screen.getByText(/^By Trakwyn/)).toHaveTextContent(
      'By Trakwyn · Published December 24, 2026 · Updated January 5, 2027',
    );
  });

  it('links each tag to the list page it belongs to', () => {
    render(<ContentHeader listPath="/articles" frontmatter={FRONTMATTER} />);
    expect(screen.getByRole('link', { name: 'tracking' })).toHaveAttribute(
      'href',
      '/articles?tag=tracking',
    );
  });
});

describe('ContentList', () => {
  it('links each item to its page, with its description and date', () => {
    render(
      <ContentList
        to="/articles/$slug"
        items={[{ slug: 'track-applications', frontmatter: FRONTMATTER }]}
        className="mt-5"
      />,
    );
    const link = screen.getByRole('link', { name: /Track applications/ });
    expect(link).toHaveAttribute('href', '/articles/track-applications');
    expect(within(link).getByText('What to write down.')).toBeInTheDocument();
    expect(within(link).getByText('December 24, 2026')).toBeInTheDocument();
  });
});

describe('TagFilter', () => {
  it('links to the list for each tag, and marks the active one', () => {
    render(<TagFilter to="/articles" tags={['ai', 'offers']} active="offers" />);
    expect(screen.getByRole('link', { name: 'ai' })).toHaveAttribute('href', '/articles?tag=ai');
    expect(screen.getByRole('link', { name: 'offers' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'All' })).not.toHaveAttribute('aria-current');
  });

  it('marks All when no tag is active', () => {
    render(<TagFilter to="/guides" tags={['ai']} />);
    const all = screen.getByRole('link', { name: 'All' });
    expect(all).toHaveAttribute('href', '/guides');
    expect(all).toHaveAttribute('aria-current', 'page');
  });

  it('shows nothing when there is no tag to choose', () => {
    const { container } = render(<TagFilter to="/articles" tags={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('RelatedFeature', () => {
  it.each([
    ['/features', 'Features'],
    ['/features/tracking', 'Application tracking'],
    ['/features/ai-assistant', 'AI assistant'],
    ['/features/resume-cover-letter', 'Resume & cover letters'],
    ['/features/analytics', 'Analytics'],
  ])('names %s as the navigation does', (path, label) => {
    render(<RelatedFeature path={path} />);
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', path);
  });

  it.each([undefined, '/features/no-such-page'])('shows nothing for %s', (path) => {
    const { container } = render(<RelatedFeature path={path} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('ContentMarkdown', () => {
  it('takes each image URL from the page, and drops an image that has none', () => {
    const imageUrl = vi.fn((src: string) => (src === './a.webp' ? '/assets/a-1.webp' : undefined));
    render(
      <ContentMarkdown imageUrl={imageUrl}>
        {'![The board](./a.webp)\n\n![Gone](./b.webp)'}
      </ContentMarkdown>,
    );
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByRole('img', { name: 'The board' })).toHaveAttribute(
      'src',
      '/assets/a-1.webp',
    );
    expect(imageUrl).toHaveBeenCalledWith('./b.webp');
  });
});
