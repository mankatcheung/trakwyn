import { useLocale } from '#/lib/i18n';

/** Feature page → the existing nav label for it. */
const FEATURE_LABEL_KEYS: Record<string, string> = {
  '/features': 'landing.features',
  '/features/tracking': 'marketing.footer.trackingLink',
  '/features/ai-assistant': 'marketing.footer.aiAssistantLink',
  '/features/resume-cover-letter': 'marketing.footer.resumeCoverLettersLink',
  '/features/analytics': 'marketing.footer.analyticsLink',
};

/**
 * The link at the end of a guide or an article to the feature page its
 * frontmatter names. Nothing when it names none.
 *
 * @category Marketing
 */
export function RelatedFeature({ path }: { path?: string }) {
  const { t } = useLocale();
  const labelKey = path ? FEATURE_LABEL_KEYS[path] : undefined;
  if (!labelKey) return null;

  return (
    <p className="mt-10 text-sm text-stone-600 dark:text-stone-400">
      {t('guides.post.relatedFeature')}:{' '}
      <a href={path} className="font-medium text-blue-700 hover:underline dark:text-blue-400">
        {t(labelKey)}
      </a>
    </p>
  );
}
