import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { ARTICLE_CTA_MARKER, type Article } from '@trakwyn/content';
import { ContentHeader } from '#/components/ContentHeader';
import { ContentMarkdown } from '#/components/ContentMarkdown';
import { RelatedFeature } from '#/components/RelatedFeature';
import { ArticleCta } from '#/features/articles/components/ArticleCta';
import { serializeJsonLd } from '#/features/marketing/components/FaqSection';
import { MarketingHeader } from '#/features/marketing/components/MarketingHeader';
import { MarketingFooter } from '#/features/marketing/components/MarketingFooter';
import { articleImageUrl } from '#/lib/articles';
import { articlePath, buildArticleJsonLd } from '#/lib/guideFeeds';
import { useLocale } from '#/lib/i18n';

/**
 * `/articles/$slug`: one article, with the `Article` JSON-LD and a link to the
 * related feature page. The sign-up box shows at the end, and also where the
 * writer put the marker.
 *
 * @category Marketing
 */
export function ArticlePage({ article }: { article: Article }) {
  const { t } = useLocale();
  const { slug, frontmatter, body } = article;
  // Without a marker the whole text is `opening` and there is no `rest`.
  const [opening, rest] = body.split(ARTICLE_CTA_MARKER);
  const imageUrl = (src: string) => articleImageUrl(slug, src);
  const jsonLd = buildArticleJsonLd(article, articlePath(slug));

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <MarketingHeader />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <Link
          to="/articles"
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline dark:text-blue-400"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('articles.post.back')}
        </Link>
        <article className="mt-6">
          <ContentHeader
            listPath="/articles"
            frontmatter={frontmatter}
            byline={t('articles.post.byline', { author: frontmatter.author })}
          />
          <div className="mt-8">
            <ContentMarkdown imageUrl={imageUrl}>{opening}</ContentMarkdown>
            {rest && (
              <>
                <ArticleCta campaign={slug} />
                <ContentMarkdown imageUrl={imageUrl}>{rest}</ContentMarkdown>
              </>
            )}
          </div>
        </article>

        <RelatedFeature path={frontmatter.related} />
        <ArticleCta campaign={slug} />
      </main>
      <MarketingFooter />
    </div>
  );
}
