import { applicationRoute, applicationTabFromSegments } from '../applicationRoute';

// useApplicationRoute is covered through a rendered screen in OffersScreen.test.tsx.
describe('applicationRoute', () => {
  it.each([
    ['home', ['app-1'], '/(tabs)/(home)/dashboard/applications/app-1'],
    ['applications', ['app-1'], '/(tabs)/applications/app-1'],
    ['calendar', ['app-1'], '/(tabs)/calendar/applications/app-1'],
    ['applications', ['new'], '/(tabs)/applications/new'],
    [
      'calendar',
      ['app-1', 'offers', 'offer-1', 'edit'],
      '/(tabs)/calendar/applications/app-1/offers/offer-1/edit',
    ],
  ] as const)('names the %s tab for %j', (tab, segments, expected) => {
    expect(applicationRoute(tab, ...segments)).toBe(expected);
  });

  it('encodes each segment, so an id cannot add a path segment', () => {
    expect(applicationRoute('applications', 'a/b c')).toBe('/(tabs)/applications/a%2Fb%20c');
  });
});

describe('applicationTabFromSegments', () => {
  it.each([
    [['(app)', '(tabs)', '(home)', 'applications', '[id]', 'offers'], 'home'],
    [['(app)', '(tabs)', 'calendar', 'applications', '[id]', 'offers'], 'calendar'],
    [['(app)', '(tabs)', 'applications', '[id]', 'offers'], 'applications'],
  ] as const)('reads %j as the %s tab', (segments, tab) => {
    expect(applicationTabFromSegments(segments)).toBe(tab);
  });

  it('falls back to the Applications tab outside the three tabs', () => {
    expect(applicationTabFromSegments(['(app)', 'offers'])).toBe('applications');
  });
});
