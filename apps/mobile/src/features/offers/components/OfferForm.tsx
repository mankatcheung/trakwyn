import React, { useState, useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CURRENCIES, PERIODS, type Offer, type OfferFormData, type OfferPeriod } from '../types';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { fontSizes } from '../../../theme/typography';

interface OfferFormProps {
  initialData?: Offer | null;
  onSubmit: (data: OfferFormData) => void;
  onCancel: () => void;
  loading?: boolean;
}

export function OfferForm({ initialData, onSubmit, onCancel, loading }: OfferFormProps) {
  const { t } = useTranslation('offers');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [baseSalary, setBaseSalary] = useState(String(initialData?.baseSalary ?? ''));
  const [bonus, setBonus] = useState(initialData?.bonus != null ? String(initialData.bonus) : '');
  const [currency, setCurrency] = useState(initialData?.currency ?? 'USD');
  const [period, setPeriod] = useState<OfferPeriod>(initialData?.period ?? 'yearly');
  const [equity, setEquity] = useState(initialData?.equity ?? '');
  const [benefits, setBenefits] = useState(initialData?.benefits ?? '');
  const [costOfLiving, setCostOfLiving] = useState(
    initialData?.costOfLivingAdjustment != null ? String(initialData.costOfLivingAdjustment) : '',
  );
  const [notes, setNotes] = useState(initialData?.notes ?? '');

  const baseSalaryNumber = Number(baseSalary);
  const canSubmit = baseSalary.trim() !== '' && baseSalaryNumber > 0;

  const onSave = () => {
    if (!canSubmit) return;
    onSubmit({
      baseSalary: baseSalaryNumber,
      bonus: bonus.trim() ? Number(bonus) : null,
      equity,
      benefits,
      costOfLivingAdjustment: costOfLiving.trim() ? Number(costOfLiving) : null,
      currency,
      period,
      notes,
    });
  };

  return (
    <View style={styles.form}>
      <View style={styles.row}>
        <View style={styles.half}>
          <Text style={styles.label}>{t('baseSalaryLabel')}</Text>
          <TextInput
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            value={baseSalary}
            onChangeText={setBaseSalary}
            keyboardType="numeric"
            placeholder={t('baseSalaryPlaceholder')}
            testID="offer-base-salary-input"
          />
        </View>
        <View style={styles.half}>
          <Text style={styles.label}>{t('bonusLabel')}</Text>
          <TextInput
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            value={bonus}
            onChangeText={setBonus}
            keyboardType="numeric"
            placeholder={t('bonusPlaceholder')}
            testID="offer-bonus-input"
          />
        </View>
      </View>

      <Text style={styles.label}>{t('currencyLabel')}</Text>
      <View style={styles.chipRow} testID="offer-currency-picker">
        {CURRENCIES.map((c) => (
          <Pressable
            key={c}
            style={[styles.chip, currency === c && styles.chipActive]}
            onPress={() => setCurrency(c)}
            testID={`offer-currency-${c}`}
          >
            <Text style={[styles.chipText, currency === c && styles.chipTextActive]}>{c}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>{t('periodLabel')}</Text>
      <View style={styles.chipRow} testID="offer-period-picker">
        {PERIODS.map((p) => (
          <Pressable
            key={p}
            style={[styles.chip, period === p && styles.chipActive]}
            onPress={() => setPeriod(p)}
            testID={`offer-period-${p}`}
          >
            <Text style={[styles.chipText, period === p && styles.chipTextActive]}>{p}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>{t('equityFieldLabel')}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        style={styles.input}
        value={equity}
        onChangeText={setEquity}
        placeholder={t('equityPlaceholder')}
        testID="offer-equity-input"
      />

      <Text style={styles.label}>{t('benefitsFieldLabel')}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        style={[styles.input, styles.multiline]}
        value={benefits}
        onChangeText={setBenefits}
        multiline
        placeholder={t('benefitsPlaceholder')}
        testID="offer-benefits-input"
      />

      <Text style={styles.label}>{t('costOfLivingLabel')}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        style={styles.input}
        value={costOfLiving}
        onChangeText={setCostOfLiving}
        keyboardType="numeric"
        testID="offer-col-input"
      />

      <Text style={styles.label}>{t('notesLabel')}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        style={[styles.input, styles.multiline]}
        value={notes}
        onChangeText={setNotes}
        multiline
        placeholder={t('notesPlaceholder')}
        testID="offer-notes-input"
      />

      <View style={styles.actions}>
        <Pressable onPress={onCancel} testID="offer-form-cancel-button">
          <Text style={styles.cancelText}>{t('cancel')}</Text>
        </Pressable>
        <Pressable
          style={[styles.saveButton, (!canSubmit || loading) && styles.saveButtonDisabled]}
          onPress={onSave}
          disabled={!canSubmit || loading}
          testID="offer-form-save-button"
        >
          {loading ? (
            <ActivityIndicator color={colors.surface} />
          ) : (
            <Text style={styles.saveText}>{t('saveOffer')}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    form: { gap: 8 },
    row: { flexDirection: 'row', gap: 12 },
    half: { flex: 1, gap: 4 },
    label: { fontSize: fontSizes.meta, fontWeight: '500', color: colors.textMuted, marginTop: 8 },
    input: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.control,
      paddingHorizontal: 12,
      paddingVertical: 8,
      fontSize: fontSizes.body,
      backgroundColor: colors.surface,
      color: colors.text,
    },
    multiline: { minHeight: 60, textAlignVertical: 'top' },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
    chip: {
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
    chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontSize: fontSizes.meta, color: colors.textMuted },
    chipTextActive: { color: colors.onPrimary },
    actions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 16,
      marginTop: 12,
    },
    cancelText: { color: colors.textSubtle, fontSize: fontSizes.body, fontWeight: '500' },
    saveButton: {
      minWidth: 110,
      minHeight: 40,
      borderRadius: radius.control,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    saveButtonDisabled: { opacity: 0.6 },
    saveText: { color: colors.onPrimary, fontSize: fontSizes.body, fontWeight: '500' },
  });
}
