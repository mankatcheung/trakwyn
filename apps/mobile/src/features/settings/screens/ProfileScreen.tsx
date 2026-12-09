import React, { useState, useMemo } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingScreen } from '../../../components/KeyboardAvoidingScreen';
import { useTranslation } from 'react-i18next';
import {
  useProfile,
  useRemoveAvatar,
  useRemoveBackupEmail,
  useRequestAddBackupEmail,
  useRequestEmailChange,
  useUpdateProfile,
  useUploadAvatar,
} from '../hooks/useProfile';
import { TimezonePicker } from '../components/TimezonePicker';
import { getErrorMessage } from '../../../lib/errors';
import { StepUpCancelledError, useStepUpReauth } from '../../../auth/useStepUpReauth';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { fontSizes } from '../../../theme/typography';

export function ProfileScreen() {
  const { t } = useTranslation('settings');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { data: profile, isLoading, isError, error } = useProfile();
  const updateProfile = useUpdateProfile();
  const uploadAvatar = useUploadAvatar();
  const removeAvatar = useRemoveAvatar();
  const requestEmailChange = useRequestEmailChange();
  const requestAddBackupEmail = useRequestAddBackupEmail();
  const removeBackupEmail = useRemoveBackupEmail();
  const { withStepUp, dialog: stepUpDialog } = useStepUpReauth();

  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [syncedProfile, setSyncedProfile] = useState<typeof profile>(undefined);

  const [avatarError, setAvatarError] = useState<string | null>(null);

  const [emailPassword, setEmailPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);

  const [backupEmailInput, setBackupEmailInput] = useState('');
  const [backupEmailPassword, setBackupEmailPassword] = useState('');
  const [backupEmailError, setBackupEmailError] = useState<string | null>(null);
  const [backupEmailSent, setBackupEmailSent] = useState(false);
  const [removeBackupPassword, setRemoveBackupPassword] = useState('');
  const [removeBackupError, setRemoveBackupError] = useState<string | null>(null);

  if (profile && profile !== syncedProfile) {
    setSyncedProfile(profile);
    setName(profile.name ?? '');
    setTimezone(profile.timezone ?? '');
    setTargetRole(profile.targetRole ?? '');
  }

  const onSave = () => {
    setSaveError(null);
    setSaved(false);
    updateProfile.mutate(
      { name, timezone, targetRole },
      {
        onSuccess: () => setSaved(true),
        onError: (err) => setSaveError(getErrorMessage(err)),
      },
    );
  };

  const onPickAvatar = async () => {
    setAvatarError(null);
    const result = await DocumentPicker.getDocumentAsync({
      type: 'image/*',
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    uploadAvatar.mutate(
      {
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType ?? 'image/jpeg',
        sizeBytes: asset.size ?? 0,
      },
      { onError: (err) => setAvatarError(getErrorMessage(err)) },
    );
  };

  const onRemoveAvatar = () => {
    setAvatarError(null);
    removeAvatar.mutate(undefined, { onError: (err) => setAvatarError(getErrorMessage(err)) });
  };

  // An account made through Google or GitHub has no password to type; it
  // steps up instead when the API asks (JEF-463). Unknown while loading,
  // which shows the field, as before.
  const needsPassword = profile?.hasPassword !== false;

  const onUpdateEmail = async () => {
    setEmailError(null);
    setEmailSent(false);
    try {
      await withStepUp(() =>
        requestEmailChange.mutateAsync({
          currentPassword: needsPassword ? emailPassword : null,
          newEmail,
        }),
      );
      setEmailPassword('');
      setNewEmail('');
      setEmailSent(true);
    } catch (err) {
      if (err instanceof StepUpCancelledError) return;
      setEmailError(getErrorMessage(err));
    }
  };

  const onAddBackupEmail = async () => {
    setBackupEmailError(null);
    setBackupEmailSent(false);
    try {
      await withStepUp(() =>
        requestAddBackupEmail.mutateAsync({
          currentPassword: needsPassword ? backupEmailPassword : null,
          backupEmail: backupEmailInput,
        }),
      );
      setBackupEmailInput('');
      setBackupEmailPassword('');
      setBackupEmailSent(true);
    } catch (err) {
      if (err instanceof StepUpCancelledError) return;
      setBackupEmailError(getErrorMessage(err));
    }
  };

  const onRemoveBackupEmail = async () => {
    setRemoveBackupError(null);
    try {
      await withStepUp(() =>
        removeBackupEmail.mutateAsync(needsPassword ? removeBackupPassword : null),
      );
      setRemoveBackupPassword('');
    } catch (err) {
      if (err instanceof StepUpCancelledError) return;
      setRemoveBackupError(getErrorMessage(err));
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} testID="profile-loading" />
      </View>
    );
  }

  if (isError || !profile) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>
          {error ? getErrorMessage(error) : t('profile.couldNotLoad')}
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingScreen style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          {saveError ? <Text style={styles.error}>{saveError}</Text> : null}
          {saved ? (
            <Text style={styles.success} testID="profile-saved">
              {t('profile.saved')}
            </Text>
          ) : null}

          <View style={styles.avatarRow}>
            {profile.avatarUrl ? (
              <Image
                source={{ uri: profile.avatarUrl }}
                style={styles.avatarImage}
                testID="profile-avatar-image"
              />
            ) : (
              <View style={styles.avatarPlaceholder} testID="profile-avatar-placeholder">
                <Text style={styles.avatarPlaceholderText}>
                  {(profile.name || profile.email).charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.avatarActions}>
              <Pressable
                onPress={() => void onPickAvatar()}
                disabled={uploadAvatar.isPending}
                testID="profile-upload-avatar-button"
              >
                <Text style={styles.link}>
                  {uploadAvatar.isPending
                    ? t('profile.uploading')
                    : profile.avatarUrl
                      ? t('profile.changePhoto')
                      : t('profile.uploadPhoto')}
                </Text>
              </Pressable>
              <Text style={styles.avatarHint}>{t('profile.photoHint')}</Text>
              {profile.avatarUrl ? (
                <Pressable
                  onPress={onRemoveAvatar}
                  disabled={removeAvatar.isPending}
                  testID="profile-remove-avatar-button"
                >
                  <Text style={styles.linkDanger}>{t('profile.removePhoto')}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
          {avatarError ? <Text style={styles.error}>{avatarError}</Text> : null}

          <Text style={styles.label}>{t('profile.nameLabel')}</Text>
          <TextInput
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder={t('profile.namePlaceholder')}
            testID="profile-name-input"
          />

          <Text style={styles.label}>{t('profile.timezoneLabel')}</Text>
          <TimezonePicker value={timezone} onChange={setTimezone} testID="profile-timezone-input" />

          <Text style={styles.label}>{t('profile.targetRoleLabel')}</Text>
          <TextInput
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            value={targetRole}
            onChangeText={setTargetRole}
            placeholder={t('profile.targetRolePlaceholder')}
            testID="profile-target-role-input"
          />

          <Pressable
            style={[styles.saveButton, updateProfile.isPending && styles.saveButtonDisabled]}
            onPress={onSave}
            disabled={updateProfile.isPending}
            testID="profile-save-button"
          >
            <Text style={styles.saveButtonText}>
              {updateProfile.isPending ? t('profile.saving') : t('profile.save')}
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('profile.emailSectionTitle')}</Text>
          <Text style={styles.sectionDescription}>{t('profile.emailSectionDescription')}</Text>
          {emailError ? <Text style={styles.error}>{emailError}</Text> : null}
          {emailSent ? <Text style={styles.success}>{t('profile.emailChangeSent')}</Text> : null}

          <View style={styles.readOnlyRow}>
            <Text style={styles.readOnly}>{profile.email}</Text>
            <Text style={styles.link}>{t('profile.change')}</Text>
          </View>

          {needsPassword ? (
            <TextInput
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              value={emailPassword}
              onChangeText={setEmailPassword}
              placeholder={t('profile.currentPasswordPlaceholder')}
              secureTextEntry
              testID="profile-email-current-password-input"
            />
          ) : null}
          <TextInput
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            value={newEmail}
            onChangeText={setNewEmail}
            placeholder={t('profile.newEmailPlaceholder')}
            autoCapitalize="none"
            keyboardType="email-address"
            testID="profile-new-email-input"
          />
          <Pressable
            style={[styles.saveButton, requestEmailChange.isPending && styles.saveButtonDisabled]}
            onPress={() => void onUpdateEmail()}
            disabled={
              requestEmailChange.isPending || (needsPassword && !emailPassword) || !newEmail
            }
            testID="profile-update-email-button"
          >
            <Text style={styles.saveButtonText}>
              {requestEmailChange.isPending ? t('profile.saving') : t('profile.updateEmail')}
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('profile.backupEmailSectionTitle')}</Text>
          <Text style={styles.sectionDescription}>{t('profile.backupEmailDescription')}</Text>
          {profile.backupEmail ? (
            <>
              <Text style={styles.readOnly} testID="profile-backup-email-value">
                {profile.backupEmail}
                {'  '}
                {profile.backupEmailVerifiedAt
                  ? t('profile.backupEmailVerified')
                  : t('profile.backupEmailPending')}
              </Text>
              {removeBackupError ? <Text style={styles.error}>{removeBackupError}</Text> : null}
              {needsPassword ? (
                <TextInput
                  placeholderTextColor={colors.textFaint}
                  style={styles.input}
                  value={removeBackupPassword}
                  onChangeText={setRemoveBackupPassword}
                  placeholder={t('profile.currentPasswordPlaceholder')}
                  secureTextEntry
                  testID="profile-remove-backup-email-password-input"
                />
              ) : null}
              <Pressable
                style={[
                  styles.dangerButton,
                  removeBackupEmail.isPending && styles.saveButtonDisabled,
                ]}
                onPress={() => void onRemoveBackupEmail()}
                disabled={removeBackupEmail.isPending || (needsPassword && !removeBackupPassword)}
                testID="profile-remove-backup-email-button"
              >
                <Text style={styles.dangerButtonText}>
                  {removeBackupEmail.isPending
                    ? t('profile.saving')
                    : t('profile.removeBackupEmail')}
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              {backupEmailError ? <Text style={styles.error}>{backupEmailError}</Text> : null}
              {backupEmailSent ? (
                <Text style={styles.success}>{t('profile.backupEmailAdded')}</Text>
              ) : null}
              <TextInput
                placeholderTextColor={colors.textFaint}
                style={styles.input}
                value={backupEmailInput}
                onChangeText={setBackupEmailInput}
                placeholder={t('profile.backupEmailPlaceholder')}
                autoCapitalize="none"
                keyboardType="email-address"
                testID="profile-backup-email-input"
              />
              {needsPassword ? (
                <TextInput
                  placeholderTextColor={colors.textFaint}
                  style={styles.input}
                  value={backupEmailPassword}
                  onChangeText={setBackupEmailPassword}
                  placeholder={t('profile.currentPasswordPlaceholder')}
                  secureTextEntry
                  testID="profile-backup-email-password-input"
                />
              ) : null}
              <Pressable
                style={[
                  styles.saveButton,
                  requestAddBackupEmail.isPending && styles.saveButtonDisabled,
                ]}
                onPress={() => void onAddBackupEmail()}
                disabled={
                  requestAddBackupEmail.isPending ||
                  !backupEmailInput ||
                  (needsPassword && !backupEmailPassword)
                }
                testID="profile-add-backup-email-button"
              >
                <Text style={styles.saveButtonText}>
                  {requestAddBackupEmail.isPending
                    ? t('profile.saving')
                    : t('profile.addBackupEmail')}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
      {stepUpDialog}
    </KeyboardAvoidingScreen>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    content: { padding: 20, gap: 16 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 4,
    },
    error: {
      color: colors.danger,
      backgroundColor: colors.dangerSurface,
      borderRadius: radius.control,
      padding: 12,
      fontSize: fontSizes.body,
      marginBottom: 8,
    },
    success: {
      color: colors.success,
      backgroundColor: colors.successSurface,
      borderRadius: radius.control,
      padding: 12,
      fontSize: fontSizes.body,
      marginBottom: 8,
    },
    avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 8 },
    avatarImage: {
      width: 64,
      height: 64,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceAlt,
    },
    avatarPlaceholder: {
      width: 64,
      height: 64,
      borderRadius: radius.pill,
      backgroundColor: colors.primarySurface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarPlaceholderText: {
      fontSize: fontSizes.display,
      fontWeight: '500',
      color: colors.primary,
    },
    avatarActions: { gap: 4 },
    avatarHint: { fontSize: fontSizes.meta, color: colors.textFaint },
    link: { color: colors.primary, fontSize: fontSizes.body, fontWeight: '500' },
    linkDanger: { color: colors.danger, fontSize: fontSizes.body, fontWeight: '500' },
    label: { fontSize: fontSizes.body, fontWeight: '500', color: colors.textMuted, marginTop: 8 },
    readOnly: { fontSize: fontSizes.body, color: colors.textSubtle },
    readOnlyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.control,
      paddingHorizontal: 16,
      paddingVertical: 12,
      marginBottom: 4,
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
    saveButton: {
      minHeight: 44,
      borderRadius: radius.control,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 20,
    },
    saveButtonDisabled: { opacity: 0.6 },
    saveButtonText: { color: colors.onPrimary, fontSize: fontSizes.title, fontWeight: '500' },
    dangerButton: {
      minHeight: 44,
      borderRadius: radius.control,
      backgroundColor: colors.dangerSurface,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 20,
    },
    dangerButtonText: { color: colors.danger, fontSize: fontSizes.title, fontWeight: '500' },
    sectionTitle: {
      fontSize: fontSizes.title,
      fontWeight: '500',
      color: colors.text,
    },
    sectionDescription: { fontSize: fontSizes.meta, color: colors.textSubtle, marginBottom: 4 },
  });
}
