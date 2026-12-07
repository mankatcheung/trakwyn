import { Download } from 'lucide-react';
import { SKILL_CARDS } from '#/features/marketing/lib/skillCards';
import { getSkill, skillZipPath } from '#/lib/agentSkills';
import { useLocale } from '#/lib/i18n';

const SCOPE_BADGE = {
  read: {
    labelKey: 'landing.mcp.scopeRead',
    className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  },
  full: {
    labelKey: 'landing.mcp.scopeFull',
    className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
  },
} as const;

/** One card per skill: what it does, the token it needs, and a zip to download. */
export function SkillCards() {
  const { t } = useLocale();
  return (
    <ul className="flex flex-col gap-3">
      {SKILL_CARDS.map(({ slug, titleKey, descriptionKey }) => {
        const scope = getSkill(slug)?.frontmatter.scope;
        const badge = scope ? SCOPE_BADGE[scope] : undefined;
        const title = t(titleKey);
        return (
          <li
            key={slug}
            className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-start sm:justify-between dark:border-stone-800 dark:bg-stone-800/50"
          >
            <div className="min-w-0">
              <h3 className="text-base font-medium text-stone-900 dark:text-stone-100">{title}</h3>
              <p className="mt-1 text-sm/relaxed text-stone-600 dark:text-stone-400">
                {t(descriptionKey)}
              </p>
              {badge && (
                <span
                  className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                >
                  {t(badge.labelKey)}
                </span>
              )}
            </div>
            <a
              href={skillZipPath(slug)}
              download
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-stone-300 px-3.5 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-600 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              <Download className="size-4" aria-hidden="true" />
              {t('landing.mcp.download')}{' '}
              {/* Hidden, so three "Download" links are told apart by what they download. */}
              <span className="sr-only">{title}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
