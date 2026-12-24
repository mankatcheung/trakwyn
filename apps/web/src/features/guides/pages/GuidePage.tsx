import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import type { Guide } from '@trakwyn/content';
import { ContentHeader } from '#/components/ContentHeader';
import { RelatedFeature } from '#/components/RelatedFeature';
import { GuideMarkdown } from '#/features/guides/components/GuideMarkdown';
import { serializeJsonLd } from '#/features/marketing/components/FaqSection';
import { MarketingHeader } from '#/features/marketing/components/MarketingHeader';
import { MarketingFooter } from '#/features/marketing/components/MarketingFooter';
import { trackCta } from '#/lib/analytics';
import { buildArticleJsonLd } from '#/lib/guideFeeds';
import { useLocale } from '#/lib/i18n';

/**
 * `/guides/$slug`: one guide, with the `Article` JSON-LD, a link to the
 * related feature page and a sign-up call to action.
 *
 * @category Marketing
 */
export function GuidePage({ guide }: { guide: Guide }) {
  const { t } = useLocale();

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildArticleJsonLd(guide)) }}
      />
      <MarketingHeader activeGuides />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <Link
          to="/guides"
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline dark:text-blue-400"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t('guides.post.back')}
        </Link>
        <article className="mt-6">
          <ContentHeader listPath="/guides" frontmatter={guide.frontmatter} />
          <div className="mt-8">
            <GuideMarkdown slug={guide.slug}>{guide.body}</GuideMarkdown>
          </div>
        </article>

        <RelatedFeature path={guide.frontmatter.feature} />

        <section className="mt-10 rounded-2xl border border-stone-200 bg-white p-8 text-center dark:border-stone-800 dark:bg-stone-950">
          <h2 className="text-xl font-medium text-stone-900 dark:text-stone-100">
            {t('guides.post.ctaTitle')}
          </h2>
          <p className="mt-2 text-stone-600 dark:text-stone-400">{t('guides.post.ctaBody')}</p>
          <Link
            to="/register"
            onClick={() => trackCta('start_free', 'guide')}
            className="mt-5 inline-block rounded-lg bg-blue-800 dark:bg-blue-600 px-6 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-900 dark:hover:bg-blue-700"
          >
            {t('landing.startFree')}
          </Link>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
