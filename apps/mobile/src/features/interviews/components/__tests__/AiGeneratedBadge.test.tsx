import React from 'react';
import { render } from '@testing-library/react-native';
import { AiGeneratedBadge } from '../AiGeneratedBadge';
import { useTheme } from '../../../../theme/ThemeContext';
import { lightColors } from '../../../../theme/colors';

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe('AiGeneratedBadge', () => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
  });

  it('is quiet muted text: no sparkle and no accent-filled pill (JEF-742)', async () => {
    const { getByTestId, getByText, toJSON } = await render(
      <AiGeneratedBadge label="AI draft" testID="badge" />,
    );

    expect(getByText('AI draft')).toBeTruthy();
    // A sparkle would render as an svg view; the badge is only a view with a text.
    expect(JSON.stringify(toJSON())).not.toContain('RNSVG');
    const flat = Object.assign({}, ...[getByTestId('badge').props.style].flat());
    expect(flat.backgroundColor).toBeUndefined();
    expect(getByText('AI draft').props.style).toMatchObject({ color: lightColors.textSubtle });
  });
});
