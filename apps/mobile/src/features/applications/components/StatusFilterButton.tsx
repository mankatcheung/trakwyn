import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { APPLICATION_STATUSES, type ApplicationStatus } from '../types';
import { statusLabel } from './StatusBadge';
import { statusDotColor } from '../lib/statusColors';
import { CheckIcon, ChevronDownIcon, FilterIcon } from './ApplicationIcons';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { fontSizes } from '../../../theme/typography';

type StatusFilterValue = 'all' | ApplicationStatus;

interface Props {
  value: StatusFilterValue;
  onChange: (value: StatusFilterValue) => void;
}

export function StatusFilterButton({ value, onChange }: Props) {
  const { t } = useTranslation('applications');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [open, setOpen] = useState(false);

  const currentLabel = value === 'all' ? t('list.all') : statusLabel(value);

  function select(next: StatusFilterValue) {
    onChange(next);
    setOpen(false);
  }

  return (
    <>
      <Pressable
        style={[styles.button, value !== 'all' && styles.buttonActive]}
        onPress={() => setOpen(true)}
        accessibilityLabel={t('list.statusFilterAria')}
        testID="applications-status-filter-button"
      >
        <FilterIcon color={value !== 'all' ? colors.primary : colors.textSubtle} />
        {value !== 'all' ? (
          <View
            style={[styles.dot, { backgroundColor: statusDotColor(value, colors) }]}
            testID={`status-filter-dot-${value}`}
          />
        ) : null}
        <Text style={[styles.buttonText, value !== 'all' && styles.buttonTextActive]}>
          {t('list.statusFilterLabel', { status: currentLabel })}
        </Text>
        <ChevronDownIcon color={value !== 'all' ? colors.primary : colors.textSubtle} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.grabber} />
            <Text style={styles.title}>{t('list.statusFilterTitle')}</Text>
            <StatusOption
              label={t('list.all')}
              selected={value === 'all'}
              onPress={() => select('all')}
              testID="status-filter-option-all"
            />
            {APPLICATION_STATUSES.map((status) => (
              <StatusOption
                key={status}
                label={statusLabel(status)}
                selected={value === status}
                onPress={() => select(status)}
                testID={`status-filter-option-${status}`}
                dotColor={statusDotColor(status, colors)}
                dotTestID={`status-filter-dot-${status}`}
              />
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function StatusOption({
  label,
  selected,
  onPress,
  testID,
  dotColor,
  dotTestID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
  dotColor?: string;
  dotTestID?: string;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Pressable style={styles.row} onPress={onPress} testID={testID}>
      <View style={styles.rowLabel}>
        {dotColor ? (
          <View style={[styles.dot, { backgroundColor: dotColor }]} testID={dotTestID} />
        ) : null}
        <Text style={[styles.rowText, selected && styles.rowTextSelected]}>{label}</Text>
      </View>
      {selected ? <CheckIcon color={colors.primary} /> : null}
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 40,
      paddingHorizontal: 16,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignSelf: 'flex-start',
    },
    buttonActive: { borderColor: colors.primary },
    buttonText: { fontSize: fontSizes.body, color: colors.textSubtle, fontWeight: '500' },
    buttonTextActive: { color: colors.primary },
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.panel,
      borderTopRightRadius: radius.panel,
      paddingHorizontal: 20,
      paddingBottom: 24,
    },
    grabber: {
      alignSelf: 'center',
      width: 36,
      height: 4,
      borderRadius: radius.chip,
      backgroundColor: colors.border,
      marginTop: 8,
      marginBottom: 12,
    },
    title: {
      fontSize: fontSizes.meta,
      fontWeight: '500',
      color: colors.textFaint,
      marginBottom: 8,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 48,
    },
    rowLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    rowText: { fontSize: fontSizes.title, color: colors.text },
    rowTextSelected: { color: colors.primary, fontWeight: '500' },
    dot: { width: 8, height: 8, borderRadius: radius.pill },
  });
}
