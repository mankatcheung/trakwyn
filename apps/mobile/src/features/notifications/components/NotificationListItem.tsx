import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { timeAgo } from '../lib/timeAgo';
import type { NotificationItem } from '../types';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { AlarmClock, CalendarDays, ShieldAlert, type LucideIcon } from 'lucide-react-native';
import { Icon } from '../../../components/Icon';
import { fontSizes, tabularNums } from '../../../theme/typography';

const TYPE_ICON: Record<NotificationItem['type'], LucideIcon> = {
  interview_reminder: CalendarDays,
  follow_up_reminder: AlarmClock,
  security_alert: ShieldAlert,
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
      <View style={styles.icon}>
        <Icon icon={TYPE_ICON[notification.type]} color={colors.textMuted} />
      </View>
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
    icon: { width: 18, marginTop: 2 },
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
