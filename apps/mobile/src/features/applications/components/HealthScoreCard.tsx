import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ApplicationHealthScore } from '../types';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { Icon, ICON_SIZE_SMALL } from '../../../components/Icon';
import { fontSizes } from '../../../theme/typography';

function healthScoreTone(colors: ThemeColors, score: number): string {
  if (score >= 71) return colors.primary;
  if (score >= 41) return colors.warning;
  return colors.danger;
}

interface Props {
  healthScore: ApplicationHealthScore;
}

/**
 * The health-score card, expandable on tap to show the criteria breakdown
 * (label, met/unmet, points earned) — mirroring web's `HealthScorePanel`
 * (JEF-303). No new GraphQL: `criteria` was already returned by
 * `applicationHealthScore` and simply wasn't rendered on mobile.
 */
export function HealthScoreCard({ healthScore }: Props) {
  const { t } = useTranslation('applications');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [expanded, setExpanded] = useState(false);
  const tone = healthScoreTone(colors, healthScore.score);

  return (
    <Pressable
      style={styles.card}
      onPress={() => setExpanded((value) => !value)}
      testID="health-score-card"
    >
      <View style={styles.headerRow}>
        <Text style={styles.cardLabel}>{t('detail.healthScoreLabel')}</Text>
        <View style={styles.headerRight}>
          <Text style={[styles.healthScoreValue, { color: tone }]}>{healthScore.score} / 100</Text>
          <View testID="health-score-chevron">
            <Icon
              icon={expanded ? ChevronDown : ChevronRight}
              color={colors.textFaint}
              size={ICON_SIZE_SMALL}
            />
          </View>
        </View>
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${Math.max(0, Math.min(100, healthScore.score))}%`, backgroundColor: tone },
          ]}
        />
      </View>

      {expanded ? (
        <View style={styles.criteriaList} testID="health-score-criteria">
          {healthScore.criteria.map((criterion) => (
            <View key={criterion.key} style={styles.criterionRow}>
              <View style={styles.criterionLeft}>
                <View
                  style={[
                    styles.criterionDot,
                    criterion.met ? { backgroundColor: colors.primary } : styles.criterionDotUnmet,
                  ]}
                />
                <Text style={[styles.criterionLabel, !criterion.met && styles.criterionLabelUnmet]}>
                  {criterion.label}
                </Text>
              </View>
              <Text style={[styles.criterionPoints, !criterion.met && styles.criterionPointsUnmet]}>
                +{criterion.points}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 12,
    },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    cardLabel: { fontSize: fontSizes.body, fontWeight: '500', color: colors.text },
    healthScoreValue: { fontSize: fontSizes.title, fontWeight: '500' },
    progressTrack: {
      height: 8,
      borderRadius: radius.chip,
      backgroundColor: colors.surfaceAlt,
      overflow: 'hidden',
    },
    progressFill: { height: '100%', borderRadius: radius.chip },
    criteriaList: { gap: 8, paddingTop: 4 },
    criterionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    criterionLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
    criterionDot: { width: 8, height: 8, borderRadius: radius.chip },
    criterionDotUnmet: { backgroundColor: colors.borderStrong },
    criterionLabel: { fontSize: fontSizes.body, color: colors.textMuted, flexShrink: 1 },
    criterionLabelUnmet: { color: colors.textFaint },
    criterionPoints: { fontSize: fontSizes.body, fontWeight: '500', color: colors.textMuted },
    criterionPointsUnmet: { color: colors.textFaint },
  });
}
