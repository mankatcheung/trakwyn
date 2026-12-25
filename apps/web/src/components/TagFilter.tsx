import { Link } from '@tanstack/react-router';
import { useLocale } from '#/lib/i18n';

const CHIP = 'rounded-full border px-3 py-1 text-sm font-medium transition-colors';
const CHIP_ON = 'border-blue-600 bg-blue-800 dark:bg-blue-600 text-white';
const CHIP_OFF =
  'border-stone-300 text-stone-700 hover:bg-stone-100 dark:border-stone-600 dark:text-stone-300 dark:hover:bg-stone-800';

interface TagFilterProps {
  to: '/guides' | '/articles';
  tags: readonly string[];
  /** The `?tag=` in the URL, if any. */
  active?: string;
}

/**
 * The topic filter on `/guides` and `/articles`. Each choice is a link to a
 * `?tag=` URL, so a filtered list can be shared.
 *
 * @category Marketing
 */
export function TagFilter({ to, tags, active }: TagFilterProps) {
  const { t } = useLocale();
  if (tags.length === 0) return null;

  return (
    <nav aria-label={t('guides.index.filterLabel')} className="mt-8 flex flex-wrap gap-2">
      <Link
        to={to}
        aria-current={active ? undefined : 'page'}
        className={`${CHIP} ${active ? CHIP_OFF : CHIP_ON}`}
      >
        {t('guides.index.filterAll')}
      </Link>
      {tags.map((name) => (
        <Link
          key={name}
          to={to}
          search={{ tag: name }}
          aria-current={active === name ? 'page' : undefined}
          className={`${CHIP} ${active === name ? CHIP_ON : CHIP_OFF}`}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
