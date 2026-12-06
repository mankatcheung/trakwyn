import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import '../../../../i18n';

jest.mock('../../hooks/useApplicationQueries', () => ({ useActivityLogsPage: jest.fn() }));
jest.mock('expo-router', () => ({ useLocalSearchParams: jest.fn() }));

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));
import { useLocalSearchParams } from 'expo-router';
import { useActivityLogsPage } from '../../hooks/useApplicationQueries';
import { ActivityScreen } from '../ActivityScreen';
import { useTheme } from '../../../../theme/ThemeContext';
import { lightColors } from '../../../../theme/colors';
import type { ActivityLog } from '../../types';

const mockedUseActivityLogsPage = jest.mocked(useActivityLogsPage);
const mockedUseLocalSearchParams = jest.mocked(useLocalSearchParams);
const mockedUseTheme = jest.mocked(useTheme);

const log = (id: string, over: Partial<ActivityLog> = {}): ActivityLog => ({
  id,
  eventType: 'note_added',
  payload: '{}',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

const pagesOf = (...pages: ActivityLog[][]) => ({
  pages: pages.map((items) => ({
    activityLogsPage: { items, nextCursor: null, hasNextPage: false },
  })),
  pageParams: [],
});

/** The query result a screen reads; each test overrides what it cares about. */
function mockQuery(over: Record<string, unknown> = {}) {
  const fetchNextPage = jest.fn();
  mockedUseActivityLogsPage.mockReturnValue({
    data: pagesOf([]),
    isLoading: false,
    isError: false,
    error: null,
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage,
    ...over,
  } as never);
  return { fetchNextPage };
}

function renderScreen() {
  mockedUseLocalSearchParams.mockReturnValue({ id: 'app-1' } as never);
  return render(<ActivityScreen />);
}

describe('ActivityScreen', () => {
  beforeEach(() => {
    mockedUseTheme.mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
    jest.clearAllMocks();
  });

  it('renders the activity timeline', async () => {
    mockQuery({
      data: pagesOf([
        log('a1', {
          eventType: 'status_changed',
          payload: JSON.stringify({ from: 'applied', to: 'interviewing' }),
        }),
      ]),
    });

    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() => expect(getByTestId('activity-timeline')).toBeTruthy());
    expect(getByText(/applied → interviewing/)).toBeTruthy();
  });

  it('shows the empty state when there is no activity', async () => {
    mockQuery({ data: pagesOf([]) });

    const { getByText } = await renderScreen();

    expect(getByText('No activity yet.')).toBeTruthy();
  });

  it('shows a spinner while the first page loads', async () => {
    mockQuery({ data: undefined, isLoading: true });

    const { getByTestId } = await renderScreen();

    expect(getByTestId('activity-loading')).toBeTruthy();
  });

  it('shows the error, not the empty state, when the first page fails', async () => {
    mockQuery({
      data: undefined,
      isError: true,
      error: { response: { errors: [{ message: 'Server exploded' }] } },
    });

    const { getByText, queryByText } = await renderScreen();

    expect(getByText('Server exploded')).toBeTruthy();
    expect(queryByText('No activity yet.')).toBeNull();
  });

  it('lists the entries of every loaded page in order', async () => {
    mockQuery({
      data: pagesOf([log('a3'), log('a2')], [log('a1', { eventType: 'note_deleted' })]),
    });

    const { getAllByText, getByText } = await renderScreen();

    expect(getAllByText('Note added')).toHaveLength(2);
    expect(getByText('Note deleted')).toBeTruthy();
  });

  describe('paging (JEF-732)', () => {
    it('loads the next page when the end is reached and there is one', async () => {
      const { fetchNextPage } = mockQuery({ data: pagesOf([log('a1')]), hasNextPage: true });

      const { getByTestId } = await renderScreen();
      await fireEvent(getByTestId('activity-timeline'), 'endReached');

      expect(fetchNextPage).toHaveBeenCalledTimes(1);
    });

    it('does not load when the end is reached on the last page', async () => {
      const { fetchNextPage } = mockQuery({ data: pagesOf([log('a1')]), hasNextPage: false });

      const { getByTestId } = await renderScreen();
      await fireEvent(getByTestId('activity-timeline'), 'endReached');

      expect(fetchNextPage).not.toHaveBeenCalled();
    });

    it('does not ask again while a page is already loading', async () => {
      const { fetchNextPage } = mockQuery({
        data: pagesOf([log('a1')]),
        hasNextPage: true,
        isFetchingNextPage: true,
      });

      const { getByTestId } = await renderScreen();
      await fireEvent(getByTestId('activity-timeline'), 'endReached');

      expect(fetchNextPage).not.toHaveBeenCalled();
      expect(getByTestId('activity-load-more-spinner')).toBeTruthy();
    });

    it('keeps the loaded entries and offers Retry when a later page fails, without retrying by itself', async () => {
      const { fetchNextPage } = mockQuery({
        data: pagesOf([log('a1')]),
        hasNextPage: true,
        isError: true,
        error: { response: { errors: [{ message: 'Offline' }] } },
      });

      const { getByTestId, getByText } = await renderScreen();
      await fireEvent(getByTestId('activity-timeline'), 'endReached');

      expect(fetchNextPage).not.toHaveBeenCalled();
      expect(getByText('Note added')).toBeTruthy();
      expect(getByText('Offline')).toBeTruthy();

      await fireEvent.press(getByTestId('activity-load-more-retry'));
      expect(fetchNextPage).toHaveBeenCalledTimes(1);
    });
  });
});
