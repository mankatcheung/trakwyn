import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { Article, ArticleSummary } from '@trakwyn/content';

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
vi.mock('#/graphql/client', () => ({ hasSessionCookie: () => false }));
vi.mock('#/lib/theme', () => ({ useTheme: () => ({ theme: 'light', setTheme: vi.fn() }) }));
vi.mock('#/lib/analytics', () => ({ trackCta: vi.fn() }));

import { ArticlePage } from '#/features/articles/pages/ArticlePage';
import { ArticlesIndexPage } from '#/features/articles/pages/ArticlesIndexPage';

const ARTICLE: Article = {
  slug: 'follow-up',
  body: 'Before the box.\n\n<!-- cta -->\n\n## After the box\n\nThe rest.',
  frontmatter: {
    title: 'When to follow up',
    description: 'One email, after two weeks.',
    date: '2026-12-24',
    author: 'Trakwyn',
    tags: ['job-search'],
    related: '/features/tracking',
  },
};
const signUpLinks = () => screen.getAllByRole('link', { name: 'Track this in Trakwyn, free' });

describe('ArticlePage', () => {
  it('renders the article with its byline and its Article JSON-LD', () => {
    const { container } = render(<ArticlePage article={ARTICLE} />);
    expect(screen.getByRole('heading', { level: 1, name: 'When to follow up' })).toBeVisible();
    expect(screen.getByText(/^By Trakwyn/)).toHaveTextContent('Published December 24, 2026');
    const ld = JSON.parse(
      container.querySelector('script[type="application/ld+json"]')!.textContent!,
    );
    expect(ld).toMatchObject({
      '@type': 'Article',
      headline: 'When to follow up',
      author: { '@type': 'Organization', name: 'Trakwyn' },
      mainEntityOfPage: 'https://www.trakwyn.com/articles/follow-up',
    });
  });

  it('puts one sign-up box at the marker and one at the end', () => {
    render(<ArticlePage article={ARTICLE} />);
    const [atMarker, atEnd] = signUpLinks();
    expect(signUpLinks()).toHaveLength(2);

    const isBefore = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(isBefore(screen.getByText('Before the box.'), atMarker)).toBe(true);
    expect(isBefore(atMarker, screen.getByRole('heading', { name: 'After the box' }))).toBe(true);
    expect(isBefore(screen.getByText('The rest.'), atEnd)).toBe(true);
    expect(screen.getByRole('main')).not.toHaveTextContent('<!--');
  });

  it('has only the box at the end without a marker', () => {
    render(<ArticlePage article={{ ...ARTICLE, body: 'All of the text.' }} />);
    expect(screen.getByText('All of the text.')).toBeInTheDocument();
    expect(signUpLinks()).toHaveLength(1);
  });

  it('links to the related feature, or to nothing when it names none', () => {
    const { rerender } = render(<ArticlePage article={ARTICLE} />);
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: 'Application tracking' })).toHaveAttribute(
      'href',
      '/features/tracking',
    );

    const frontmatter = { ...ARTICLE.frontmatter, related: undefined };
    rerender(<ArticlePage article={{ ...ARTICLE, frontmatter }} />);
    expect(main.queryByText(/Related feature/)).toBeNull();
  });

  it('links back to the list, and its tags to the filtered list', () => {
    render(<ArticlePage article={ARTICLE} />);
    expect(screen.getByRole('link', { name: 'All articles' })).toHaveAttribute('href', '/articles');
    expect(screen.getByRole('link', { name: 'job-search' })).toHaveAttribute(
      'href',
      '/articles?tag=job-search',
    );
  });
});

describe('ArticlesIndexPage', () => {
  const articles: ArticleSummary[] = [
    { slug: ARTICLE.slug, frontmatter: ARTICLE.frontmatter },
    {
      slug: 'compare-offers',
      frontmatter: { ...ARTICLE.frontmatter, title: 'Compare job offers', tags: ['offers'] },
    },
  ];

  it('lists every article as a link to its page, and offers the RSS feed', () => {
    render(<ArticlesIndexPage articles={articles} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Articles' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /When to follow up/ })).toHaveAttribute(
      'href',
      '/articles/follow-up',
    );
    expect(screen.getByRole('link', { name: /Compare job offers/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'RSS feed' })).toHaveAttribute(
      'href',
      '/articles/rss.xml',
    );
  });

  it('filters by tag, and still offers the other tags', () => {
    render(<ArticlesIndexPage articles={articles} tag="offers" />);
    expect(screen.getByRole('link', { name: /Compare job offers/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /When to follow up/ })).toBeNull();
    const filter = within(screen.getByRole('navigation', { name: 'Filter by topic' }));
    expect(filter.getByRole('link', { name: 'offers' })).toHaveAttribute('aria-current', 'page');
    expect(filter.getByRole('link', { name: 'job-search' })).toBeInTheDocument();
  });

  it.each([
    ['a tag nothing has', articles, 'nothing'],
    ['no articles at all', [], undefined],
  ])('shows an empty state for %s', (_label, list, tag) => {
    render(<ArticlesIndexPage articles={list} tag={tag} />);
    expect(screen.getByText('No articles yet. Check back soon.')).toBeInTheDocument();
  });
});
