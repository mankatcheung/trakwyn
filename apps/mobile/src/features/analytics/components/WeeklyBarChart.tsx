import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { WeeklyPoint } from '../lib/analyticsSummary';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { fontSizes, tabularNums } from '../../../theme/typography';

const CHART_HEIGHT = 100;

export function WeeklyBarChart({ data }: { data: WeeklyPoint[] }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <View style={styles.chart} testID="weekly-bar-chart">
      {data.map((point, index) => (
        <View key={point.week} style={styles.barColumn}>
          <Text style={styles.barCount}>{point.count}</Text>
          <View
            testID={index === data.length - 1 ? 'weekly-bar-current' : undefined}
            style={[
              styles.bar,
              {
                height: Math.max(2, (point.count / max) * CHART_HEIGHT),
                // The latest week leads in the accent; earlier weeks are context.
                backgroundColor: index === data.length - 1 ? colors.primary : colors.borderStrong,
              },
            ]}
          />
          <Text style={styles.barLabel} numberOfLines={1}>
            {point.week}
          </Text>
        </View>
      ))}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    chart: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 4,
      height: CHART_HEIGHT + 36,
    },
    barColumn: { alignItems: 'center', width: 24, justifyContent: 'flex-end', flex: 1 },
    barCount: {
      fontVariant: tabularNums,
      fontSize: fontSizes.meta,
      color: colors.textSubtle,
      marginBottom: 2,
    },
    bar: { width: 14, borderRadius: radius.chip },
    barLabel: {
      fontVariant: tabularNums,
      fontSize: fontSizes.meta,
      color: colors.textFaint,
      marginTop: 4,
    },
  });
}
