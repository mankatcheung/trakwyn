import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { KeyboardAvoidingScreen } from '../../../components/KeyboardAvoidingScreen';
import { useTranslation } from 'react-i18next';
import { AiActionBar } from '../../ai/components/AiActionBar';
import {
  useAddMockInterviewQuestions,
  useGenerateMockInterviewQuestions,
} from '../hooks/useMockInterviewQuestionMutations';
import { MOCK_QUESTION_LIMITS, type GeneratedMockQuestions } from '../types';
import { BackgroundChooser, type MockBackground } from './BackgroundChooser';
import { getRememberedUseProfile } from '../lib/mockBackgroundChoice';
import { getErrorMessage } from '../../../lib/errors';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { Check } from 'lucide-react-native';
import { Icon, ICON_SIZE_SMALL } from '../../../components/Icon';
import { fontSizes, lineHeights } from '../../../theme/typography';

interface GenerateQuestionsModalProps {
  applicationId: string;
  roundId: string;
  /** How many more practice questions the round can take. */
  slotsLeft: number;
  onClose: () => void;
}

/**
 * Asks the AI for practice questions and lets the user choose which to keep.
 * Nothing is saved until "Add to Practice": the suggestions live only here.
 * Mount it only while open: unmounting is what discards the prompt and suggestions.
 */
export function GenerateQuestionsModal({
  applicationId,
  roundId,
  slotsLeft,
  onClose,
}: GenerateQuestionsModalProps) {
  const { t } = useTranslation('interviews');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const generate = useGenerateMockInterviewQuestions(roundId);
  const addQuestions = useAddMockInterviewQuestions(applicationId, roundId);

  const [prompt, setPrompt] = useState('');
  // Off until the user switches it on: the profile goes to their AI provider.
  const [background, setBackground] = useState<MockBackground>(() => ({
    useProfile: getRememberedUseProfile(),
    documentId: null,
  }));
  const [result, setResult] = useState<GeneratedMockQuestions | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());

  const suggestions = result?.suggestions ?? [];
  const chosen = suggestions.filter((_, i) => selected.has(i));
  const overLimit = chosen.length > slotsLeft;
  const busy = generate.isPending || addQuestions.isPending;
  const error = generate.isError
    ? getErrorMessage(generate.error)
    : addQuestions.isError
      ? getErrorMessage(addQuestions.error)
      : null;

  const askedForBackground = background.useProfile || background.documentId !== null;
  const contextNote = result
    ? askedForBackground && !result.usedProfile && !result.usedDocument
      ? t('noBackgroundNote')
      : !result.usedJobDescription && !result.usedBriefing
        ? t('noContextNote')
        : !result.usedBriefing
          ? t('noBriefingNote')
          : !result.usedJobDescription
            ? t('noDescriptionNote')
            : null
    : null;

  const runGenerate = () =>
    generate.mutate(
      { prompt, useProfile: background.useProfile, documentId: background.documentId },
      {
        onSuccess: (data) => {
          setResult(data);
          setSelected(new Set(data.suggestions.map((_, i) => i)));
        },
      },
    );

  const toggle = (index: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const canAdd = !busy && chosen.length > 0 && !overLimit;

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      testID="generate-questions-modal"
    >
      <KeyboardAvoidingScreen style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={onClose} testID="generate-cancel-button">
            <Text style={styles.linkMuted}>{result ? t('discard') : t('cancel')}</Text>
          </Pressable>
          <Text style={styles.title}>{t('generateTitle')}</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          <AiActionBar
            feature="mockQuestions"
            label={result ? t('regenerate') : t('generate')}
            loading={generate.isPending}
            disabled={busy}
            onRun={runGenerate}
            buttonTestID="generate-submit-button"
            instructions={{
              value: prompt,
              onChange: setPrompt,
              label: t('generatePromptLabel'),
              placeholder: t('generatePromptPlaceholder'),
              inputTestID: 'generate-prompt-input',
            }}
          >
            <BackgroundChooser
              applicationId={applicationId}
              value={background}
              onChange={setBackground}
            />
          </AiActionBar>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {result ? (
            <View style={styles.suggestions}>
              <Text style={styles.sectionLabel}>
                {t('suggestionsHeading', { count: suggestions.length })}
              </Text>
              {contextNote ? <Text style={styles.note}>{contextNote}</Text> : null}
              {suggestions.map((suggestion, index) => {
                const isOn = selected.has(index);
                return (
                  <Pressable
                    key={`${index}-${suggestion}`}
                    style={[styles.suggestion, isOn && styles.suggestionOn]}
                    onPress={() => toggle(index)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isOn }}
                    accessibilityLabel={suggestion}
                    testID={`suggestion-${index}`}
                  >
                    <View style={[styles.checkbox, isOn && styles.checkboxOn]}>
                      {isOn ? (
                        <Icon icon={Check} color={colors.onPrimary} size={ICON_SIZE_SMALL} />
                      ) : null}
                    </View>
                    <Text style={styles.suggestionText}>{suggestion}</Text>
                  </Pressable>
                );
              })}
              {overLimit ? (
                <Text style={styles.error}>
                  {t('practiceLimitReached', { max: MOCK_QUESTION_LIMITS.QUESTIONS_PER_ROUND })}
                </Text>
              ) : null}
            </View>
          ) : null}
        </ScrollView>

        {result ? (
          <View style={styles.footer}>
            <Text style={styles.footerNote}>
              {t('selectedCount', { count: chosen.length })} · {t('suggestionNote')}
            </Text>
            <Pressable
              style={[styles.addButton, !canAdd && styles.buttonDisabled]}
              onPress={() => addQuestions.mutate(chosen, { onSuccess: onClose })}
              disabled={!canAdd}
              accessibilityRole="button"
              testID="add-suggestions-button"
            >
              <Text style={styles.addButtonText}>
                {addQuestions.isPending ? t('saving') : t('addSelected', { count: chosen.length })}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingScreen>
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerSpacer: { width: 48 },
    title: { fontSize: fontSizes.title, fontWeight: '500', color: colors.text },
    linkMuted: { color: colors.textSubtle, fontSize: fontSizes.body, fontWeight: '500' },
    body: { flex: 1 },
    bodyContent: { padding: 16, gap: 8 },
    buttonDisabled: { opacity: 0.5 },
    error: {
      color: colors.danger,
      backgroundColor: colors.dangerSurface,
      borderRadius: radius.control,
      padding: 12,
      fontSize: fontSizes.body,
    },
    suggestions: { gap: 8, marginTop: 4 },
    sectionLabel: { fontSize: fontSizes.body, fontWeight: '500', color: colors.text },
    note: { fontSize: fontSizes.meta, color: colors.warning },
    suggestion: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      minHeight: 48,
      padding: 12,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    suggestionOn: { borderColor: colors.primary, backgroundColor: colors.primarySurface },
    suggestionText: {
      flex: 1,
      fontSize: fontSizes.body,
      lineHeight: lineHeights.body,
      color: colors.text,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: radius.chip,
      borderWidth: 2,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxOn: { borderColor: colors.primary, backgroundColor: colors.primary },
    footer: {
      padding: 16,
      gap: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
    footerNote: { fontSize: fontSizes.meta, color: colors.textSubtle, textAlign: 'center' },
    addButton: {
      minHeight: 52,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.card,
      backgroundColor: colors.primary,
    },
    addButtonText: { color: colors.onPrimary, fontSize: fontSizes.body, fontWeight: '500' },
  });
}
