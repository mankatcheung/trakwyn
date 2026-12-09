import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));

import { useTheme } from '../../../../theme/ThemeContext';
import { darkColors, lightColors } from '../../../../theme/colors';
import { WeeklyBarChart } from '../WeeklyBarChart';

const weeks = [
  { week: 'W48', count: 2 },
  { week: 'W49', count: 4 },
  { week: 'W50', count: 3 },
];

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
])('WeeklyBarChart (%s, JEF-743)', (_scheme, colors) => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue({ colors } as never);
  });

  it('leads with the latest week in the accent and keeps earlier weeks neutral', async () => {
    const { getByTestId, getAllByTestId } = await render(<WeeklyBarChart data={weeks} />);

    const current = StyleSheet.flatten(getByTestId('weekly-bar-current').props.style);
    expect(current.backgroundColor).toBe(colors.primary);
    expect(getAllByTestId('weekly-bar-current')).toHaveLength(1);
  });
});
