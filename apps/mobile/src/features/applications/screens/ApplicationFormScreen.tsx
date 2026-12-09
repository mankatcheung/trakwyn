import React, { useState, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingScreen } from '../../../components/KeyboardAvoidingScreen';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useApplication } from '../hooks/useApplicationQueries';
import { useCreateApplication, useUpdateApplication } from '../hooks/useApplicationMutations';
import { statusLabel } from '../components/StatusBadge';
import { APPLICATION_STATUSES, type ApplicationStatus } from '../types';
import { getErrorMessage } from '../../../lib/errors';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import i18n from '../../../i18n';
import {
  getApplicationFormSchema,
  EMPTY_APPLICATION_FORM_VALUES,
  type ApplicationFormValues,
} from './applicationFormSchema';
import { radius } from '../../../theme/spacing';
import { fontSizes } from '../../../theme/typography';

export function ApplicationFormScreen() {
  const { t } = useTranslation('applications');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const { id: applicationId } = useLocalSearchParams<{ id?: string }>();
  const isEditing = Boolean(applicationId);

  const { data: existing, isLoading: isLoadingExisting } = useApplication(applicationId ?? '');
  const createApplication = useCreateApplication();
  const updateApplication = useUpdateApplication();

  const [values, setValues] = useState<ApplicationFormValues>(EMPTY_APPLICATION_FORM_VALUES);
  const [error, setError] = useState<string | null>(null);
  const [syncedExisting, setSyncedExisting] = useState<typeof existing>(undefined);

  if (existing && existing !== syncedExisting) {
    setSyncedExisting(existing);
    setValues({
      company: existing.company,
      role: existing.role,
      status: existing.status,
      jobUrl: existing.jobUrl ?? '',
      location: existing.location ?? '',
      salaryRange: existing.salaryRange ?? '',
      description: existing.description ?? '',
    });
  }

  const update = <K extends keyof ApplicationFormValues>(key: K, value: ApplicationFormValues[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const isSubmitting = createApplication.isPending || updateApplication.isPending;

  const onSubmit = () => {
    setError(null);
    const parsed = getApplicationFormSchema().safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? i18n.t('applications:form.invalidInput'));
      return;
    }

    const input = {
      company: parsed.data.company,
      role: parsed.data.role,
      status: parsed.data.status,
      jobUrl: parsed.data.jobUrl || undefined,
      location: parsed.data.location || undefined,
      salaryRange: parsed.data.salaryRange || undefined,
      description: parsed.data.description || undefined,
    };

    const onSuccess = () => router.back();
    const onMutationError = (err: unknown) => setError(getErrorMessage(err));

    if (isEditing && applicationId) {
      updateApplication.mutate(
        { id: applicationId, input },
        { onSuccess, onError: onMutationError },
      );
    } else {
      createApplication.mutate(input, { onSuccess, onError: onMutationError });
    }
  };

  if (isEditing && isLoadingExisting) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} testID="application-form-loading" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingScreen style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.label}>{t('form.companyLabel')}</Text>
        <TextInput
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          value={values.company}
          onChangeText={(v) => update('company', v)}
          placeholder={t('form.companyPlaceholder')}
          testID="form-company-input"
        />

        <Text style={styles.label}>{t('form.roleLabel')}</Text>
        <TextInput
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          value={values.role}
          onChangeText={(v) => update('role', v)}
          placeholder={t('form.rolePlaceholder')}
          testID="form-role-input"
        />

        <Text style={styles.label}>{t('form.statusLabel')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statusRow}>
          {APPLICATION_STATUSES.map((status) => (
            <StatusChip
              key={status}
              status={status}
              active={values.status === status}
              onPress={() => update('status', status)}
            />
          ))}
        </ScrollView>

        <Text style={styles.label}>{t('form.jobUrlLabel')}</Text>
        <TextInput
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          value={values.jobUrl}
          onChangeText={(v) => update('jobUrl', v)}
          autoCapitalize="none"
          keyboardType="url"
          placeholder={t('form.jobUrlPlaceholder')}
          testID="form-joburl-input"
        />

        <Text style={styles.label}>{t('form.locationLabel')}</Text>
        <TextInput
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          value={values.location}
          onChangeText={(v) => update('location', v)}
          placeholder={t('form.locationPlaceholder')}
          testID="form-location-input"
        />

        <Text style={styles.label}>{t('form.salaryRangeLabel')}</Text>
        <TextInput
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          value={values.salaryRange}
          onChangeText={(v) => update('salaryRange', v)}
          placeholder={t('form.salaryRangePlaceholder')}
          testID="form-salary-input"
        />

        <Text style={styles.label}>{t('form.descriptionLabel')}</Text>
        <TextInput
          placeholderTextColor={colors.textFaint}
          style={[styles.input, styles.multiline]}
          value={values.description}
          onChangeText={(v) => update('description', v)}
          multiline
          numberOfLines={4}
          placeholder={t('form.descriptionPlaceholder')}
          testID="form-description-input"
        />

        <Pressable
          style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
          onPress={onSubmit}
          disabled={isSubmitting}
          testID="form-submit-button"
        >
          <Text style={styles.submitButtonText}>
            {isSubmitting
              ? t('form.saving')
              : isEditing
                ? t('form.saveChanges')
                : t('form.createApplication')}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingScreen>
  );
}

function StatusChip({
  status,
  active,
  onPress,
}: {
  status: ApplicationStatus;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Pressable
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
      testID={`form-status-${status}`}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{statusLabel(status)}</Text>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, gap: 8 },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    label: { fontSize: fontSizes.body, fontWeight: '500', color: colors.textMuted, marginTop: 12 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.card,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: fontSizes.title,
      color: colors.text,
      backgroundColor: colors.surface,
    },
    multiline: { minHeight: 90, textAlignVertical: 'top' },
    statusRow: { marginBottom: 4 },
    chip: {
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 16,
      paddingVertical: 8,
      marginRight: 8,
      backgroundColor: colors.surface,
    },
    chipActive: { backgroundColor: colors.text, borderColor: colors.text },
    chipText: { fontSize: fontSizes.body, color: colors.textMuted, fontWeight: '500' },
    // The active status chip is an inverted pill (`colors.text` fill), not a
    // primary one — its label is the page ground, not `onPrimary`.
    chipTextActive: { color: colors.background },
    submitButton: {
      minHeight: 48,
      borderRadius: radius.card,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 24,
    },
    submitButtonDisabled: { opacity: 0.6 },
    submitButtonText: { color: colors.onPrimary, fontSize: fontSizes.title, fontWeight: '500' },
    error: {
      color: colors.danger,
      backgroundColor: colors.dangerSurface,
      borderRadius: radius.control,
      padding: 12,
      fontSize: fontSizes.body,
      marginBottom: 4,
    },
  });
}
