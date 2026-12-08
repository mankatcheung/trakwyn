import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';

interface StatCardProps {
  label: string;
  value: number;
  loading: boolean;
}

export function StatCard({ label, value, loading }: StatCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.card} testID={`stat-card-${label}`}>
      {loading ? (
        <ActivityIndicator style={styles.loading} size="small" color={colors.text} />
      ) : (
        <Text style={styles.value}>{value}</Text>
      )}
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      // Fills its slot, so cards that share a row share a height.
      flex: 1,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: 12,
      gap: 6,
    },
    value: { fontSize: 22, fontWeight: '500', color: colors.text },
    // Room for two lines, so a card whose label wraps is no taller than the rest.
    label: { fontSize: 12, lineHeight: 16, minHeight: 32, color: colors.textSubtle },
    loading: { alignSelf: 'flex-start' },
  });
}
