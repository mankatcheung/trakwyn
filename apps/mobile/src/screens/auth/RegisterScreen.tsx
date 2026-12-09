import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { backToSignIn } from './backToSignIn';
import { useTranslation } from 'react-i18next';
import { useAuth, type OAuthProviderName } from '../../auth/AuthContext';
import { getErrorMessage } from '../../lib/errors';
import { LogoMark } from '../../components/LogoMark';
import { registerSchema } from './registerSchema';
import { OAuthProviderLogo } from './OAuthProviderLogo';
import { useTheme } from '../../theme/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { fixedColors } from '../../theme/colors';
import { radius } from '../../theme/spacing';
import { fontSizes } from '../../theme/typography';

export function RegisterScreen() {
  const { t } = useTranslation(['auth', 'common']);
  const { colors, resolvedScheme } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const { register, loginWithOAuth } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [oauthProvider, setOAuthProvider] = useState<OAuthProviderName | null>(null);

  const onSubmit = async () => {
    setError(null);
    const parsed = registerSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t('auth:validation.invalidInput'));
      return;
    }

    setIsSubmitting(true);
    try {
      await register(parsed.data.email, parsed.data.password);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const onPressOAuth = async (provider: OAuthProviderName) => {
    setError(null);
    setOAuthProvider(provider);
    try {
      await loginWithOAuth(provider);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:errorGeneric'));
    } finally {
      setOAuthProvider(null);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <LogoMark size={28} scheme={resolvedScheme} />
          <Text style={styles.brandText}>{t('auth:appName')}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>{t('auth:register.title')}</Text>
          {/* Two sibling Texts in a row, not a nested Text: on Android a nested
              Text is a span inside its parent's TextView — no view of its own,
              no resource-id — so Maestro cannot find the link by testID. */}
          <View style={styles.subtitleRow}>
            <Text style={styles.subtitle}>{t('auth:register.haveAccountPrefix')}</Text>
            <Text
              style={[styles.subtitle, styles.link]}
              onPress={() => backToSignIn(router)}
              testID="register-login-link"
            >
              {t('auth:register.signInLink')}
            </Text>
          </View>

          <Text style={styles.freeNote} testID="register-free-note">
            {t('auth:register.freeNoCard')}
          </Text>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.oauthRow}>
            <Pressable
              style={[styles.oauthButton, oauthProvider !== null && styles.buttonDisabled]}
              onPress={() => onPressOAuth('google')}
              disabled={oauthProvider !== null}
              testID="oauth-google-button"
            >
              {oauthProvider === 'google' ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <>
                  <OAuthProviderLogo provider="google" />
                  <Text style={styles.oauthButtonText}>{t('auth:register.google')}</Text>
                </>
              )}
            </Pressable>

            <Pressable
              style={[styles.oauthButton, oauthProvider !== null && styles.buttonDisabled]}
              onPress={() => onPressOAuth('github')}
              disabled={oauthProvider !== null}
              testID="oauth-github-button"
            >
              {oauthProvider === 'github' ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <>
                  <OAuthProviderLogo provider="github" />
                  <Text style={styles.oauthButtonText}>{t('auth:register.github')}</Text>
                </>
              )}
            </Pressable>
          </View>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>{t('auth:register.orSignUpWithEmail')}</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>{t('auth:register.emailLabel')}</Text>
            <TextInput
              style={styles.input}
              placeholder={t('auth:register.emailPlaceholder')}
              placeholderTextColor={colors.textFaint}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              testID="register-email-input"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>{t('auth:register.passwordLabel')}</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder={t('auth:register.passwordPlaceholder')}
                placeholderTextColor={colors.textFaint}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="password-new"
                testID="register-password-input"
              />
              <Pressable
                style={styles.showPassword}
                onPress={() => setShowPassword((v) => !v)}
                accessibilityRole="button"
                testID="register-show-password"
              >
                <Text style={styles.showPasswordText}>
                  {showPassword ? t('auth:register.hidePassword') : t('auth:register.showPassword')}
                </Text>
              </Pressable>
            </View>
          </View>

          <Pressable
            style={[styles.button, isSubmitting && styles.buttonDisabled]}
            onPress={onSubmit}
            disabled={isSubmitting}
            testID="register-submit-button"
          >
            {isSubmitting ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={styles.buttonText}>{t('auth:register.submit')}</Text>
            )}
          </Pressable>

          <Text style={styles.terms}>{t('auth:register.termsAgreement')}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginBottom: 24,
    },
    brandText: { fontSize: fontSizes.heading, fontWeight: '500', color: colors.text },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.panel,
      padding: 24,
      gap: 16,
      shadowColor: fixedColors.shadow,
      shadowOpacity: 0.06,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 2,
    },
    title: { fontSize: fontSizes.display, fontWeight: '500', color: colors.text },
    subtitleRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'baseline',
      gap: 4,
      marginTop: -8,
    },
    subtitle: { fontSize: fontSizes.body, color: colors.textSubtle },
    freeNote: { fontSize: fontSizes.body, fontWeight: '500', color: colors.success, marginTop: -8 },
    passwordRow: { justifyContent: 'center' },
    passwordInput: { paddingRight: 84 },
    showPassword: {
      position: 'absolute',
      right: 0,
      top: 0,
      bottom: 0,
      paddingHorizontal: 16,
      justifyContent: 'center',
    },
    showPasswordText: { color: colors.textSubtle, fontSize: fontSizes.body, fontWeight: '500' },
    link: { color: colors.primary, fontWeight: '500', textDecorationLine: 'underline' },
    field: { gap: 4 },
    fieldLabel: { fontSize: fontSizes.body, fontWeight: '500', color: colors.text },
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
      minHeight: 48,
      borderRadius: radius.control,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonDisabled: { opacity: 0.6 },
    buttonText: { color: colors.onPrimary, fontSize: fontSizes.title, fontWeight: '500' },
    error: {
      color: colors.danger,
      backgroundColor: colors.dangerSurface,
      borderRadius: radius.control,
      padding: 12,
      fontSize: fontSizes.body,
    },
    dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
    dividerText: { color: colors.textSubtle, fontSize: fontSizes.meta },
    oauthRow: { flexDirection: 'row', gap: 12 },
    oauthButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 44,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surface,
    },
    oauthButtonText: { color: colors.textMuted, fontSize: fontSizes.body, fontWeight: '500' },
    terms: { color: colors.textSubtle, fontSize: fontSizes.meta, textAlign: 'center' },
  });
}
