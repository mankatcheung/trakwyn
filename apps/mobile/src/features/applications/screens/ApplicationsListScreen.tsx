import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FloatingActionButton } from '../../../components/FloatingActionButton';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useApplicationsPage, useRefreshApplicationsPage } from '../hooks/useApplicationQueries';
import { ApplicationListItem } from '../components/ApplicationListItem';
import { ApplicationDisplayFieldsPicker } from '../components/ApplicationDisplayFieldsPicker';
import { StatusFilterButton } from '../components/StatusFilterButton';
import { GhostIcon, SearchIcon, StarIcon, TrashIcon } from '../components/ApplicationIcons';
import { BoardScreen } from './BoardScreen';
import type { ApplicationStatus, ApplicationsPageFilters } from '../types';
import { getErrorMessage } from '../../../lib/errors';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { fixedColors } from '../../../theme/colors';
import { useApplicationDisplayFields } from '../lib/applicationDisplayFields';
import { radius } from '../../../theme/spacing';
import { fontSizes } from '../../../theme/typography';

type StatusFilter = 'all' | ApplicationStatus;
type ViewMode = 'list' | 'board';

// The starred/ghosted filter pills keep the same fill in both themes, so the
// icon sitting on them needs a fixed dark tone — it was `colors.surface`, i.e.
// white on gold (1.9:1) in light mode and dark-slate on amber (2.6:1) in dark.
const STAR_COLOR = fixedColors.star;
const GHOST_COLOR = fixedColors.ghost;
const ON_FILTER_PILL_COLOR = fixedColors.onFilterPill;

/** How long the search box must sit still before the server is asked, so a request is not sent per keystroke. */
const SEARCH_DEBOUNCE_MS = 300;
/** Start loading the next page when the list is this many screen-heights from its end. */
const LOAD_MORE_THRESHOLD = 0.5;

export function ApplicationsListScreen() {
  const { t } = useTranslation('applications');
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [starredOnly, setStarredOnly] = useState(false);
  const [ghostedOnly, setGhostedOnly] = useState(false);
  const { fields: displayFields, toggleField: toggleDisplayField } = useApplicationDisplayFields();

  // The server filters and pages (JEF-731): an off filter is simply absent, so
  // the request and its cache key are the same as for "no filter".
  const debouncedSearch = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const filters: ApplicationsPageFilters = {
    ...(statusFilter !== 'all' && { status: statusFilter }),
    ...(starredOnly && { starred: true }),
    ...(ghostedOnly && { likelyGhosted: true }),
    ...(debouncedSearch && { search: debouncedSearch }),
  };

  const {
    data,
    isLoading,
    isError,
    error,
    isRefetching,
    isPlaceholderData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useApplicationsPage(filters);
  const refreshFromStart = useRefreshApplicationsPage(filters);

  const applications = useMemo(
    () => data?.pages.flatMap((page) => page.applicationsPage.items) ?? [],
    [data],
  );

  // A failed page leaves the query in `error` with the loaded pages kept, so do
  // not ask again on our own: that would retry in a loop. The footer's Retry does.
  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage && !isError) void fetchNextPage();
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.viewToggle} testID="applications-view-toggle">
          <Pressable
            style={[styles.viewToggleOption, viewMode === 'list' && styles.viewToggleOptionActive]}
            onPress={() => setViewMode('list')}
            testID="applications-view-list"
          >
            <Text
              style={[styles.viewToggleText, viewMode === 'list' && styles.viewToggleTextActive]}
            >
              {t('list.viewList')}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.viewToggleOption, viewMode === 'board' && styles.viewToggleOptionActive]}
            onPress={() => setViewMode('board')}
            testID="applications-view-board"
          >
            <Text
              style={[styles.viewToggleText, viewMode === 'board' && styles.viewToggleTextActive]}
            >
              {t('list.viewBoard')}
            </Text>
          </Pressable>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            style={styles.trashButton}
            onPress={() => router.push('/applications/trash')}
            accessibilityLabel={t('list.trashAria')}
            testID="applications-trash-button"
          >
            <TrashIcon color={colors.textSubtle} />
          </Pressable>
          <ApplicationDisplayFieldsPicker fields={displayFields} onToggle={toggleDisplayField} />
        </View>
      </View>

      {viewMode === 'board' ? (
        <BoardScreen displayFields={displayFields} />
      ) : (
        <>
          <View style={styles.searchWrapper}>
            <SearchIcon color={colors.textFaint} />
            <TextInput
              placeholderTextColor={colors.textFaint}
              style={styles.search}
              placeholder={t('list.searchPlaceholder')}
              value={search}
              onChangeText={setSearch}
              autoCapitalize="none"
              testID="applications-search-input"
            />
          </View>

          <View style={styles.toggleFiltersRow}>
            <Pressable
              style={[styles.toggleFilter, starredOnly && styles.toggleFilterStarredActive]}
              onPress={() => setStarredOnly((prev) => !prev)}
              accessibilityLabel={t('list.starredAria')}
              testID="applications-filter-starred"
            >
              <StarIcon
                color={starredOnly ? ON_FILTER_PILL_COLOR : STAR_COLOR}
                filled={starredOnly}
                size={15}
              />
            </Pressable>
            <Pressable
              style={[styles.toggleFilter, ghostedOnly && styles.toggleFilterGhostedActive]}
              onPress={() => setGhostedOnly((prev) => !prev)}
              accessibilityLabel={t('list.ghostedAria')}
              testID="applications-filter-ghosted"
            >
              <GhostIcon color={ghostedOnly ? ON_FILTER_PILL_COLOR : GHOST_COLOR} size={15} />
            </Pressable>
            <View style={styles.toggleFiltersSpacer} />
            <StatusFilterButton value={statusFilter} onChange={setStatusFilter} />
          </View>

          {isLoading ? (
            <ActivityIndicator style={styles.loading} size="large" color={colors.primary} />
          ) : isError && !data ? (
            <View style={styles.centered}>
              <Text style={styles.error}>{getErrorMessage(error)}</Text>
            </View>
          ) : applications.length === 0 ? (
            <View style={styles.centered}>
              <Text style={styles.emptyText}>{t('list.empty')}</Text>
            </View>
          ) : (
            <FlatList
              testID="applications-list"
              data={applications}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              refreshControl={
                <RefreshControl
                  // Only a real pull or refetch: not a page loading, and not the
                  // previous rows being held up while a changed filter loads.
                  refreshing={isRefetching && !isFetchingNextPage && !isPlaceholderData}
                  onRefresh={() => void refreshFromStart()}
                />
              }
              onEndReached={loadMore}
              onEndReachedThreshold={LOAD_MORE_THRESHOLD}
              ListFooterComponent={
                isFetchingNextPage ? (
                  <ActivityIndicator
                    style={styles.loadingMore}
                    color={colors.primary}
                    testID="applications-load-more-spinner"
                  />
                ) : isError ? (
                  <View style={styles.loadMoreError}>
                    <Text style={styles.error}>{getErrorMessage(error)}</Text>
                    <Pressable
                      style={styles.retryButton}
                      onPress={() => void fetchNextPage()}
                      accessibilityRole="button"
                      testID="applications-load-more-retry"
                    >
                      <Text style={styles.retryText}>{t('common:retry')}</Text>
                    </Pressable>
                  </View>
                ) : undefined
              }
              renderItem={({ item }) => (
                <ApplicationListItem
                  application={item}
                  onPress={() => router.push(`/applications/${item.id}`)}
                  displayFields={displayFields}
                />
              )}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
            />
          )}

          <FloatingActionButton
            onPress={() => router.push('/applications/new')}
            testID="add-application-button"
          />
        </>
      )}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      margin: 16,
      marginBottom: 0,
    },
    viewToggle: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.control,
      padding: 4,
      alignSelf: 'flex-start',
    },
    viewToggleOption: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.control },
    viewToggleOptionActive: { backgroundColor: colors.surface },
    viewToggleText: { fontSize: fontSizes.body, color: colors.textSubtle, fontWeight: '500' },
    viewToggleTextActive: { color: colors.text, fontWeight: '500' },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    trashButton: {
      width: 36,
      height: 36,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
    },
    toggleFiltersRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginHorizontal: 16,
      marginBottom: 12,
    },
    toggleFilter: {
      width: 40,
      height: 40,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
    },
    toggleFilterStarredActive: { backgroundColor: STAR_COLOR, borderColor: STAR_COLOR },
    toggleFilterGhostedActive: { backgroundColor: GHOST_COLOR, borderColor: GHOST_COLOR },
    toggleFiltersSpacer: { flex: 1 },
    searchWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      margin: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.card,
      paddingHorizontal: 16,
      backgroundColor: colors.surface,
    },
    search: {
      flex: 1,
      paddingVertical: 12,
      fontSize: fontSizes.title,
      color: colors.text,
    },
    list: { paddingHorizontal: 16, paddingBottom: 96 },
    separator: { height: 12 },
    loading: { marginTop: 40 },
    loadingMore: { paddingVertical: 16 },
    loadMoreError: { alignItems: 'center', gap: 8, paddingVertical: 16 },
    retryButton: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: radius.control,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    retryText: { fontSize: fontSizes.body, color: colors.text, fontWeight: '500' },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    emptyText: { fontSize: fontSizes.body, color: colors.textSubtle },
    error: { fontSize: fontSizes.body, color: colors.danger, textAlign: 'center' },
  });
}
