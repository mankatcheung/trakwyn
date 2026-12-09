import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import '../../../../i18n';

jest.mock('../../../applications/hooks/useApplicationQueries', () => ({
  useApplications: jest.fn(),
}));
jest.mock('../../hooks/useDashboardQueries', () => ({
  useDashboardCalendarEvents: jest.fn(),
  useWeeklyApplicationGoal: jest.fn(),
  useOnboardingChecklist: jest.fn(),
  useDismissOnboardingChecklist: jest.fn(),
}));
jest.mock('expo-router', () => ({ useRouter: jest.fn() }));
jest.mock('../../components/CvProfileSummaryCard', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return { CvProfileSummaryCard: () => createElement(View, { testID: 'cv-profile-card-stub' }) };
});

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));
import { useRouter } from 'expo-router';
import { useApplications } from '../../../applications/hooks/useApplicationQueries';
import {
  useDashboardCalendarEvents,
  useDismissOnboardingChecklist,
  useOnboardingChecklist,
  useWeeklyApplicationGoal,
} from '../../hooks/useDashboardQueries';
import { DashboardScreen } from '../DashboardScreen';
import type { Application } from '../../../applications/types';
import { useTheme } from '../../../../theme/ThemeContext';
import { lightColors } from '../../../../theme/colors';
import { StyleSheet } from 'react-native';

const mockedUseApplications = jest.mocked(useApplications);
const mockedUseCalendarEvents = jest.mocked(useDashboardCalendarEvents);
const mockedUseGoal = jest.mocked(useWeeklyApplicationGoal);
const mockedUseOnboardingChecklist = jest.mocked(useOnboardingChecklist);
const mockedUseDismissOnboardingChecklist = jest.mocked(useDismissOnboardingChecklist);
const mockedUseRouter = jest.mocked(useRouter);
const mockedUseTheme = jest.mocked(useTheme);
// A deep module with no types of its own, so it is not imported.
const mockedUseWindowDimensions = jest.requireMock<{ default: jest.Mock }>(
  'react-native/Libraries/Utilities/useWindowDimensions',
).default;

const STAT_LABELS = ['Total', 'Applied', 'Interviewing', 'Offered', 'Follow-up due'];

function windowOf(width: number, fontScale = 1) {
  mockedUseWindowDimensions.mockReturnValue({ width, height: 800, scale: 2, fontScale });
}

const applications: Application[] = [
  {
    id: '1',
    company: 'Acme',
    role: 'Backend Engineer',
    status: 'applied',
    jobUrl: null,
    location: null,
    salaryRange: null,
    description: null,
    appliedAt: null,
    starred: true,
    source: null,
    followUpAt: null,
    tags: [],
    boardPosition: 0,
    likelyGhosted: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

function renderScreen(push = jest.fn(), replace = jest.fn()) {
  mockedUseRouter.mockReturnValue({ push, replace } as never);
  return render(<DashboardScreen />);
}

describe('DashboardScreen', () => {
  beforeEach(() => {
    mockedUseTheme.mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
    jest.clearAllMocks();
    windowOf(375);
    mockedUseCalendarEvents.mockReturnValue({ data: [] } as never);
    mockedUseGoal.mockReturnValue({ data: undefined } as never);
    mockedUseOnboardingChecklist.mockReturnValue({ data: undefined } as never);
    mockedUseDismissOnboardingChecklist.mockReturnValue({ mutate: jest.fn() } as never);
  });

  it('shows stat counts and recent applications', async () => {
    mockedUseApplications.mockReturnValue({
      data: applications,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);

    const { findByText, getByTestId, queryByTestId } = await renderScreen();

    // The title is plain text; a starred application is marked by an icon, not a typed ★ (JEF-742).
    await findByText('Backend Engineer');
    expect(getByTestId('recent-application-starred-1')).toBeTruthy();
    expect(queryByTestId('recent-application-overdue-1')).toBeNull();
    expect(getByTestId('stat-card-Total')).toBeTruthy();
  });

  it('marks a starred, overdue application with icons beside a plain title (JEF-742)', async () => {
    mockedUseApplications.mockReturnValue({
      data: [{ ...applications[0], followUpAt: '2020-01-01T00:00:00.000Z' }],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);

    const { findByText, getByTestId, queryByText } = await renderScreen();

    await findByText('Backend Engineer');
    expect(getByTestId('recent-application-starred-1')).toBeTruthy();
    expect(getByTestId('recent-application-overdue-1')).toBeTruthy();
    expect(queryByText(/[★⚠]/)).toBeNull();
  });

  it('leaves the title to the app bar, with no heading, name or avatar above the cards (JEF-737)', async () => {
    mockedUseApplications.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);

    const { findByTestId, queryByTestId, queryByText } = await renderScreen();

    await findByTestId('stat-card-Total');
    expect(queryByText('Dashboard')).toBeNull();
    expect(queryByText('Welcome back')).toBeNull();
    expect(queryByText('Alex Morgan')).toBeNull();
    expect(queryByText('AM')).toBeNull();
    expect(queryByTestId('dashboard-account-row')).toBeNull();
    expect(queryByTestId('dashboard-avatar')).toBeNull();
  });

  it('shows the CV profile summary card on the dashboard', async () => {
    mockedUseApplications.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);

    const { findByTestId } = await renderScreen();

    expect(await findByTestId('cv-profile-card-stub')).toBeTruthy();
  });

  it('shows the weekly goal progress when present', async () => {
    mockedUseApplications.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    mockedUseGoal.mockReturnValue({
      data: {
        weeklyApplicationGoal: 5,
        currentWeekCount: 2,
        currentWeekStart: '2026-01-01T00:00:00.000Z',
        streakWeeks: 3,
      },
    } as never);

    const { findByText } = await renderScreen();

    await findByText('2 of 5 applications this week');
    await findByText('3-week streak');
  });

  it('shows upcoming events and navigates to the linked application', async () => {
    mockedUseApplications.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    mockedUseCalendarEvents.mockReturnValue({
      data: [
        {
          id: 'evt-1',
          applicationId: 'app-1',
          company: 'Stripe',
          role: 'Engineer',
          type: 'interview',
          date: new Date(Date.now() + 86_400_000).toISOString(),
          interviewRoundType: null,
        },
      ],
    } as never);
    const push = jest.fn();

    const { findByTestId } = await renderScreen(push);

    const row = await findByTestId('upcoming-event-evt-1');
    await fireEvent.press(row);

    await waitFor(() => expect(push).toHaveBeenCalledWith('./dashboard/applications/app-1'));
  });

  it('navigates to the Calendar tab from the upcoming section', async () => {
    mockedUseApplications.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    mockedUseCalendarEvents.mockReturnValue({
      data: [
        {
          id: 'evt-1',
          applicationId: 'app-1',
          company: 'Stripe',
          role: 'Engineer',
          type: 'interview',
          date: new Date(Date.now() + 86_400_000).toISOString(),
          interviewRoundType: null,
        },
      ],
    } as never);
    const push = jest.fn();

    const { findByTestId } = await renderScreen(push);

    await fireEvent.press(await findByTestId('dashboard-view-calendar'));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/(tabs)/calendar'));
  });

  it('shows the analytics response rate and navigates to the Analytics screen', async () => {
    mockedUseApplications.mockReturnValue({
      data: [
        { ...applications[0], id: '1', status: 'applied' },
        { ...applications[0], id: '2', status: 'interviewing' },
      ],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    const push = jest.fn();

    const { findByText, findByTestId } = await renderScreen(push);

    await findByText('50% response rate');
    await fireEvent.press(await findByTestId('dashboard-view-analytics'));

    await waitFor(() => expect(push).toHaveBeenCalledWith('./analytics'));
  });

  it('shows the onboarding checklist when data is loaded and incomplete', async () => {
    mockedUseApplications.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    mockedUseOnboardingChecklist.mockReturnValue({
      data: {
        me: { onboardingChecklistDismissedAt: null },
        apiTokens: [],
        llmApiKeys: [],
        workExperiences: [],
      },
    } as never);

    const { findByTestId } = await renderScreen();

    await findByTestId('onboarding-checklist');
  });

  it('shows an empty state when there are no applications', async () => {
    mockedUseApplications.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);

    const { findByText } = await renderScreen();

    await findByText('No applications yet. Add your first one.');
  });

  it('lays all five stat cards out in a wrapping grid, not a sideways scroller (JEF-738)', async () => {
    mockedUseApplications.mockReturnValue({
      data: applications,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);

    const { getByTestId } = await renderScreen();

    for (const label of STAT_LABELS) {
      expect(getByTestId(`stat-card-${label}`)).toBeTruthy();
    }
    expect(StyleSheet.flatten(getByTestId('stat-grid').props.style)).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
    });
  });

  it.each([
    ['a small phone', 375, 1, '50%', '100%'],
    ['a large phone', 430, 1, '50%', '100%'],
    ['a very narrow phone', 320, 1, '50%', '100%'],
    ['a phone with large text', 390, 1.4, '50%', '100%'],
    ['a tablet', 768, 1, '20%', '20%'],
    ['a phone at an accessibility text size', 375, 2.2, '100%', '100%'],
  ])(
    'lays out the stat cards to fill the width on %s',
    async (_name, width, fontScale, expected, expectedLast) => {
      windowOf(width, fontScale);
      mockedUseApplications.mockReturnValue({
        data: [],
        isLoading: false,
        isError: false,
        error: null,
        refetch: jest.fn(),
      } as never);

      const { getByTestId } = await renderScreen();

      for (const [index, label] of STAT_LABELS.entries()) {
        const isLast = index === STAT_LABELS.length - 1;
        expect(StyleSheet.flatten(getByTestId(`stat-slot-${label}`).props.style)).toMatchObject({
          width: isLast ? expectedLast : expected,
        });
      }
    },
  );

  it('reserves two label lines at the current text size, so rows stay one height', async () => {
    windowOf(390, 1.5);
    mockedUseApplications.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);

    const { getByText } = await renderScreen();

    expect(StyleSheet.flatten(getByText('Total').props.style)).toMatchObject({ minHeight: 48 });
  });
});
