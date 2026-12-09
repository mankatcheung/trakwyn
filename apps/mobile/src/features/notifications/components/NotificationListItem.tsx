import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { timeAgo } from '../lib/timeAgo';
import type { NotificationItem } from '../types';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { fontSizes, tabularNums } from '../../../theme/typography';

const TYPE_LABEL: Record<NotificationItem['type'], string> = {
  interview_reminder: '📅',
  follow_up_reminder: '⏰',
  security_alert: '🛡️',
};

interface NotificationListItemProps {
  notification: NotificationItem;
  onPress: () => void;
}

export function NotificationListItem({ notification, onPress }: NotificationListItemProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Pressable
      style={[styles.container, !notification.read && styles.unreadContainer]}
      onPress={onPress}
      testID={`notification-row-${notification.id}`}
    >
      <Text style={styles.icon}>{TYPE_LABEL[notification.type]}</Text>
      <View style={styles.body}>
        <Text style={[styles.title, !notification.read && styles.unreadTitle]}>
          {notification.title}
        </Text>
        <Text style={styles.text} numberOfLines={2}>
          {notification.body}
        </Text>
        <Text style={styles.time}>{timeAgo(notification.createdAt)}</Text>
      </View>
      {!notification.read && <View style={styles.dot} testID="unread-dot" />}
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.surface,
    },
    unreadContainer: { backgroundColor: colors.primarySurface },
    icon: { fontSize: fontSizes.title },
    body: { flex: 1, gap: 2 },
    title: { fontSize: fontSizes.body, color: colors.textMuted },
    unreadTitle: { fontWeight: '500', color: colors.text },
    text: { fontSize: fontSizes.meta, color: colors.textSubtle },
    time: {
      fontVariant: tabularNums,
      fontSize: fontSizes.meta,
      color: colors.textFaint,
      marginTop: 2,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: radius.chip,
      backgroundColor: colors.primary,
      marginTop: 4,
    },
  });
}
