import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import '../../../../i18n';

jest.mock('../../hooks/useCalendarQueries', () => ({ useCalendarEvents: jest.fn() }));
jest.mock('expo-router', () => ({ useRouter: jest.fn() }));

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));
jest.mock('../../../../i18n/LanguageContext', () => ({
  useLanguage: jest.fn(() => ({ mode: 'system', resolvedLanguage: 'en', setMode: jest.fn() })),
}));
import { useRouter } from 'expo-router';
import { useCalendarEvents } from '../../hooks/useCalendarQueries';
import { CalendarScreen } from '../CalendarScreen';
import { dayKey } from '../../lib/calendarGrid';
import type { CalendarEvent } from '../../types';
import { useTheme } from '../../../../theme/ThemeContext';
import { darkColors, lightColors } from '../../../../theme/colors';
import { statusDotColor } from '../../../applications/lib/statusColors';
import { useLanguage } from '../../../../i18n/LanguageContext';

const mockedUseCalendarEvents = jest.mocked(useCalendarEvents);
const mockedUseRouter = jest.mocked(useRouter);
const mockedUseTheme = jest.mocked(useTheme);
const mockedUseLanguage = jest.mocked(useLanguage);

const today = new Date();
const todayKey = dayKey(today);

const events: CalendarEvent[] = [
  {
    id: 'evt-1',
    applicationId: 'app-1',
    company: 'Stripe',
    role: 'Engineer',
    type: 'interview',
    date: today.toISOString(),
    interviewRoundType: 'Onsite',
  },
];

function renderScreen(push = jest.fn()) {
  mockedUseRouter.mockReturnValue({ push } as never);
  return render(<CalendarScreen />);
}

describe('CalendarScreen', () => {
  beforeEach(() => {
    mockedUseTheme.mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
    jest.clearAllMocks();
    mockedUseLanguage.mockReturnValue({
      mode: 'system',
      resolvedLanguage: 'en',
      setMode: jest.fn(),
    } as never);
    mockedUseCalendarEvents.mockReturnValue({
      data: events,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
  });

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ])(
    'colours the interview dot as the interviewing status and the other kinds apart (%s, JEF-743)',
    async (_scheme, colors) => {
      mockedUseTheme.mockReturnValue({
        mode: _scheme,
        resolvedScheme: _scheme,
        colors,
        setMode: jest.fn(),
      } as never);
      mockedUseCalendarEvents.mockReturnValue({
        data: [
          events[0],
          { ...events[0], id: 'evt-2', type: 'followUp' },
          { ...events[0], id: 'evt-3', type: 'applied' },
        ],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as never);

      const { getByTestId } = await renderScreen();

      const dot = (kind: string) =>
        StyleSheet.flatten(getByTestId(`calendar-dot-${kind}`).props.style);
      expect(dot('interview').backgroundColor).toBe(statusDotColor('interviewing', colors));
      expect(dot('applied').backgroundColor).toBe(colors.primary);
      // Distinct from the interview dot, and never a bright one-off hue.
      expect(dot('followUp').backgroundColor).not.toBe(dot('interview').backgroundColor);
      expect(dot('followUp').backgroundColor).toBe(colors.textMuted);
    },
  );

  it('shows a hint until a day is selected', async () => {
    const { findByText } = await renderScreen();

    await findByText('Select a day to see its events.');
  });

  it('stretches the view-mode picker to the full device width', async () => {
    const { getByTestId } = await renderScreen();

    const monthChip = getByTestId('calendar-view-month');
    const row = monthChip.parent;

    expect(StyleSheet.flatten(row?.props.style)).not.toMatchObject({ alignSelf: 'flex-start' });
    expect(StyleSheet.flatten(monthChip.props.style)).toMatchObject({ flex: 1 });
  });

  it('shows events for the selected day and navigates on tap', async () => {
    const push = jest.fn();
    const { getByTestId, findByText } = await renderScreen(push);

    await fireEvent.press(getByTestId(`calendar-day-${todayKey}`));

    await findByText('Interview (Onsite) — Stripe');
    await fireEvent.press(getByTestId('calendar-event-evt-1'));

    await waitFor(() => expect(push).toHaveBeenCalledWith('./applications/app-1'));
  });

  it('switches to day view, showing that day’s events without a day selection', async () => {
    const { getByTestId, findByText } = await renderScreen();

    await fireEvent.press(getByTestId('calendar-view-day'));

    await findByText('Interview (Onsite) — Stripe');
  });

  describe('day-mode title (JEF-740)', () => {
    beforeEach(() => {
      // A long weekday and month name, which is what used to be cut off.
      jest.useFakeTimers({ advanceTimers: true, now: new Date(2026, 8, 30, 12) });
    });
    afterEach(() => {
      jest.useRealTimers();
    });

    it.each([
      ['en', 'Wed, Sep 30, 2026'],
      ['en-GB', 'Wed, 30 Sept 2026'],
      ['zh-HK', '2026年9月30日週三'],
    ])('uses the short date in %s', async (language, expected) => {
      mockedUseLanguage.mockReturnValue({
        mode: 'system',
        resolvedLanguage: language,
        setMode: jest.fn(),
      } as never);
      const { getByTestId } = await renderScreen();

      await fireEvent.press(getByTestId('calendar-view-day'));

      expect(getByTestId('calendar-period-title').props.children).toBe(expected);
    });

    it('shrinks a title that still does not fit instead of cutting it off', async () => {
      const { getByTestId } = await renderScreen();

      await fireEvent.press(getByTestId('calendar-view-day'));

      expect(getByTestId('calendar-period-title').props).toMatchObject({
        numberOfLines: 1,
        adjustsFontSizeToFit: true,
        minimumFontScale: 0.7,
        // Caps large system text, which the shrink alone cannot absorb.
        maxFontSizeMultiplier: 1.3,
      });
    });
  });

  it('shows a no-events message for a selected day with nothing scheduled', async () => {
    const { getByTestId, findByText } = await renderScreen();

    const otherDay = dayKey(new Date(today.getFullYear(), today.getMonth(), 1));
    // Guard against the 1st happening to be today in a given test run.
    if (otherDay !== todayKey) {
      await fireEvent.press(getByTestId(`calendar-day-${otherDay}`));
      await findByText('No events on this day.');
    }
  });

  it('shows an error state and retries', async () => {
    const refetch = jest.fn();
    mockedUseCalendarEvents.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('boom'),
      refetch,
    } as never);

    const { getByText } = await renderScreen();

    await fireEvent.press(getByText('Retry'));
    expect(refetch).toHaveBeenCalled();
  });
});
