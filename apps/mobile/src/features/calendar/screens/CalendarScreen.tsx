import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useCalendarEvents } from '../hooks/useCalendarQueries';
import { buildGrid, dateFromDayKey, dayKey, goToPeriod } from '../lib/calendarGrid';
import { getErrorMessage } from '../../../lib/errors';
import type { CalendarEvent, CalendarEventKind, CalendarViewMode } from '../types';
import { useTheme } from '../../../theme/ThemeContext';
import type { ThemeColors } from '../../../theme/colors';
import { statusDotColor } from '../../applications/lib/statusColors';
import { useLanguage } from '../../../i18n/LanguageContext';
import { radius } from '../../../theme/spacing';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Icon } from '../../../components/Icon';
import { fontSizes, tabularNums } from '../../../theme/typography';

/** How far the period title may shrink to fit on one line, for narrow screens and long locales. */
const TITLE_MIN_FONT_SCALE = 0.7;
/** The most system text size may enlarge the title: past this even the shrunk date is cut off. */
const TITLE_MAX_FONT_SIZE_MULTIPLIER = 1.3;

function eventDotColor(colors: ThemeColors): Record<CalendarEventKind, string> {
  return {
    applied: colors.primary,
    // The interview is the interviewing status colour. `warning` is that colour, so the
    // follow-up reminder takes a neutral one to stay distinguishable.
    followUp: colors.textMuted,
    interview: statusDotColor('interviewing', colors),
  };
}

function weekdayLabels(locale: string): string[] {
  // Jan 4, 2026 is a Sunday — used purely as a stable weekday-index anchor.
  return Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 0, 4 + i).toLocaleDateString(locale, { weekday: 'short' }),
  );
}

function periodLabel(
  viewMode: CalendarViewMode,
  anchor: Date,
  grid: Date[],
  locale: string,
): string {
  if (viewMode === 'month') {
    return anchor.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  }
  if (viewMode === 'week') {
    const start = grid[0].toLocaleDateString(locale, { month: 'short', day: 'numeric' });
    const end = grid[6].toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return `${start} – ${end}`;
  }
  // Short names: the long form does not fit beside the arrows on a phone.
  return anchor.toLocaleDateString(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function focusedDayLabel(dayInFocus: string, locale: string): string {
  return dateFromDayKey(dayInFocus).toLocaleDateString(locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function eventTime(dateIso: string, locale: string): { value: string; meridiem: string } {
  const parts = new Date(dateIso)
    .toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
    .split(' ');
  return { value: parts[0], meridiem: parts[1] ?? '' };
}

export function CalendarScreen() {
  const { t } = useTranslation('calendar');
  const { resolvedLanguage } = useLanguage();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const eventDotColorMap = useMemo(() => eventDotColor(colors), [colors]);
  const weekdayLabelList = useMemo(() => weekdayLabels(resolvedLanguage), [resolvedLanguage]);
  const EVENT_LABEL: Record<CalendarEventKind, string> = {
    applied: t('eventLabel.applied'),
    followUp: t('eventLabel.followUp'),
    interview: t('eventLabel.interview'),
  };
  const VIEW_MODES: { mode: CalendarViewMode; label: string }[] = [
    { mode: 'month', label: t('viewModes.month') },
    { mode: 'week', label: t('viewModes.week') },
    { mode: 'day', label: t('viewModes.day') },
  ];
  const router = useRouter();
  const { data: events, isLoading, isError, error, refetch } = useCalendarEvents();

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [anchorDate, setAnchorDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events ?? []) {
      const key = dayKey(new Date(e.date));
      const list = map.get(key) ?? [];
      list.push(e);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const grid = useMemo(() => buildGrid(viewMode, anchorDate), [viewMode, anchorDate]);

  const today = dayKey(new Date());
  const anchorDayKey = dayKey(anchorDate);
  const dayInFocus = viewMode === 'day' ? anchorDayKey : selectedDay;
  const focusedEvents = dayInFocus ? (eventsByDay.get(dayInFocus) ?? []) : [];

  const changePeriod = (delta: number) => {
    setAnchorDate((prev) => goToPeriod(viewMode, prev, delta));
    setSelectedDay(null);
  };

  const changeViewMode = (mode: CalendarViewMode) => {
    if (mode === 'day' && selectedDay) setAnchorDate(dateFromDayKey(selectedDay));
    setViewMode(mode);
    setSelectedDay(null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text
          style={styles.headerTitle}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={TITLE_MIN_FONT_SCALE}
          maxFontSizeMultiplier={TITLE_MAX_FONT_SIZE_MULTIPLIER}
          testID="calendar-period-title"
        >
          {periodLabel(viewMode, anchorDate, grid, resolvedLanguage)}
        </Text>
        <View style={styles.periodNav}>
          <Pressable
            style={styles.periodArrowButton}
            onPress={() => changePeriod(-1)}
            testID="calendar-previous-period"
            hitSlop={8}
          >
            <Icon icon={ChevronLeft} color={colors.textMuted} />
          </Pressable>
          <Pressable
            style={styles.periodArrowButton}
            onPress={() => changePeriod(1)}
            testID="calendar-next-period"
            hitSlop={8}
          >
            <Icon icon={ChevronRight} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.viewModeRow}>
        {VIEW_MODES.map(({ mode, label }) => (
          <Pressable
            key={mode}
            style={[styles.viewModeChip, viewMode === mode && styles.viewModeChipActive]}
            onPress={() => changeViewMode(mode)}
            testID={`calendar-view-${mode}`}
          >
            <Text style={[styles.viewModeText, viewMode === mode && styles.viewModeTextActive]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator style={styles.loading} size="large" color={colors.primary} />
      ) : isError ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{getErrorMessage(error)}</Text>
          <Pressable onPress={() => void refetch()}>
            <Text style={styles.link}>{t('retry')}</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {viewMode !== 'day' && (
            <>
              <View style={styles.weekdayRow}>
                {weekdayLabelList.map((label, i) => (
                  <Text key={`${label}-${i}`} style={styles.weekdayLabel}>
                    {label}
                  </Text>
                ))}
              </View>
              <View style={styles.grid}>
                {grid.map((date) => {
                  const key = dayKey(date);
                  const inMonth = viewMode === 'week' || date.getMonth() === anchorDate.getMonth();
                  const dayEvents = eventsByDay.get(key) ?? [];
                  const eventTypes = [...new Set(dayEvents.map((e) => e.type))];
                  const isToday = key === today;
                  const isSelected = key === selectedDay;
                  return (
                    <Pressable
                      key={key}
                      style={styles.dayCell}
                      onPress={() => setSelectedDay(key === selectedDay ? null : key)}
                      testID={`calendar-day-${key}`}
                    >
                      <View
                        style={[styles.dayNumberBadge, isSelected && styles.dayNumberBadgeSelected]}
                      >
                        <Text
                          style={[
                            styles.dayNumber,
                            !inMonth && styles.dayNumberDim,
                            isToday && !isSelected && styles.dayNumberToday,
                            isSelected && styles.dayNumberSelected,
                          ]}
                        >
                          {date.getDate()}
                        </Text>
                      </View>
                      {eventTypes.length > 0 && (
                        <View style={styles.dotRow}>
                          {eventTypes.map((type) => (
                            <View
                              key={type}
                              testID={`calendar-dot-${type}`}
                              style={[styles.dot, { backgroundColor: eventDotColorMap[type] }]}
                            />
                          ))}
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <View style={styles.eventsSection}>
            {dayInFocus && viewMode !== 'day' && (
              <Text style={styles.focusedDayLabel}>
                {focusedDayLabel(dayInFocus, resolvedLanguage)}
              </Text>
            )}
            {!dayInFocus && <Text style={styles.hintText}>{t('selectDayHint')}</Text>}
            {dayInFocus && focusedEvents.length === 0 && (
              <Text style={styles.hintText}>{t('noEventsOnDay')}</Text>
            )}
            {dayInFocus &&
              focusedEvents.map((event) => {
                const time = eventTime(event.date, resolvedLanguage);
                return (
                  <Pressable
                    key={event.id}
                    style={styles.eventRow}
                    onPress={() => router.push(`./applications/${event.applicationId}`)}
                    testID={`calendar-event-${event.id}`}
                  >
                    <View style={styles.eventTime}>
                      <Text style={styles.eventTimeValue}>{time.value}</Text>
                      {time.meridiem ? (
                        <Text style={styles.eventTimeMeridiem}>{time.meridiem}</Text>
                      ) : null}
                    </View>
                    <View
                      style={[styles.eventBar, { backgroundColor: eventDotColorMap[event.type] }]}
                    />
                    <View style={styles.eventText}>
                      <Text style={styles.eventTitle}>
                        {event.type === 'interview' && event.interviewRoundType
                          ? t('eventTitleWithRound', {
                              label: EVENT_LABEL[event.type],
                              round: event.interviewRoundType,
                              company: event.company,
                            })
                          : t('eventTitlePlain', {
                              label: EVENT_LABEL[event.type],
                              company: event.company,
                            })}
                      </Text>
                      <Text style={styles.eventRole}>{event.role}</Text>
                    </View>
                  </Pressable>
                );
              })}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 12,
      gap: 12,
    },
    headerTitle: { flex: 1, fontSize: fontSizes.display, fontWeight: '500', color: colors.text },
    periodNav: { flexDirection: 'row', gap: 8 },
    periodArrowButton: {
      width: 36,
      height: 36,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    periodLabel: {
      fontSize: fontSizes.body,
      fontWeight: '500',
      color: colors.textMuted,
      minWidth: 160,
      textAlign: 'center',
    },
    viewModeRow: {
      flexDirection: 'row',
      marginHorizontal: 16,
      marginBottom: 16,
      backgroundColor: colors.surfaceAlt,
      borderRadius: radius.control,
      padding: 4,
    },
    viewModeChip: {
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radius.control,
    },
    viewModeChipActive: { backgroundColor: colors.surface },
    viewModeText: {
      fontSize: fontSizes.body,
      color: colors.textSubtle,
      fontWeight: '500',
      textAlign: 'center',
    },
    viewModeTextActive: { color: colors.text, fontWeight: '500' },
    loading: { marginTop: 40 },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
    error: { color: colors.danger, fontSize: fontSizes.body, textAlign: 'center' },
    link: { color: colors.primary, fontSize: fontSizes.body, fontWeight: '500' },
    scrollContent: { paddingHorizontal: 16, paddingBottom: 40 },
    weekdayRow: { flexDirection: 'row' },
    weekdayLabel: {
      flex: 1,
      textAlign: 'center',
      fontSize: fontSizes.meta,
      fontWeight: '500',
      color: colors.textFaint,
      paddingVertical: 4,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    dayCell: {
      width: '14.2857%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    dayNumberBadge: {
      width: 32,
      height: 32,
      borderRadius: radius.panel,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayNumberBadgeSelected: { backgroundColor: colors.primary },
    dayNumber: { fontVariant: tabularNums, fontSize: fontSizes.body, color: colors.textMuted },
    dayNumberDim: { color: colors.borderStrong },
    dayNumberToday: { fontWeight: '500', color: colors.primary },
    dayNumberSelected: { fontWeight: '500', color: colors.onPrimary },
    dotRow: { flexDirection: 'row', gap: 2 },
    dot: { width: 6, height: 6, borderRadius: radius.chip },
    eventsSection: { marginTop: 8, gap: 8 },
    focusedDayLabel: {
      fontSize: fontSizes.title,
      fontWeight: '500',
      color: colors.text,
      marginBottom: 2,
    },
    hintText: {
      textAlign: 'center',
      color: colors.textFaint,
      fontSize: fontSizes.meta,
      paddingVertical: 16,
    },
    eventRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      paddingVertical: 16,
      paddingHorizontal: 16,
    },
    eventTime: { width: 44, alignItems: 'flex-start' },
    eventTimeValue: {
      fontVariant: tabularNums,
      fontSize: fontSizes.title,
      fontWeight: '500',
      color: colors.text,
    },
    eventTimeMeridiem: { fontSize: fontSizes.meta, color: colors.textFaint, fontWeight: '500' },
    eventBar: { width: 3, alignSelf: 'stretch', borderRadius: radius.chip },
    eventText: { flex: 1, gap: 2 },
    eventTitle: { fontSize: fontSizes.title, fontWeight: '500', color: colors.text },
    eventRole: { fontSize: fontSizes.body, color: colors.textSubtle },
  });
}
