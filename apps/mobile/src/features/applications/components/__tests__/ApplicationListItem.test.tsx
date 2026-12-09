import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import '../../../../i18n';

jest.mock('../../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
}));
import { ApplicationListItem, MAX_VISIBLE_TAGS } from '../ApplicationListItem';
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

// Tags used to run past the text column, under the date and status badge (JEF-751).
describe('ApplicationListItem tags', () => {
  const tagged = (tags: string[]): Application => ({ ...application, tags });

  beforeEach(() => {
    mockedUseTheme.mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
  });

  it('wraps the tag row instead of letting it overflow the column', async () => {
    const { getByTestId } = await render(
      <ApplicationListItem application={tagged(['backend', 'infra'])} onPress={jest.fn()} />,
    );

    const style = StyleSheet.flatten(getByTestId('application-item-tags-app-1').props.style);
    expect(style.flexWrap).toBe('wrap');
  });

  it('lets a long tag shrink and truncate to one line', async () => {
    const longTag = 'a-very-long-tag-name-that-cannot-fit-in-one-row';
    const { getByText } = await render(
      <ApplicationListItem application={tagged([longTag])} onPress={jest.fn()} />,
    );

    const tag = getByText(longTag);
    expect(tag.props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(tag.props.style)).toMatchObject({ flexShrink: 1, maxWidth: '100%' });
  });

  it(`shows the first ${MAX_VISIBLE_TAGS} tags and counts the rest`, async () => {
    const { getByText, queryByText, getByTestId } = await render(
      <ApplicationListItem
        application={tagged(['backend', 'infrastructure', 'observability', 'oncall', 'golang'])}
        onPress={jest.fn()}
      />,
    );

    expect(getByText('observability')).toBeTruthy();
    expect(queryByText('oncall')).toBeNull();
    expect(queryByText('golang')).toBeNull();
    const more = getByTestId('application-item-more-tags-app-1');
    expect(more).toHaveTextContent('+2');
    expect(more.props.accessibilityLabel).toBe('2 more tags');
  });

  it('uses the singular label for one hidden tag', async () => {
    const { getByTestId } = await render(
      <ApplicationListItem application={tagged(['a', 'b', 'c', 'd'])} onPress={jest.fn()} />,
    );

    expect(getByTestId('application-item-more-tags-app-1').props.accessibilityLabel).toBe(
      '1 more tag',
    );
  });

  it(`shows no count with ${MAX_VISIBLE_TAGS} tags or fewer`, async () => {
    const { queryByTestId } = await render(
      <ApplicationListItem application={tagged(['a', 'b', 'c'])} onPress={jest.fn()} />,
    );

    expect(queryByTestId('application-item-more-tags-app-1')).toBeNull();
  });

  it('renders no tag row when there are no tags', async () => {
    const { queryByTestId } = await render(
      <ApplicationListItem application={application} onPress={jest.fn()} />,
    );

    expect(queryByTestId('application-item-tags-app-1')).toBeNull();
  });

  it('keeps the text column inside the space left of the date and badge', async () => {
    const { getByTestId } = await render(
      <ApplicationListItem application={tagged(['backend'])} onPress={jest.fn()} />,
    );

    const column = getByTestId('application-item-tags-app-1').parent;
    expect(StyleSheet.flatten(column?.props.style)).toMatchObject({ flex: 1, minWidth: 0 });
  });

  it('still shows the date and status badge beside many tags', async () => {
    const appliedAt = '2026-09-10T00:00:00.000Z';
    const { getByText } = await render(
      <ApplicationListItem
        application={{
          ...tagged(['backend', 'infrastructure', 'observability', 'oncall']),
          appliedAt,
        }}
        onPress={jest.fn()}
      />,
    );

    expect(getByText('Applied')).toBeTruthy();
    expect(getByText(new Date(appliedAt).toLocaleDateString())).toBeTruthy();
  });
});
