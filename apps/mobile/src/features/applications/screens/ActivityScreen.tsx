import React, { useMemo } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useActivityLogsPage } from '../hooks/useApplicationQueries';
import { getErrorMessage } from '../../../lib/errors';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { radius } from '../../../theme/spacing';
import { fontSizes, tabularNums } from '../../../theme/typography';

const EVENT_LABELS: Record<string, string> = {
  status_changed: 'Status changed',
  note_added: 'Note added',
  note_deleted: 'Note deleted',
  document_uploaded: 'Document uploaded',
  document_deleted: 'Document deleted',
  interview_added: 'Interview round added',
  field_updated: 'Fields updated',
};

/** How far from the end of the list, in screens, the next page starts loading. */
const LOAD_MORE_THRESHOLD = 0.5;

function formatActivityDetail(eventType: string, payloadStr: string): string {
  try {
    const payload = JSON.parse(payloadStr);
    if (eventType === 'status_changed') return `${payload.from} → ${payload.to}`;
    if (eventType === 'field_updated' && Array.isArray(payload.fields)) {
      return payload.fields.join(', ');
    }
  } catch {
    // Payload isn't JSON or doesn't have the expected shape — show nothing extra.
  }
  return '';
}

export function ActivityScreen() {
  const { t } = useTranslation('applications');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { id: applicationId } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, isError, error, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useActivityLogsPage(applicationId);
  const activityLogs = useMemo(
    () => data?.pages.flatMap((page) => page.activityLogsPage.items) ?? [],
    [data],
  );

  // A failed page leaves the query in `error` with the loaded pages kept, so do
  // not ask again on our own: that would retry in a loop. The footer's Retry does.
  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage && !isError) void fetchNextPage();
  };

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} testID="activity-loading" />
      </View>
    );
  }

  // Nothing loaded and the first request failed. A later page failing keeps the
  // list and shows its error in the footer instead.
  if (isError && activityLogs.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>{getErrorMessage(error)}</Text>
      </View>
    );
  }

  if (activityLogs.length === 0) {
    return (
      <View style={[styles.container, styles.content]}>
        <Text style={styles.emptyText}>{t('detail.noActivityYet')}</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      testID="activity-timeline"
      data={activityLogs}
      keyExtractor={(log) => log.id}
      onEndReached={loadMore}
      onEndReachedThreshold={LOAD_MORE_THRESHOLD}
      renderItem={({ item: log, index }) => {
        const detail = formatActivityDetail(log.eventType, log.payload);
        // The line leads to the next row, so the last loaded row has one only
        // while there is more to load.
        const hasLine = index < activityLogs.length - 1 || Boolean(hasNextPage);
        return (
          <View style={styles.timelineRow}>
            <View style={styles.timelineMarkerColumn}>
              <View style={[styles.timelineDot, index === 0 && styles.timelineDotActive]} />
              {hasLine ? <View style={styles.timelineLine} /> : null}
            </View>
            <View style={styles.timelineContent}>
              <Text style={styles.timelineTitle}>
                {EVENT_LABELS[log.eventType] ?? log.eventType}
                {detail ? <Text style={styles.timelineDetail}> — {detail}</Text> : null}
              </Text>
              <Text style={styles.timelineDate}>{new Date(log.createdAt).toLocaleString()}</Text>
            </View>
          </View>
        );
      }}
      ListFooterComponent={
        isFetchingNextPage ? (
          <ActivityIndicator
            style={styles.loadingMore}
            color={colors.primary}
            testID="activity-load-more-spinner"
          />
        ) : isError ? (
          <View style={styles.loadMoreError}>
            <Text style={styles.error}>{getErrorMessage(error)}</Text>
            <Pressable
              style={styles.retryButton}
              onPress={() => void fetchNextPage()}
              accessibilityRole="button"
              testID="activity-load-more-retry"
            >
              <Text style={styles.retryText}>{t('common:retry')}</Text>
            </Pressable>
          </View>
        ) : undefined
      }
    />
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingBottom: 40 },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    error: { fontSize: fontSizes.body, color: colors.danger, textAlign: 'center' },
    emptyText: { fontSize: fontSizes.body, color: colors.textFaint },
    timelineRow: { flexDirection: 'row', gap: 12 },
    timelineMarkerColumn: { alignItems: 'center', width: 12 },
    timelineDot: {
      width: 10,
      height: 10,
      borderRadius: radius.chip,
      backgroundColor: colors.border,
      marginTop: 4,
    },
    timelineDotActive: { backgroundColor: colors.primary },
    timelineLine: { width: 1, flex: 1, backgroundColor: colors.border, marginVertical: 2 },
    timelineContent: { flex: 1, paddingBottom: 16 },
    timelineTitle: { fontSize: fontSizes.body, fontWeight: '500', color: colors.text },
    timelineDetail: { fontWeight: '400', color: colors.textSubtle },
    timelineDate: {
      fontVariant: tabularNums,
      fontSize: fontSizes.meta,
      color: colors.textFaint,
      marginTop: 2,
    },
    loadingMore: { paddingVertical: 16 },
    loadMoreError: { alignItems: 'center', gap: 8, paddingVertical: 16 },
    retryButton: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.control,
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    retryText: { fontSize: fontSizes.body, color: colors.text, fontWeight: '500' },
  });
}
