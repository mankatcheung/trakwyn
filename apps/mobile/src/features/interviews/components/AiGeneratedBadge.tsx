import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { fontSizes } from '../../../theme/typography';

/**
 * Marks an answer that began as an AI draft. It stays however the text is edited later.
 * Quiet muted text: no sparkle and no accent-filled pill (JEF-742).
 */
export function AiGeneratedBadge({
  label,
  testID,
}: {
  /** Defaults to "AI generated". */
  label?: string;
  testID?: string;
}) {
  const { t } = useTranslation('interviews');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.badge} testID={testID}>
      <Text style={styles.text}>{label ?? t('aiGenerated')}</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    badge: { alignSelf: 'flex-start' },
    text: { fontSize: fontSizes.meta, color: colors.textSubtle },
  });
}
