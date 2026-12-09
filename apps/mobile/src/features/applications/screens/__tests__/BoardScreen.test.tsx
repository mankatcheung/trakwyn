import React from 'react';
import { fireEvent, render, waitFor, within } from '@testing-library/react-native';
import '../../../../i18n';

jest.mock('../../hooks/useApplicationQueries', () => ({ useApplications: jest.fn() }));
jest.mock('../../hooks/useApplicationMutations', () => ({
  useMoveApplicationOnBoard: jest.fn(),
}));
jest.mock('expo-router', () => ({ useRouter: jest.fn() }));

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
}));
import { useRouter } from 'expo-router';
import { useApplications } from '../../hooks/useApplicationQueries';
import { useMoveApplicationOnBoard } from '../../hooks/useApplicationMutations';
import { BoardScreen } from '../BoardScreen';
import type { Application } from '../../types';
import { statusDotColor } from '../../lib/statusColors';
import { defaultApplicationDisplayFields } from '../../lib/applicationDisplayFields';
import { useTheme } from '../../../../theme/ThemeContext';
import { lightColors } from '../../../../theme/colors';

const mockedUseApplications = jest.mocked(useApplications);
const mockedUseMoveApplicationOnBoard = jest.mocked(useMoveApplicationOnBoard);
const mockedUseRouter = jest.mocked(useRouter);
const mockedUseTheme = jest.mocked(useTheme);

const applications: Application[] = [
  {
    id: 'app-1',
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
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    boardPosition: 0,
    likelyGhosted: false,
  },
  {
    id: 'app-2',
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
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    boardPosition: 0,
    likelyGhosted: false,
  },
];

function renderScreen(push = jest.fn(), displayFields = defaultApplicationDisplayFields()) {
  mockedUseRouter.mockReturnValue({ push } as never);
  return render(<BoardScreen displayFields={displayFields} />);
}

describe('BoardScreen', () => {
  beforeEach(() => {
    mockedUseTheme.mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
    jest.clearAllMocks();
    mockedUseApplications.mockReturnValue({
      data: applications,
      isLoading: false,
      isError: false,
      error: null,
    } as never);
  });

  it('groups applications into their status columns', async () => {
    mockedUseMoveApplicationOnBoard.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    const { findByTestId, findByText } = await renderScreen();

    await findByTestId('board-column-applied');
    await findByText('Acme');
    await findByText('Globex');
  });

  it('hides a field on the cards when displayFields marks it off', async () => {
    mockedUseMoveApplicationOnBoard.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    const { queryByText } = await renderScreen(jest.fn(), {
      ...defaultApplicationDisplayFields(),
      role: false,
    });

    expect(queryByText('Backend Engineer')).toBeNull();
    expect(queryByText('Frontend Engineer')).toBeNull();
  });

  it('shows no status badge on a card, whose column already names the status (JEF-739)', async () => {
    mockedUseMoveApplicationOnBoard.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    const { getByTestId } = await renderScreen(jest.fn(), {
      ...defaultApplicationDisplayFields(),
      status: true,
    });

    expect(within(getByTestId('board-card-app-1')).queryByText('Applied')).toBeNull();
    expect(within(getByTestId('board-card-app-2')).queryByText('Interviewing')).toBeNull();
  });

  it('puts Move on the same row as the date (JEF-739)', async () => {
    mockedUseMoveApplicationOnBoard.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    const { getByTestId } = await renderScreen();

    const footer = within(getByTestId('board-card-footer-app-1'));
    expect(
      footer.getByText(new Date(applications[0]!.createdAt).toLocaleDateString()),
    ).toBeTruthy();
    expect(footer.getByTestId('move-card-app-1')).toBeTruthy();
  });

  it('keeps Move, with no empty details beside it, when the card has none to show', async () => {
    mockedUseMoveApplicationOnBoard.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    const { getByTestId, queryByTestId } = await renderScreen(jest.fn(), {
      ...defaultApplicationDisplayFields(),
      date: false,
      starred: false,
      ghosted: false,
      status: true,
    });

    expect(queryByTestId('board-card-details-app-1')).toBeNull();
    expect(
      within(getByTestId('board-card-footer-app-1')).getByTestId('move-card-app-1'),
    ).toBeTruthy();
  });

  it('navigates to the application on tap', async () => {
    mockedUseMoveApplicationOnBoard.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);
    const push = jest.fn();

    const { getByTestId } = await renderScreen(push);

    await fireEvent.press(getByTestId('board-card-app-1'));

    expect(push).toHaveBeenCalledWith('/(tabs)/applications/app-1');
  });

  it('navigates to the new application form when the new button is pressed', async () => {
    mockedUseMoveApplicationOnBoard.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);
    const push = jest.fn();

    const { getByTestId } = await renderScreen(push);

    await fireEvent.press(getByTestId('board-new-application-button'));

    expect(push).toHaveBeenCalledWith('/(tabs)/applications/new');
  });

  it('shows each column header with a dot and tinted title matching that status', async () => {
    mockedUseMoveApplicationOnBoard.mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    const { getByTestId } = await renderScreen();

    await getByTestId('board-column-applied');

    const appliedDot = getByTestId('column-dot-applied');
    expect(Object.assign({}, ...[appliedDot.props.style].flat())).toEqual(
      expect.objectContaining({ backgroundColor: statusDotColor('applied', lightColors) }),
    );

    const appliedTitle = getByTestId('column-title-applied');
    expect(Object.assign({}, ...[appliedTitle.props.style].flat())).toEqual(
      expect.objectContaining({ color: statusDotColor('applied', lightColors) }),
    );
  });

  it('moves a card to a different column via the move modal', async () => {
    const mutateAsync = jest.fn().mockResolvedValue({});
    mockedUseMoveApplicationOnBoard.mockReturnValue({ mutateAsync, isPending: false } as never);

    const { getByTestId } = await renderScreen();

    await fireEvent.press(getByTestId('move-card-app-1'));
    await fireEvent.press(getByTestId('move-to-interviewing'));

    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        applicationId: 'app-1',
        toStatus: 'interviewing',
        orderedIds: ['app-2', 'app-1'],
      }),
    );
  });
});
