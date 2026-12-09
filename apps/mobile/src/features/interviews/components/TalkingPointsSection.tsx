import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { KeyboardAvoidingScreen } from '../../../components/KeyboardAvoidingScreen';
import { useTranslation } from 'react-i18next';
import { AiActionBar } from '../../ai/components/AiActionBar';
import { useGenerateMockTalkingPoints } from '../hooks/useMockInterviewQuestionMutations';
import type { MockInterviewQuestion } from '../types';
import { BackgroundChooser, type MockBackground } from './BackgroundChooser';
import { AiGeneratedBadge } from './AiGeneratedBadge';
import { getErrorMessage } from '../../../lib/errors';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { fontSizes, lineHeights } from '../../../theme/typography';

interface TalkingPointsSectionProps {
  applicationId: string;
  roundId: string;
  question: MockInterviewQuestion;
}

/** The saved bullets of a question, one per line, without their leading dash. */
export function talkingPointBullets(talkingPoints: string | null): string[] {
  return (talkingPoints ?? '')
    .split('\n')
    .map((line) => line.replace(/^-\s*/, '').trim())
    .filter(Boolean);
}

/**
 * Talking points for one practice question (JEF-394): short bullets the user can
 * say, each citing the entry of their own experience it comes from. They are
 * saved on the question, labelled as AI generated.
 */
export function TalkingPointsSection({
  applicationId,
  roundId,
  question,
}: TalkingPointsSectionProps) {
  const { t, i18n } = useTranslation('interviews');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const generate = useGenerateMockTalkingPoints(applicationId, roundId);
  const [open, setOpen] = useState(false);
  // Talking points are meaningless without a source, so the profile starts on.
  const [background, setBackground] = useState<MockBackground>({
    useProfile: true,
    documentId: null,
  });
  const [nothingRelevant, setNothingRelevant] = useState(false);
  const [instructions, setInstructions] = useState('');

  const bullets = talkingPointBullets(question.talkingPoints);
  const hasSource = background.useProfile || background.documentId !== null;

  const openDialog = () => {
    generate.reset();
    setNothingRelevant(false);
    setBackground({ useProfile: true, documentId: null });
    setInstructions('');
    setOpen(true);
  };

  const run = () =>
    generate.mutate(
      {
        questionId: question.id,
        prompt: instructions,
        useProfile: background.useProfile,
        documentId: background.documentId,
      },
      {
        onSuccess: (result) => {
          setNothingRelevant(result.nothingRelevant);
          if (!result.nothingRelevant) setOpen(false);
        },
      },
    );

  return (
    <View style={styles.section}>
      {bullets.length > 0 ? (
        <View style={styles.bullets} testID={`talking-points-${question.id}`}>
          <View style={styles.bulletsHeader}>
            <Text style={styles.heading}>{t('talkingPoints')}</Text>
            <AiGeneratedBadge testID={`talking-points-badge-${question.id}`} />
          </View>
          {question.talkingPointsGeneratedAt ? (
            <Text style={styles.generatedOn}>
              {t('talkingPointsGeneratedOn', {
                date: new Date(question.talkingPointsGeneratedAt).toLocaleDateString(i18n.language),
              })}
            </Text>
          ) : null}
          {bullets.map((bullet) => (
            <Text key={bullet} style={styles.bullet}>
              • {bullet}
            </Text>
          ))}
        </View>
      ) : null}

      <Pressable
        style={styles.button}
        onPress={openDialog}
        accessibilityRole="button"
        testID={`talking-points-button-${question.id}`}
      >
        <Text style={styles.buttonText}>
          {bullets.length > 0 ? t('regenerateTalkingPoints') : t('talkingPoints')}
        </Text>
      </Pressable>

      {open ? (
        <Modal
          visible
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setOpen(false)}
          testID="talking-points-modal"
        >
          <KeyboardAvoidingScreen style={styles.modal}>
            <View style={styles.modalHeader}>
              <Pressable onPress={() => setOpen(false)} testID="talking-points-cancel-button">
                <Text style={styles.linkMuted}>{t('cancel')}</Text>
              </Pressable>
              <Text style={styles.modalTitle}>{t('talkingPoints')}</Text>
              <View style={styles.headerSpacer} />
            </View>
            <ScrollView contentContainerStyle={styles.modalBody}>
              <Text style={styles.questionText}>{question.question}</Text>
              <BackgroundChooser
                applicationId={applicationId}
                value={background}
                onChange={setBackground}
              />
              {nothingRelevant ? (
                <Text style={styles.note} testID="talking-points-nothing-relevant">
                  {t('talkingPointsNothingRelevant')}
                </Text>
              ) : null}
              {generate.isError ? (
                <Text style={styles.error}>{getErrorMessage(generate.error)}</Text>
              ) : null}
              <AiActionBar
                feature="talkingPoints"
                label={t('generateTalkingPoints')}
                loading={generate.isPending}
                disabled={!hasSource}
                onRun={run}
                buttonTestID="talking-points-submit-button"
                instructions={{
                  value: instructions,
                  onChange: setInstructions,
                  collapsible: true,
                  placeholder: t('talkingPointsPromptPlaceholder'),
                  inputTestID: 'talking-points-prompt-input',
                  toggleTestID: 'talking-points-instructions-toggle',
                }}
              />
            </ScrollView>
          </KeyboardAvoidingScreen>
        </Modal>
      ) : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    section: { gap: 8 },
    bullets: {
      gap: 4,
      padding: 12,
      borderRadius: radius.control,
      backgroundColor: colors.primarySurface,
    },
    bulletsHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    heading: { fontSize: fontSizes.body, fontWeight: '500', color: colors.text },
    generatedOn: { fontSize: fontSizes.meta, color: colors.textSubtle },
    bullet: { fontSize: fontSizes.body, lineHeight: lineHeights.body, color: colors.text },
    button: {
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    buttonText: { color: colors.primary, fontSize: fontSizes.body, fontWeight: '500' },
    modal: { flex: 1, backgroundColor: colors.background },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerSpacer: { width: 48 },
    modalTitle: { fontSize: fontSizes.title, fontWeight: '500', color: colors.text },
    linkMuted: { color: colors.textSubtle, fontSize: fontSizes.body, fontWeight: '500' },
    modalBody: { padding: 16, gap: 12 },
    questionText: { fontSize: fontSizes.title, fontWeight: '500', color: colors.text },
    note: { fontSize: fontSizes.body, color: colors.warning },
    error: {
      color: colors.danger,
      backgroundColor: colors.dangerSurface,
      borderRadius: radius.control,
      padding: 12,
      fontSize: fontSizes.body,
    },
  });
}
