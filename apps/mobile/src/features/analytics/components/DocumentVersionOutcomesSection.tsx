import React from 'react';
import { ActivityIndicator, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDocumentVersionOutcomes } from '../hooks/useAnalyticsQueries';
import { AnalyticsCard } from './AnalyticsCard';
import { RatioBar } from './RatioBar';
import { useTheme } from '../../../theme/ThemeContext';
import { statusDotColor } from '../../applications/lib/statusColors';
import { fontSizes } from '../../../theme/typography';

export function DocumentVersionOutcomesSection() {
  const { t } = useTranslation('analytics');
  const { colors } = useTheme();
  const { data, isLoading } = useDocumentVersionOutcomes();

  const documentTypeLabel: Record<string, string> = {
    resume: t('documentType.resume'),
    cover_letter: t('documentType.coverLetter'),
  };

  // The API names a version it generated itself `Generated`; show it as the product does.
  const versionLabel = (version: string | null): string =>
    version === 'Generated' ? t('generatedDocumentVersion') : (version ?? '—');

  if (isLoading) return <ActivityIndicator color={colors.primary} />;
  if (!data) return null;

  return (
    <AnalyticsCard
      title={t('cards.documentVersionOutcomes')}
      description={t('cards.documentVersionOutcomesDescription')}
      testID="document-version-outcomes-section"
    >
      {data.length === 0 ? (
        <Text style={{ fontSize: fontSizes.meta, color: colors.textFaint }}>
          {t('noDocumentVersionsTracked')}
        </Text>
      ) : (
        data.map((o) => (
          <RatioBar
            key={`${o.documentType}::${o.version ?? ''}`}
            label={`${documentTypeLabel[o.documentType] ?? o.documentType}: ${versionLabel(o.version)}`}
            meta={`${o.interviewCount}/${o.applicationCount}`}
            percent={o.interviewRate}
            color={statusDotColor('interviewing', colors)}
            sampleSize={o.applicationCount}
            testID={`document-outcome-${o.documentType}-${o.version ?? 'none'}`}
          />
        ))
      )}
    </AnalyticsCard>
  );
}
