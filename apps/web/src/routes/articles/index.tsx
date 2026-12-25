import { createFileRoute } from '@tanstack/react-router';
import { loadArticleList } from '#/lib/articles';
import { marketingHead } from '#/lib/seo';
import { ArticlesIndexPage } from '../../features/articles/pages/ArticlesIndexPage';

export const Route = createFileRoute('/articles/')({
  validateSearch: (search: Record<string, unknown>): { tag?: string } => ({
    tag: typeof search.tag === 'string' && search.tag ? search.tag : undefined,
  }),
  loader: () => loadArticleList(),
  // The list is in the HTML. It only changes with a deploy, so choosing a topic
  // must not read every article again.
  staleTime: Infinity,
  head: ({ match }) =>
    marketingHead({ path: '/articles', seo: 'articles' }, match.context.pageLocale),
  component: ArticlesIndexRoute,
});

function ArticlesIndexRoute() {
  const { tag } = Route.useSearch();
  return <ArticlesIndexPage articles={Route.useLoaderData()} tag={tag} />;
}
