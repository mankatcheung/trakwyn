import React from 'react';
import { render } from '@testing-library/react-native';
import '../../../../i18n';

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
}));
import { ApplicationListItem } from '../ApplicationListItem';
import { defaultApplicationDisplayFields } from '../../lib/applicationDisplayFields';
import type { Application } from '../../types';
import { useTheme } from '../../../../theme/ThemeContext';
import { lightColors } from '../../../../theme/colors';

const mockedUseTheme = jest.mocked(useTheme);

const application: Application = {
  id: 'app-1',
  company: 'Acme',
  role: 'Backend Engineer',
  status: 'applied',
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
  likelyGhosted: false,
};

// A list row has no status column around it, unlike a board card (JEF-739).
describe('ApplicationListItem status badge', () => {
  beforeEach(() => {
    mockedUseTheme.mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
  });

  it('shows it when the status field is on', async () => {
    const { getByText } = await render(
      <ApplicationListItem application={application} onPress={jest.fn()} />,
    );

    expect(getByText('Applied')).toBeTruthy();
  });

  it('hides it when the status field is off', async () => {
    const { queryByText } = await render(
      <ApplicationListItem
        application={application}
        onPress={jest.fn()}
        displayFields={{ ...defaultApplicationDisplayFields(), status: false }}
      />,
    );

    expect(queryByText('Applied')).toBeNull();
  });
});
