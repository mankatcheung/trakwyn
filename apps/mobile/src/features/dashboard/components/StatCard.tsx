import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';

const LABEL_LINE_HEIGHT = 16;

interface StatCardProps {
  label: string;
  value: number;
  loading: boolean;
}

export function StatCard({ label, value, loading }: StatCardProps) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.card} testID={`stat-card-${label}`}>
      {loading ? (
        <ActivityIndicator style={styles.loading} size="small" color={colors.text} />
      ) : (
        <Text style={styles.value}>{value}</Text>
      )}
      {/* Room for two lines, so a card whose label wraps is no taller than the rest.
          React Native scales lineHeight with the text size, but not minHeight. */}
      <Text style={[styles.label, { minHeight: 2 * LABEL_LINE_HEIGHT * fontScale }]}>{label}</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      // Fills its slot, so cards that share a row share a height.
      flex: 1,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: 12,
      gap: 4,
    },
    value: { fontSize: 22, fontWeight: '500', color: colors.text },
    label: { fontSize: 12, lineHeight: LABEL_LINE_HEIGHT, color: colors.textSubtle },
    loading: { alignSelf: 'flex-start' },
  });
}
