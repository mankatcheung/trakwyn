import { tagsOf, type ArticleSummary } from '@trakwyn/content';
import { ContentList } from '#/components/ContentList';
import { TagFilter } from '#/components/TagFilter';
import { MarketingHeader } from '#/features/marketing/components/MarketingHeader';
import { MarketingFooter } from '#/features/marketing/components/MarketingFooter';
import { useLocale } from '#/lib/i18n';

interface ArticlesIndexPageProps {
  /** Every article, newest first. */
  articles: readonly ArticleSummary[];
  tag?: string;
}

/**
 * `/articles`: every published article, newest first, with the same tag filter
 * as `/guides`.
 *
 * @category Marketing
 */
export function ArticlesIndexPage({ articles, tag }: ArticlesIndexPageProps) {
  const { t } = useLocale();
  const shown = tag ? articles.filter((a) => a.frontmatter.tags.includes(tag)) : articles;

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-900">
      <MarketingHeader />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-medium tracking-tight text-stone-900 dark:text-stone-100">
          {t('articles.index.title')}
        </h1>
        <p className="mt-3 text-lg text-stone-600 dark:text-stone-400">
          {t('articles.index.subtitle')}
        </p>

        <TagFilter to="/articles" tags={tagsOf(articles)} active={tag} />

        {shown.length === 0 ? (
          <p className="mt-12 text-stone-600 dark:text-stone-400">{t('articles.index.empty')}</p>
        ) : (
          <ContentList to="/articles/$slug" items={shown} className="mt-10" />
        )}

        <p className="mt-10 text-sm">
          <a href="/articles/rss.xml" className="text-blue-700 hover:underline dark:text-blue-400">
            {t('guides.index.rss')}
          </a>
        </p>
      </main>
      <MarketingFooter />
    </div>
  );
}
