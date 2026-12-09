import React, { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { fixedColors } from '../theme/colors';
import { PlusIcon } from '../features/applications/components/ApplicationIcons';
import { radius } from '../theme/spacing';

interface FloatingActionButtonProps {
  onPress: () => void;
  testID?: string;
  accessibilityLabel?: string;
  /** Dimmed and inert, e.g. when the resource it adds is at its cap (JEF-494). */
  disabled?: boolean;
}

export function FloatingActionButton({
  onPress,
  testID,
  accessibilityLabel,
  disabled = false,
}: FloatingActionButtonProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Pressable
      style={[styles.fab, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <PlusIcon color={colors.onPrimary} size={24} />
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    fab: {
      position: 'absolute',
      right: 20,
      bottom: 28,
      width: 56,
      height: 56,
      borderRadius: radius.pill,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: fixedColors.shadow,
      shadowOpacity: 0.2,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
      elevation: 4,
    },
    disabled: { opacity: 0.4 },
  });
}
