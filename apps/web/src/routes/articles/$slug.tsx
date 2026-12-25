import { createFileRoute, notFound } from '@tanstack/react-router';
import { loadArticle } from '#/lib/articles';
import { articlePath } from '#/lib/guideFeeds';
import { marketingHead } from '#/lib/seo';
import { ArticlePage } from '../../features/articles/pages/ArticlePage';

export const Route = createFileRoute('/articles/$slug')({
  loader: async ({ params }) => {
    const article = await loadArticle(params.slug);
    if (!article) throw notFound();
    return article;
  },
  // The text only changes with a deploy.
  staleTime: Infinity,
  head: ({ loaderData: article }) => {
    if (!article) return {};
    const { title, description } = article.frontmatter;
    return marketingHead({
      path: articlePath(article.slug),
      type: 'article',
      title: `${title} — Trakwyn`,
      description,
    });
  },
  component: ArticleRoute,
});

function ArticleRoute() {
  return <ArticlePage article={Route.useLoaderData()} />;
}
