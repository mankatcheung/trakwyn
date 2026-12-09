import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import '../../../../i18n';

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));

import { useTheme } from '../../../../theme/ThemeContext';
import { darkColors, lightColors } from '../../../../theme/colors';
import { statusDotColor } from '../../../applications/lib/statusColors';
import { StageFunnelChart, funnelBarColor } from '../StageFunnelChart';

const STATUSES = [
  'draft',
  'applied',
  'interviewing',
  'offered',
  'accepted',
  'rejected',
  'withdrawn',
] as const;

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
])('StageFunnelChart (%s, JEF-743)', (_scheme, colors) => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue({ colors } as never);
  });

  it('leads with the offer outcome in its status colour and keeps every other stage neutral', () => {
    expect(funnelBarColor('offered', colors)).toBe(statusDotColor('offered', colors));
    expect(funnelBarColor('accepted', colors)).toBe(statusDotColor('accepted', colors));
    for (const status of STATUSES.filter((s) => s !== 'offered' && s !== 'accepted')) {
      expect(funnelBarColor(status, colors)).toBe(colors.borderStrong);
    }
  });

  it('draws each bar in that colour, so the funnel is one hue and neutrals, not a rainbow', async () => {
    const data = STATUSES.map((status, index) => ({ status, count: index + 1 }));
    const { getByTestId } = await render(<StageFunnelChart data={data} />);

    const fill = (status: string) =>
      StyleSheet.flatten(getByTestId(`funnel-bar-${status}`).props.style).backgroundColor;
    expect(fill('offered')).toBe(colors.success);
    expect(fill('interviewing')).toBe(colors.borderStrong);
    expect(new Set(STATUSES.map(fill)).size).toBe(2);
  });
});
