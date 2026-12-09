import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { statusLabel } from '../../applications/components/StatusBadge';
import type { FunnelPoint } from '../lib/analyticsSummary';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { statusDotColor } from '../../applications/lib/statusColors';
import type { ApplicationStatus } from '../../applications/types';
import { radius } from '../../../theme/spacing';
import { fontSizes, tabularNums } from '../../../theme/typography';

/**
 * The funnel leads with the outcome the user is working toward: offered and
 * accepted share one colour, and every earlier or lost stage sits in a neutral
 * step. The colour is the status colour, so it matches the list and the board.
 */
const LEAD_STATUSES: readonly string[] = ['offered', 'accepted'];

export function funnelBarColor(status: string, colors: ThemeColors): string {
  return LEAD_STATUSES.includes(status)
    ? statusDotColor(status as ApplicationStatus, colors)
    : colors.borderStrong;
}

export function StageFunnelChart({ data }: { data: FunnelPoint[] }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <View style={styles.chart} testID="stage-funnel-chart">
      {data.map((point) => (
        <View key={point.status} style={styles.row}>
          <Text style={styles.label} numberOfLines={1}>
            {statusLabel(point.status)}
          </Text>
          <View style={styles.track}>
            <View
              testID={`funnel-bar-${point.status}`}
              style={[
                styles.fill,
                {
                  width: `${(point.count / max) * 100}%`,
                  backgroundColor: funnelBarColor(point.status, colors),
                },
              ]}
            />
          </View>
          <Text style={styles.count}>{point.count}</Text>
        </View>
      ))}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    chart: { gap: 4 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    label: { width: 84, fontSize: fontSizes.meta, color: colors.textMuted },
    track: {
      flex: 1,
      height: 14,
      borderRadius: radius.chip,
      backgroundColor: colors.surfaceAlt,
      overflow: 'hidden',
    },
    fill: { height: '100%', borderRadius: radius.chip },
    count: {
      fontVariant: tabularNums,
      width: 24,
      textAlign: 'right',
      fontSize: fontSizes.meta,
      fontWeight: '500',
      color: colors.textMuted,
    },
  });
}
