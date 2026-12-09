import React, { useState, useMemo } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { gqlRequest } from '../../graphql/client';
import { getErrorMessage } from '../../lib/errors';
import { resetPasswordSchema } from './resetPasswordSchema';
import { useTheme } from '../../theme/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { radius } from '../../theme/spacing';
import { fontSizes } from '../../theme/typography';

const RESET_PASSWORD_MUTATION = `
  mutation ResetPassword($token: String!, $newPassword: String!) {
    resetPassword(token: $token, newPassword: $newPassword)
  }
`;

export function ResetPasswordScreen() {
  const { t } = useTranslation('auth');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const { token } = useLocalSearchParams<{ token?: string }>();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const onSubmit = async () => {
    setError(null);
    const parsed = resetPasswordSchema.safeParse({ newPassword, confirmPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t('validation.invalidInput'));
      return;
    }
    if (!token) return;

    setIsSubmitting(true);
    try {
      await gqlRequest(RESET_PASSWORD_MUTATION, {
        token,
        newPassword: parsed.data.newPassword,
      });
      setIsSubmitted(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{t('resetPassword.title')}</Text>

        {!token ? (
          <Text style={styles.error} testID="reset-password-invalid-link">
            {t('resetPassword.invalidLink')}
          </Text>
        ) : isSubmitted ? (
          <Text style={styles.success} testID="reset-password-success">
            {t('resetPassword.successMessage')}
          </Text>
        ) : (
          <>
            {error ? <Text style={styles.error}>{error}</Text> : null}

            <TextInput
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              placeholder={t('resetPassword.newPasswordPlaceholder')}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoComplete="password-new"
              testID="reset-password-new-input"
            />
            <TextInput
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              placeholder={t('resetPassword.confirmPasswordPlaceholder')}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoComplete="password-new"
              testID="reset-password-confirm-input"
            />

            <Pressable
              style={[styles.button, isSubmitting && styles.buttonDisabled]}
              onPress={onSubmit}
              disabled={isSubmitting}
              testID="reset-password-submit-button"
            >
              {isSubmitting ? (
                <ActivityIndicator color={colors.surface} />
              ) : (
                <Text style={styles.buttonText}>{t('resetPassword.submit')}</Text>
              )}
            </Pressable>
          </>
        )}

        <Pressable onPress={() => router.push('/login')}>
          <Text style={styles.link}>{t('resetPassword.backToSignIn')}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12 },
    title: {
      fontSize: fontSizes.heading,
      fontWeight: '500',
      color: colors.text,
      textAlign: 'center',
    },
    input: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.control,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: fontSizes.title,
      backgroundColor: colors.surface,
      color: colors.text,
    },
    button: {
      minHeight: 44,
      borderRadius: radius.control,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 8,
    },
    buttonDisabled: { opacity: 0.6 },
    buttonText: { color: colors.onPrimary, fontSize: fontSizes.title, fontWeight: '500' },
    link: { color: colors.primary, textAlign: 'center', marginTop: 12 },
    error: {
      color: colors.danger,
      backgroundColor: colors.dangerSurface,
      borderRadius: radius.control,
      padding: 12,
      fontSize: fontSizes.body,
    },
    success: {
      color: colors.success,
      backgroundColor: colors.successSurface,
      borderRadius: radius.control,
      padding: 12,
      fontSize: fontSizes.body,
    },
  });
}
