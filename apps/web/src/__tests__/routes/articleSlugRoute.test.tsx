import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { isNotFound } from '@tanstack/react-router';

const { ARTICLE } = vi.hoisted(() => ({
  ARTICLE: {
    slug: 'follow-up',
    frontmatter: { title: 'When to follow up', description: 'After two weeks.' },
  },
}));

vi.mock('#/lib/articles', () => ({
  loadArticle: async (slug: string) => (slug === ARTICLE.slug ? ARTICLE : undefined),
}));
vi.mock('../../features/articles/pages/ArticlePage', () => ({
  ArticlePage: ({ article }: { article: { slug: string } }) => <p>{article.slug}</p>,
}));

type Options = {
  component: () => React.ReactNode;
  loader: (ctx: { params: { slug: string } }) => Promise<unknown>;
  head: (ctx: { loaderData?: typeof ARTICLE }) => {
    meta?: Array<Record<string, string>>;
    links?: Array<Record<string, string>>;
  };
};

async function loadRoute() {
  const { Route } = await import('#/routes/articles/$slug');
  return { Route, options: (Route as unknown as { options: Options }).options };
}

describe('/articles/$slug route', () => {
  it('loads the article the URL names', async () => {
    const { loader } = (await loadRoute()).options;

    expect(await loader({ params: { slug: 'follow-up' } })).toBe(ARTICLE);
  });

  it('is not found for an unknown slug, or a draft in production', async () => {
    const { loader } = (await loadRoute()).options;

    const error: unknown = await loader({ params: { slug: 'nope' } }).catch((e: unknown) => e);

    expect(isNotFound(error)).toBe(true);
  });

  it('sets the title, description and canonical, and marks the page an article', async () => {
    const { head } = (await loadRoute()).options;

    const { meta = [], links } = head({ loaderData: ARTICLE });

    expect(meta).toContainEqual({ title: 'When to follow up — Trakwyn' });
    expect(meta).toContainEqual({ name: 'description', content: 'After two weeks.' });
    expect(meta.filter((tag) => tag.property === 'og:type')).toEqual([
      { property: 'og:type', content: 'article' },
    ]);
    // One URL: an article has no version in another language.
    expect(links).toEqual([
      { rel: 'canonical', href: 'https://www.trakwyn.com/articles/follow-up' },
    ]);
  });

  it('adds no head tags when there is no article', async () => {
    const { head } = (await loadRoute()).options;

    expect(head({ loaderData: undefined })).toEqual({});
  });

  it('renders the article it loaded', async () => {
    const { Route, options } = await loadRoute();
    vi.spyOn(Route, 'useLoaderData').mockReturnValue(ARTICLE as never);

    render(<options.component />);

    expect(screen.getByText('follow-up')).toBeInTheDocument();
  });
});
