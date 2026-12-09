import { useCallback } from 'react';
import { useSegments, type Href } from 'expo-router';

/**
 * Paths into the application screens, named by tab (JEF-750).
 *
 * The application detail subtree is duplicated under the Home, Applications and
 * Calendar tabs so each tab keeps its own stack (JEF-291). Each copy has its own
 * URL: `/dashboard/applications/…`, `/applications/…` and
 * `/calendar/applications/…`. The Home copy needs the real `dashboard` folder:
 * expo-router treats every group in a pattern as optional, so while it sat at
 * `(home)/applications/…` it matched `/applications/{id}` too — even written as
 * `/(tabs)/applications/{id}` — and won the tie as the first tab. The Applications
 * tab's links then opened in Home, and Back landed on the dashboard.
 *
 * A screen inside the subtree that links deeper (Offers → New offer) must stay in
 * the tab it was opened from, so it builds its path here rather than naming one tab.
 * `src/__tests__/architecture/applicationRoutes.test.ts` fails on a bare path.
 */
export type ApplicationTab = 'home' | 'applications' | 'calendar';

const TAB_BASE: Readonly<Record<ApplicationTab, string>> = {
  home: '/(tabs)/(home)/dashboard/applications',
  applications: '/(tabs)/applications',
  calendar: '/(tabs)/calendar/applications',
};

/** `applicationRoute('calendar', id, 'offers', 'new')` → `/(tabs)/calendar/applications/{id}/offers/new`. */
export function applicationRoute(tab: ApplicationTab, ...segments: readonly string[]): Href {
  const path = segments.map((segment) => `/${encodeURIComponent(segment)}`).join('');
  return `${TAB_BASE[tab]}${path}` as Href;
}

/**
 * The tab a screen is in, from `useSegments()`. Home and Calendar both nest an
 * `applications` folder, so they are checked first; anything else, such as a
 * screen above the tabs, gets the Applications tab, as a notification link does.
 */
export function applicationTabFromSegments(segments: readonly string[]): ApplicationTab {
  if (segments.includes('(home)')) return 'home';
  if (segments.includes('calendar')) return 'calendar';
  return 'applications';
}

/** For a screen inside the detail subtree: builds paths in whichever tab it was opened from. */
export function useApplicationRoute(): (...segments: readonly string[]) => Href {
  const tab = applicationTabFromSegments(useSegments());
  return useCallback((...segments: readonly string[]) => applicationRoute(tab, ...segments), [tab]);
}
