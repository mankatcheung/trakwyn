import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import '../../../../i18n';

// The list screen reads `useApplicationsPage`; the board it can switch to still reads `useApplications`.
jest.mock('../../hooks/useApplicationQueries', () => ({
  useApplications: jest.fn(),
  useApplicationsPage: jest.fn(),
  useRefreshApplicationsPage: jest.fn(),
}));
jest.mock('../../hooks/useApplicationMutations', () => ({
  useMoveApplicationOnBoard: jest.fn(),
}));
jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
  Stack: { Screen: () => null },
}));

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
}));
import { useRouter } from 'expo-router';
import {
  useApplications,
  useApplicationsPage,
  useRefreshApplicationsPage,
} from '../../hooks/useApplicationQueries';
import { useMoveApplicationOnBoard } from '../../hooks/useApplicationMutations';
import { ApplicationsListScreen } from '../ApplicationsListScreen';
import type { Application } from '../../types';
import { useTheme } from '../../../../theme/ThemeContext';
import { lightColors } from '../../../../theme/colors';

const mockedUseApplications = jest.mocked(useApplications);
const mockedUseApplicationsPage = jest.mocked(useApplicationsPage);
const mockedUseRefreshApplicationsPage = jest.mocked(useRefreshApplicationsPage);
const refreshFromStart = jest.fn();
const mockedUseMoveApplicationOnBoard = jest.mocked(useMoveApplicationOnBoard);
const mockedUseRouter = jest.mocked(useRouter);
const mockedUseTheme = jest.mocked(useTheme);

const applications: Application[] = [
  {
    id: '1',
    company: 'Acme',
    role: 'Backend Engineer',
    status: 'applied',
    jobUrl: null,
    location: 'Remote',
    salaryRange: null,
    description: null,
    appliedAt: null,
    starred: true,
    source: null,
    followUpAt: null,
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    boardPosition: 0,
    likelyGhosted: false,
  },
  {
    id: '2',
    company: 'Globex',
    role: 'Frontend Engineer',
    status: 'interviewing',
    jobUrl: null,
    location: null,
    salaryRange: null,
    description: null,
    appliedAt: null,
    starred: false,
    source: null,
    followUpAt: null,
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    boardPosition: 0,
    likelyGhosted: true,
  },
];

function pagedResult(pages: Application[][], overrides: Record<string, unknown> = {}) {
  return {
    data: {
      pages: pages.map((items, index) => ({
        applicationsPage: {
          items,
          hasNextPage: index < pages.length - 1,
          nextCursor: null,
        },
      })),
    },
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
    isRefetching: false,
    fetchNextPage: jest.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    ...overrides,
  } as never;
}

function showPage(items: Application[] = applications, overrides: Record<string, unknown> = {}) {
  mockedUseApplicationsPage.mockReturnValue(pagedResult([items], overrides));
}

/** Both hooks, for the tests that switch to the board (which has its own query). */
function showBoardAndList() {
  showPage();
  mockedUseApplications.mockReturnValue({
    data: applications,
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
    isRefetching: false,
  } as never);
}

function renderScreen(push = jest.fn()) {
  mockedUseRouter.mockReturnValue({ push } as never);
  return render(<ApplicationsListScreen />);
}

describe('ApplicationsListScreen', () => {
  beforeEach(() => {
    mockedUseTheme.mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
    jest.clearAllMocks();
    mockedUseRefreshApplicationsPage.mockReturnValue(refreshFromStart);
    mockedUseMoveApplicationOnBoard.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);
  });

  it('renders the list of applications', async () => {
    showPage();

    const { getByText } = await renderScreen();

    await waitFor(() => expect(getByText('Backend Engineer')).toBeTruthy());
    expect(getByText('Frontend Engineer')).toBeTruthy();
  });

  it('renders every loaded page, in order', async () => {
    mockedUseApplicationsPage.mockReturnValue(pagedResult([[applications[0]], [applications[1]]]));

    const { getByText } = await renderScreen();

    await waitFor(() => expect(getByText('Backend Engineer')).toBeTruthy());
    expect(getByText('Frontend Engineer')).toBeTruthy();
  });

  it('navigates to the detail screen when an item is pressed', async () => {
    const push = jest.fn();
    showPage();

    const { getByTestId } = await renderScreen(push);

    await fireEvent.press(getByTestId('application-item-1'));

    expect(push).toHaveBeenCalledWith('/(tabs)/applications/1');
  });

  it('asks the server for the search text, after the typing pauses, and does not filter itself', async () => {
    showPage();

    const { getByTestId, queryByText } = await renderScreen();

    expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({});

    await fireEvent.changeText(getByTestId('applications-search-input'), 'globex');

    // Not yet: the box is debounced so a request is not sent per keystroke.
    expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({});
    await waitFor(() =>
      expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({ search: 'globex' }),
    );
    // The server decides what matches, so a row the mock still returns stays on screen.
    expect(queryByText('Backend Engineer')).toBeTruthy();
    expect(queryByText('Frontend Engineer')).toBeTruthy();
  });

  it('trims the search text and sends none when it is only spaces', async () => {
    showPage();

    const { getByTestId } = await renderScreen();

    await fireEvent.changeText(getByTestId('applications-search-input'), '  globex ');
    await waitFor(() =>
      expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({ search: 'globex' }),
    );

    await fireEvent.changeText(getByTestId('applications-search-input'), '   ');
    await waitFor(() => expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({}));
  });

  it('navigates to the create form when the add button is pressed', async () => {
    const push = jest.fn();
    showPage();

    const { getByTestId } = await renderScreen(push);

    await fireEvent.press(getByTestId('add-application-button'));

    expect(push).toHaveBeenCalledWith('/(tabs)/applications/new');
  });

  it('shows an empty state when there are no applications', async () => {
    showPage([]);

    const { findByText } = await renderScreen();

    await findByText('No applications yet.');
  });

  it('shows a spinner while the first page loads', async () => {
    mockedUseApplicationsPage.mockReturnValue(
      pagedResult([], { data: undefined, isLoading: true }),
    );

    const { queryByText } = await renderScreen();

    expect(queryByText('No applications yet.')).toBeNull();
  });

  it('shows the error when the first page fails', async () => {
    mockedUseApplicationsPage.mockReturnValue(
      pagedResult([], {
        data: undefined,
        isError: true,
        error: { response: { errors: [{ message: 'Boom' }] } },
      }),
    );

    const { findByText } = await renderScreen();

    await findByText('Boom');
  });

  it('toggles to the board view without navigating', async () => {
    const push = jest.fn();
    showBoardAndList();

    const { getByTestId, findByTestId, queryByTestId } = await renderScreen(push);

    await fireEvent.press(getByTestId('applications-view-board'));

    await findByTestId('board-column-applied');
    expect(queryByTestId('applications-search-input')).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('navigates to the trash screen when the trash button is pressed', async () => {
    const push = jest.fn();
    showPage();

    const { getByTestId } = await renderScreen(push);

    await fireEvent.press(getByTestId('applications-trash-button'));

    expect(push).toHaveBeenCalledWith('/(tabs)/applications/trash');
  });

  it('asks the server for starred applications only, and stops when toggled off', async () => {
    showPage();

    const { getByTestId } = await renderScreen();

    await fireEvent.press(getByTestId('applications-filter-starred'));
    expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({ starred: true });

    await fireEvent.press(getByTestId('applications-filter-starred'));
    expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({});
  });

  it('asks the server for likely-ghosted applications only, and stops when toggled off', async () => {
    showPage();

    const { getByTestId } = await renderScreen();

    await fireEvent.press(getByTestId('applications-filter-ghosted'));
    expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({ likelyGhosted: true });

    await fireEvent.press(getByTestId('applications-filter-ghosted'));
    expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({});
  });

  it('combines the filters in one request', async () => {
    showPage();

    const { getByTestId, getByText } = await renderScreen();

    await fireEvent.press(getByTestId('applications-filter-starred'));
    await fireEvent.press(getByTestId('applications-filter-ghosted'));
    await fireEvent.press(getByTestId('applications-status-filter-button'));
    await fireEvent.press(getByTestId('status-filter-option-interviewing'));
    await waitFor(() => expect(getByText('Status: Interviewing')).toBeTruthy());

    expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({
      status: 'interviewing',
      starred: true,
      likelyGhosted: true,
    });
  });

  it('opens the display fields picker and hides a field when toggled off', async () => {
    showPage();

    const { getByTestId, queryByText } = await renderScreen();

    await fireEvent.press(getByTestId('applications-display-fields-button'));
    await fireEvent.press(getByTestId('display-field-role'));

    await waitFor(() => expect(queryByText('Backend Engineer')).toBeNull());
    expect(queryByText('Frontend Engineer')).toBeNull();
  });

  it('hides a field on board cards when toggled off via the header field picker', async () => {
    showBoardAndList();

    const { getByTestId, findByTestId, queryByText } = await renderScreen();

    await fireEvent.press(getByTestId('applications-view-board'));
    await findByTestId('board-column-applied');

    await fireEvent.press(getByTestId('applications-display-fields-button'));
    await fireEvent.press(getByTestId('display-field-role'));

    await waitFor(() => expect(queryByText('Backend Engineer')).toBeNull());
    expect(queryByText('Frontend Engineer')).toBeNull();
  });

  it('opens the status filter modal and asks the server for the selected status', async () => {
    showPage();

    const { getByTestId, getByText, queryByText } = await renderScreen();

    expect(getByText('Status: All')).toBeTruthy();

    await fireEvent.press(getByTestId('applications-status-filter-button'));
    await fireEvent.press(getByTestId('status-filter-option-interviewing'));

    expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({ status: 'interviewing' });
    await waitFor(() => expect(getByText('Status: Interviewing')).toBeTruthy());

    await fireEvent.press(getByTestId('applications-status-filter-button'));
    await fireEvent.press(getByTestId('status-filter-option-all'));

    expect(mockedUseApplicationsPage).toHaveBeenLastCalledWith({});
    await waitFor(() => expect(getByText('Status: All')).toBeTruthy());
    expect(queryByText('Backend Engineer')).toBeTruthy();
  });

  describe('loading more', () => {
    it('fetches the next page when the end of the list is reached', async () => {
      const fetchNextPage = jest.fn();
      showPage(applications, { hasNextPage: true, fetchNextPage });

      const { getByTestId } = await renderScreen();

      await fireEvent(getByTestId('applications-list'), 'endReached');

      expect(fetchNextPage).toHaveBeenCalledTimes(1);
    });

    it('does nothing at the end of the list when there is no next page', async () => {
      const fetchNextPage = jest.fn();
      showPage(applications, { hasNextPage: false, fetchNextPage });

      const { getByTestId } = await renderScreen();

      await fireEvent(getByTestId('applications-list'), 'endReached');

      expect(fetchNextPage).not.toHaveBeenCalled();
    });

    it('does not ask again while a page is already loading, and shows a footer spinner', async () => {
      const fetchNextPage = jest.fn();
      showPage(applications, { hasNextPage: true, isFetchingNextPage: true, fetchNextPage });

      const { getByTestId } = await renderScreen();

      await fireEvent(getByTestId('applications-list'), 'endReached');

      expect(fetchNextPage).not.toHaveBeenCalled();
      expect(getByTestId('applications-load-more-spinner')).toBeTruthy();
    });

    it('has no footer spinner when nothing is loading', async () => {
      showPage(applications, { hasNextPage: true });

      const { queryByTestId } = await renderScreen();

      expect(queryByTestId('applications-load-more-spinner')).toBeNull();
    });
  });

  describe('when loading more fails', () => {
    const failure = { response: { errors: [{ message: 'Connection lost' }] } };

    it('keeps the loaded rows on screen instead of replacing them with the error', async () => {
      showPage(applications, { isError: true, error: failure, hasNextPage: true });

      const { getByText } = await renderScreen();

      expect(getByText('Backend Engineer')).toBeTruthy();
      expect(getByText('Frontend Engineer')).toBeTruthy();
      expect(getByText('Connection lost')).toBeTruthy();
    });

    it('offers a retry that asks for the next page again', async () => {
      const fetchNextPage = jest.fn();
      showPage(applications, { isError: true, error: failure, hasNextPage: true, fetchNextPage });

      const { getByTestId } = await renderScreen();

      await fireEvent.press(getByTestId('applications-load-more-retry'));

      expect(fetchNextPage).toHaveBeenCalledTimes(1);
    });

    it('does not keep asking by itself while the error is showing', async () => {
      const fetchNextPage = jest.fn();
      showPage(applications, { isError: true, error: failure, hasNextPage: true, fetchNextPage });

      const { getByTestId } = await renderScreen();

      await fireEvent(getByTestId('applications-list'), 'endReached');

      expect(fetchNextPage).not.toHaveBeenCalled();
    });

    it('shows no retry when nothing failed', async () => {
      showPage(applications, { hasNextPage: true });

      const { queryByTestId } = await renderScreen();

      expect(queryByTestId('applications-load-more-retry')).toBeNull();
    });
  });

  it('does not show the pull-to-refresh indicator while a changed filter loads', async () => {
    showPage(applications, { isRefetching: true, isPlaceholderData: true });

    const { getByTestId } = await renderScreen();

    expect(getByTestId('applications-list').props.refreshControl.props.refreshing).toBe(false);
  });

  it('starts again from the first page on pull-to-refresh, with the current filters', async () => {
    showPage();

    const { getByTestId } = await renderScreen();
    await fireEvent.press(getByTestId('applications-filter-starred'));

    const refreshControl = getByTestId('applications-list').props.refreshControl;
    await refreshControl.props.onRefresh();

    expect(mockedUseRefreshApplicationsPage).toHaveBeenLastCalledWith({ starred: true });
    expect(refreshFromStart).toHaveBeenCalledTimes(1);
  });

  it('shows the refresh indicator while the list is refetching', async () => {
    showPage(applications, { isRefetching: true });

    const { getByTestId } = await renderScreen();

    expect(getByTestId('applications-list').props.refreshControl.props.refreshing).toBe(true);
  });
});
