import { useCallback } from 'react';
import { useSegments, type Href } from 'expo-router';

/**
 * Paths into the application screens, named by tab (JEF-750).
 *
 * The application detail subtree is duplicated under the Home, Applications and
 * Calendar tabs so each tab keeps its own stack (JEF-291). `(home)` is a route
 * group and adds nothing to the URL, so a bare `/applications/{id}` matches both
 * the Home tab's copy and the Applications tab's, and expo-router opens the Home
 * one: the tab bar jumps to Home and Back lands on the dashboard. Every path built
 * here names its tab, so it can only match one route file.
 * `src/__tests__/architecture/applicationRoutes.test.ts` fails on a bare path.
 */
export type ApplicationTab = 'home' | 'applications' | 'calendar';

const TAB_BASE: Readonly<Record<ApplicationTab, string>> = {
  home: '/(tabs)/(home)/applications',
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
