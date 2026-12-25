import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ensureLocaleLoaded } from '#/lib/i18n';
import type { IndexedLocale } from '#/lib/localePaths';

const { LIST } = vi.hoisted(() => ({ LIST: [{ slug: 'follow-up' }] }));

vi.mock('#/lib/articles', () => ({ loadArticleList: async () => LIST }));
vi.mock('../../features/articles/pages/ArticlesIndexPage', () => ({
  ArticlesIndexPage: ({ articles, tag }: { articles: typeof LIST; tag?: string }) => (
    <p>
      {tag}: {articles.map((a) => a.slug).join()}
    </p>
  ),
}));

type HeadContext = { match: { context: { pageLocale: IndexedLocale } } };

type Options = {
  component: () => React.ReactNode;
  loader: () => Promise<unknown>;
  staleTime: number;
  validateSearch: (search: Record<string, unknown>) => { tag?: string };
  head: (ctx: HeadContext) => {
    meta?: Array<Record<string, string>>;
    links?: Array<Record<string, string>>;
  };
};

async function loadRoute() {
  const { Route } = await import('#/routes/articles/index');
  return { Route, options: (Route as unknown as { options: Options }).options };
}

const headContext = (pageLocale: IndexedLocale): HeadContext => ({
  match: { context: { pageLocale } },
});

describe('/articles route', () => {
  it('keeps a tag that is a non-empty string and drops anything else', async () => {
    const { validateSearch } = (await loadRoute()).options;

    expect(validateSearch({ tag: 'offers' })).toEqual({ tag: 'offers' });
    for (const tag of ['', 5, ['a'], null, undefined]) {
      expect(validateSearch({ tag }).tag).toBeUndefined();
    }
  });

  it('loads the list once, so choosing a tag does not read the articles again', async () => {
    const { loader, staleTime } = (await loadRoute()).options;

    expect(await loader()).toBe(LIST);
    expect(staleTime).toBe(Infinity);
  });

  it('builds its head in the page locale', async () => {
    await ensureLocaleLoaded('zh-HK');
    const { head } = (await loadRoute()).options;

    const english = head(headContext('en'));
    expect(english.meta).toContainEqual({ title: 'Job Search Advice — Trakwyn' });
    expect(english.meta).toContainEqual({ property: 'og:type', content: 'website' });

    const chinese = head(headContext('zh-HK'));
    expect(chinese.meta).toContainEqual({ title: '求職建議 — Trakwyn' });
    expect(chinese.links).toContainEqual({
      rel: 'canonical',
      href: 'https://www.trakwyn.com/zh-hk/articles',
    });
  });

  it('gives the page the list and the tag', async () => {
    const { Route, options } = await loadRoute();
    vi.spyOn(Route, 'useSearch').mockReturnValue({ tag: 'offers' } as never);
    vi.spyOn(Route, 'useLoaderData').mockReturnValue(LIST as never);

    render(<options.component />);

    expect(screen.getByText('offers: follow-up')).toBeInTheDocument();
  });
});
