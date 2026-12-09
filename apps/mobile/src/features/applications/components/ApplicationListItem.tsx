import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Application } from '../types';
import { StatusBadge } from './StatusBadge';
import { StarIcon } from './ApplicationIcons';
import { initialsOf } from '../../../lib/initials';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import type { ApplicationDisplayFields } from '../lib/applicationDisplayFields';
import { defaultApplicationDisplayFields } from '../lib/applicationDisplayFields';
import { radius } from '../../../theme/spacing';
import { fontSizes, tabularNums } from '../../../theme/typography';

// The same cut-off as web's ApplicationRow; the rest are counted in a "+N" chip (JEF-751).
export const MAX_VISIBLE_TAGS = 3;

interface Props {
  application: Application;
  onPress: () => void;
  displayFields?: ApplicationDisplayFields;
}

export function ApplicationListItem({
  application,
  onPress,
  displayFields = defaultApplicationDisplayFields(),
}: Props) {
  const { t } = useTranslation('applications');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const subtitle = [application.company, displayFields.location ? application.location : null]
    .filter(Boolean)
    .join(' · ');
  const hiddenTagCount = Math.max(0, application.tags.length - MAX_VISIBLE_TAGS);

  return (
    <Pressable
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
      onPress={onPress}
      testID={`application-item-${application.id}`}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initialsOf(application.company).slice(0, 2)}</Text>
      </View>
      <View style={styles.textColumn}>
        <View style={styles.roleRow}>
          {displayFields.role ? (
            <Text style={styles.role} numberOfLines={1}>
              {application.role}
            </Text>
          ) : null}
          {displayFields.starred && application.starred ? (
            <StarIcon color={colors.warning} size={13} filled />
          ) : null}
        </View>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
        {displayFields.tags && application.tags.length > 0 ? (
          <View style={styles.tagsRow} testID={`application-item-tags-${application.id}`}>
            {application.tags.slice(0, MAX_VISIBLE_TAGS).map((tag) => (
              <Text key={tag} style={styles.tag} numberOfLines={1}>
                {tag}
              </Text>
            ))}
            {hiddenTagCount > 0 ? (
              <Text
                style={styles.moreTags}
                accessibilityLabel={t('list.moreTagsAria', { count: hiddenTagCount })}
                testID={`application-item-more-tags-${application.id}`}
              >
                +{hiddenTagCount}
              </Text>
            ) : null}
          </View>
        ) : null}
        {displayFields.ghosted && application.likelyGhosted ? (
          <Text style={styles.ghostedBadge}>{t('list.likelyGhosted')}</Text>
        ) : null}
      </View>
      <View style={styles.trailing}>
        {displayFields.date ? (
          <Text style={styles.date}>
            {new Date(application.appliedAt ?? application.createdAt).toLocaleDateString()}
          </Text>
        ) : null}
        {displayFields.status ? <StatusBadge status={application.status} /> : null}
      </View>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: radius.panel,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
    },
    pressed: { backgroundColor: colors.surfaceAlt },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: radius.control,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceAlt,
      flexShrink: 0,
    },
    avatarText: { fontSize: fontSizes.meta, fontWeight: '500', color: colors.textMuted },
    // minWidth 0 keeps the column inside the space left of `trailing`, so
    // nothing in it can run under the date and status badge (JEF-751).
    textColumn: { flex: 1, minWidth: 0, gap: 2 },
    roleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    role: { fontSize: fontSizes.title, fontWeight: '500', color: colors.text },
    subtitle: { fontSize: fontSizes.meta, color: colors.textSubtle },
    // Tags wrap onto a second line rather than overflowing the column, and a
    // tag wider than the column truncates with an ellipsis (JEF-751).
    tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
    tag: {
      fontSize: fontSizes.meta,
      fontWeight: '500',
      color: colors.primary,
      backgroundColor: colors.primarySurface,
      borderRadius: radius.chip,
      paddingHorizontal: 8,
      paddingVertical: 2,
      flexShrink: 1,
      maxWidth: '100%',
    },
    moreTags: {
      fontSize: fontSizes.meta,
      color: colors.textFaint,
      paddingVertical: 2,
      alignSelf: 'center',
    },
    ghostedBadge: {
      fontSize: fontSizes.meta,
      fontWeight: '500',
      color: colors.warning,
      marginTop: 2,
    },
    trailing: { alignItems: 'flex-end', gap: 4, flexShrink: 0 },
    date: { fontVariant: tabularNums, fontSize: fontSizes.meta, color: colors.textFaint },
  });
}
