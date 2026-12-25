import { Link } from '@tanstack/react-router';
import type { GuideFrontmatter } from '@trakwyn/content';
import { useLocale } from '#/lib/i18n';

const DATE_OPTIONS: Intl.DateTimeFormatOptions = { dateStyle: 'long', timeZone: 'UTC' };

interface ContentHeaderProps {
  /** The list page. Each tag links to it with that tag as the filter. */
  listPath: '/guides' | '/articles';
  frontmatter: Pick<GuideFrontmatter, 'title' | 'description' | 'date' | 'updated' | 'tags'>;
  /** Shown in front of the dates, such as "By Trakwyn". */
  byline?: string;
}

/**
 * The top of a guide or an article: title, description, dates and tags.
 *
 * @category Marketing
 */
export function ContentHeader({ listPath, frontmatter, byline }: ContentHeaderProps) {
  const { t, formatDate } = useLocale();
  const { title, description, date, updated, tags } = frontmatter;

  return (
    <header>
      <h1 className="text-4xl font-medium tracking-tight text-stone-900 dark:text-stone-100">
        {title}
      </h1>
      <p className="mt-3 text-lg text-stone-600 dark:text-stone-400">{description}</p>
      <p className="mt-4 text-sm text-stone-500 dark:text-stone-400">
        {byline && (
          <>
            {byline}
            {' · '}
          </>
        )}
        <time dateTime={date}>
          {t('guides.post.published', { date: formatDate(date, DATE_OPTIONS) })}
        </time>
        {updated && (
          <>
            {' · '}
            <time dateTime={updated}>
              {t('guides.post.updated', { date: formatDate(updated, DATE_OPTIONS) })}
            </time>
          </>
        )}
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <li key={tag}>
            <Link
              to={listPath}
              search={{ tag }}
              className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300"
            >
              {tag}
            </Link>
          </li>
        ))}
      </ul>
    </header>
  );
}
