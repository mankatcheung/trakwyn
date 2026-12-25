import { Link } from '@tanstack/react-router';
import { trackCta } from '#/lib/analytics';
import { useLocale } from '#/lib/i18n';

/**
 * The sign-up box in an article. `campaign` is the article's slug, so the
 * sign-ups an article brings can be told apart from another's.
 *
 * @category Marketing
 */
export function ArticleCta({ campaign }: { campaign: string }) {
  const { t } = useLocale();
  const search = { utm_source: 'trakwyn', utm_medium: 'article', utm_campaign: campaign };

  return (
    <aside className="my-10 flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between dark:border-stone-800 dark:bg-stone-950">
      <div>
        <p className="font-medium text-stone-900 dark:text-stone-100">{t('articles.cta.title')}</p>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{t('articles.cta.body')}</p>
      </div>
      <Link
        to="/register"
        search={search}
        onClick={() => trackCta('start_free', 'article')}
        className="shrink-0 rounded-lg bg-blue-800 px-5 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-700"
      >
        {t('articles.cta.button')}
      </Link>
    </aside>
  );
}
