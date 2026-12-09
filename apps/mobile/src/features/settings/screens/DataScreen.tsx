import React, { useState, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useTranslation } from 'react-i18next';
import i18n from '../../../i18n';
import { useExportUserData, useImportUserData } from '../hooks/useAccountData';
import { getErrorMessage } from '../../../lib/errors';
import { useStorageUsage } from '../hooks/useStorageUsage';
import { formatMegabytes, storageLevel, storagePercent } from '../lib/storageUsage';
import type { ImportSummary } from '../types';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { Download, Upload } from 'lucide-react-native';
import { Icon } from '../../../components/Icon';
import { fontSizes, tabularNums } from '../../../theme/typography';

function summaryText(summary: ImportSummary): string {
  const parts = [
    i18n.t('settings:data.applicationsImported', { count: summary.applicationsImported }),
    i18n.t('settings:data.notesImported', { count: summary.notesImported }),
  ];
  if (summary.applicationsSkipped > 0) {
    parts.push(i18n.t('settings:data.applicationsSkipped', { count: summary.applicationsSkipped }));
  }
  if (summary.documentsSkipped > 0) {
    parts.push(i18n.t('settings:data.documentsSkipped', { count: summary.documentsSkipped }));
  }
  return parts.join(', ');
}

export function DataScreen() {
  const { t } = useTranslation('settings');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const exportUserData = useExportUserData();
  const importUserData = useImportUserData();
  const storage = useStorageUsage();
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<ImportSummary | null>(null);

  const onExport = async () => {
    try {
      const json = await exportUserData.mutateAsync();
      await Share.share({ message: json, title: t('data.exportShareTitle') });
    } catch {
      // Silent — export errors are non-critical, matching apps/web.
    }
  };

  const onImport = async () => {
    setImportError(null);
    setImportResult(null);
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;

    try {
      const text = await new File(result.assets[0].uri).text();
      const summary = await importUserData.mutateAsync(text);
      setImportResult(summary);
    } catch (err) {
      setImportError(getErrorMessage(err));
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {storage ? (
        <View style={styles.card} testID="storage-card">
          <Text style={styles.title}>{t('data.storageTitle')}</Text>
          <Text style={styles.description}>{t('data.storageDescription')}</Text>
          <View
            style={styles.track}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: storage.limitBytes, now: storage.usedBytes }}
            testID="storage-bar"
          >
            <View
              style={[
                styles.fill,
                { width: `${storagePercent(storage)}%` },
                storageLevel(storage) === 'warning' ? styles.fillWarning : null,
                storageLevel(storage) === 'full' ? styles.fillFull : null,
              ]}
            />
          </View>
          <Text style={styles.usage} testID="storage-usage">
            {t('data.storageUsage', {
              used: formatMegabytes(storage.usedBytes),
              limit: formatMegabytes(storage.limitBytes),
              percent: storagePercent(storage),
            })}
          </Text>
          {storageLevel(storage) === 'warning' ? (
            <Text style={styles.warning} testID="storage-warning">
              {t('data.storageWarning')}
            </Text>
          ) : null}
          {storageLevel(storage) === 'full' ? (
            <Text style={styles.error} testID="storage-full">
              {t('data.storageFull')}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.title}>{t('data.exportTitle')}</Text>
        <Text style={styles.description}>{t('data.exportDescription')}</Text>
        <Pressable
          style={styles.button}
          onPress={onExport}
          disabled={exportUserData.isPending}
          testID="export-data-button"
        >
          {exportUserData.isPending ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <View style={styles.buttonContent}>
              <Icon icon={Download} color={colors.text} />
              <Text style={styles.buttonText}>{t('data.downloadExport')}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>{t('data.importTitle')}</Text>
        <Text style={styles.description}>{t('data.importDescription')}</Text>
        {importError ? <Text style={styles.error}>{importError}</Text> : null}
        {importResult ? (
          <Text style={styles.success} testID="import-result">
            {summaryText(importResult)}
          </Text>
        ) : null}
        <Pressable
          style={styles.button}
          onPress={onImport}
          disabled={importUserData.isPending}
          testID="import-data-button"
        >
          {importUserData.isPending ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <View style={styles.buttonContent}>
              <Icon icon={Upload} color={colors.text} />
              <Text style={styles.buttonText}>{t('data.chooseFileToImport')}</Text>
            </View>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, gap: 16 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 8,
    },
    title: { fontSize: fontSizes.title, fontWeight: '500', color: colors.text },
    description: { fontSize: fontSizes.meta, color: colors.textSubtle },
    button: {
      minHeight: 44,
      borderRadius: radius.control,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      marginTop: 4,
    },
    buttonContent: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    buttonText: { color: colors.text, fontSize: fontSizes.body, fontWeight: '500' },
    error: {
      color: colors.danger,
      backgroundColor: colors.dangerSurface,
      borderRadius: radius.control,
      padding: 12,
      fontSize: fontSizes.body,
    },
    success: { color: colors.success, fontSize: fontSizes.body },
    usage: { fontVariant: tabularNums, color: colors.text, fontSize: fontSizes.meta },
    warning: { color: colors.warning, fontSize: fontSizes.body },
    track: {
      height: 8,
      borderRadius: radius.chip,
      overflow: 'hidden',
      backgroundColor: colors.surfaceAlt,
    },
    fill: { height: '100%', borderRadius: radius.chip, backgroundColor: colors.primary },
    fillWarning: { backgroundColor: colors.warning },
    fillFull: { backgroundColor: colors.danger },
  });
}
