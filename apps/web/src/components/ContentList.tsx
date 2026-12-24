import { Link } from '@tanstack/react-router';
import type { GuideFrontmatter } from '@trakwyn/content';
import { useLocale } from '#/lib/i18n';

interface ContentListProps {
  /** The route of one item. */
  to: '/guides/$slug' | '/articles/$slug';
  items: readonly {
    slug: string;
    frontmatter: Pick<GuideFrontmatter, 'title' | 'description' | 'date'>;
  }[];
  /** The space above the list, which depends on what the page puts there. */
  className: string;
}

/**
 * The cards on `/guides` and `/articles`, each linking to one page.
 *
 * @category Marketing
 */
export function ContentList({ to, items, className }: ContentListProps) {
  const { formatDate } = useLocale();

  return (
    <ul className={`${className} space-y-5`}>
      {items.map(({ slug, frontmatter }) => (
        <li key={slug}>
          <Link
            to={to}
            params={{ slug }}
            className="block rounded-2xl border border-stone-200 bg-white p-6 transition-shadow hover:shadow-md dark:border-stone-800 dark:bg-stone-950"
          >
            <h2 className="text-xl font-medium text-stone-900 dark:text-stone-100">
              {frontmatter.title}
            </h2>
            <p className="mt-2 text-stone-600 dark:text-stone-400">{frontmatter.description}</p>
            <p className="mt-3 text-sm text-stone-600 dark:text-stone-400">
              {formatDate(frontmatter.date, { dateStyle: 'long', timeZone: 'UTC' })}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
