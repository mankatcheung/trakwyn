import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));

import { useTheme } from '../../../../theme/ThemeContext';
import { lightColors } from '../../../../theme/colors';
import { NotificationListItem } from '../NotificationListItem';
import type { NotificationItem } from '../../types';

const item = (type: NotificationItem['type']): NotificationItem => ({
  id: 'n1',
  type,
  title: 'Heads up',
  body: 'Something happened',
  url: null,
  read: false,
  createdAt: '2026-01-01T00:00:00.000Z',
});

describe('NotificationListItem (JEF-742)', () => {
  beforeEach(() => {
    jest.mocked(useTheme).mockReturnValue({ colors: lightColors } as never);
  });

  it.each(['interview_reminder', 'follow_up_reminder', 'security_alert'] as const)(
    'marks a %s with one line icon in a fixed box, not an emoji',
    async (type) => {
      const { toJSON, getByText } = await render(
        <NotificationListItem notification={item(type)} onPress={jest.fn()} />,
      );

      const tree = JSON.stringify(toJSON());
      expect(tree.match(/RNSVGSvgView/g)).toHaveLength(1);
      expect(tree).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(getByText('Heads up')).toBeTruthy();
    },
  );

  it('draws a different icon for each notification type', async () => {
    const paths = new Set<string>();
    for (const type of ['interview_reminder', 'follow_up_reminder', 'security_alert'] as const) {
      const { toJSON, unmount } = await render(
        <NotificationListItem notification={item(type)} onPress={jest.fn()} />,
      );
      paths.add(JSON.stringify(toJSON()).match(/"d":"[^"]*"/)?.[0] ?? type);
      unmount();
    }
    expect(paths.size).toBe(3);
  });
});
