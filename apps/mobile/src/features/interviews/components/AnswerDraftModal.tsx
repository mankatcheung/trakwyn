import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { KeyboardAvoidingScreen } from '../../../components/KeyboardAvoidingScreen';
import { useTranslation } from 'react-i18next';
import { INTERVIEW_QUESTION_LIMITS } from '../types';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { AiGeneratedBadge } from './AiGeneratedBadge';
import { AiCreditCost } from '../../ai/components/AiCreditCost';
import { radius } from '../../../theme/spacing';
import { fontSizes, lineHeights, tabularNums } from '../../../theme/typography';

interface AnswerDraftModalProps {
  question: string;
  /** The AI's draft. The screen re-keys the modal when a new one arrives. */
  initialDraft: string;
  isSaving: boolean;
  isRegenerating: boolean;
  onSave: (answer: string) => void;
  onRegenerate: () => void;
  onDiscard: () => void;
}

/**
 * An AI-drafted answer held open for review. It is only a suggestion until
 * saved; saving marks it `ai`, and that label then stays on the answer however
 * it is edited afterwards.
 */
export function AnswerDraftModal({
  question,
  initialDraft,
  isSaving,
  isRegenerating,
  onSave,
  onRegenerate,
  onDiscard,
}: AnswerDraftModalProps) {
  const { t } = useTranslation('interviews');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [text, setText] = useState(initialDraft);

  const busy = isSaving || isRegenerating;
  const canSave = !busy && text.trim().length > 0;

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onDiscard}
      testID="answer-draft-modal"
    >
      <KeyboardAvoidingScreen style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={onDiscard} testID="answer-draft-discard-button">
            <Text style={styles.linkMuted}>{t('discardDraft')}</Text>
          </Pressable>
          <Text style={styles.title}>{t('practiceAnswerLabel')}</Text>
          <Pressable
            onPress={() => onSave(text)}
            disabled={!canSave}
            testID="answer-draft-save-button"
          >
            <Text style={[styles.link, !canSave && styles.linkDisabled]}>
              {isSaving ? t('saving') : t('saveAnswer')}
            </Text>
          </Pressable>
        </View>

        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          <Text style={styles.question}>{question}</Text>
          <AiGeneratedBadge label={t('aiDraft')} testID="answer-draft-badge" />
          <TextInput
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            value={text}
            onChangeText={setText}
            maxLength={INTERVIEW_QUESTION_LIMITS.ANSWER_MAX_CHARS}
            multiline
            editable={!busy}
            testID="answer-draft-input"
          />
          <Text style={styles.counter}>
            {text.length} / {INTERVIEW_QUESTION_LIMITS.ANSWER_MAX_CHARS}
          </Text>
          <Text style={styles.review}>{t('aiDraftReview')}</Text>
          <Pressable
            style={[styles.secondaryButton, busy && styles.buttonDisabled]}
            onPress={onRegenerate}
            disabled={busy}
            accessibilityRole="button"
            testID="answer-draft-regenerate-button"
          >
            <Text style={styles.secondaryButtonText}>
              {isRegenerating ? t('generating') : t('regenerate')}
            </Text>
          </Pressable>
          <AiCreditCost feature="mockAnswer" />
        </ScrollView>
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
    title: { fontSize: fontSizes.title, fontWeight: '500', color: colors.text },
    linkMuted: { color: colors.textSubtle, fontSize: fontSizes.body, fontWeight: '500' },
    link: { color: colors.primary, fontSize: fontSizes.body, fontWeight: '500' },
    linkDisabled: { color: colors.textFaint },
    body: { flex: 1 },
    bodyContent: { padding: 16, gap: 8 },
    question: {
      fontSize: fontSizes.title,
      fontWeight: '500',
      color: colors.text,
      lineHeight: lineHeights.title,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.control,
      paddingHorizontal: 12,
      paddingVertical: 12,
      fontSize: fontSizes.title,
      backgroundColor: colors.surface,
      color: colors.text,
      minHeight: 220,
      textAlignVertical: 'top',
    },
    counter: {
      fontVariant: tabularNums,
      fontSize: fontSizes.meta,
      color: colors.textFaint,
      alignSelf: 'flex-end',
    },
    review: { fontSize: fontSizes.meta, color: colors.textSubtle },
    secondaryButton: {
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.primary,
      backgroundColor: colors.primarySurface,
    },
    secondaryButtonText: { color: colors.primary, fontSize: fontSizes.body, fontWeight: '500' },
    buttonDisabled: { opacity: 0.5 },
  });
}
