import { readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * No two route files share a URL (JEF-750).
 *
 * expo-router treats every `(group)` segment as optional when it matches a path, so
 * `(home)/applications/[id]` and `applications/[id]` are the same URL, and even an
 * href that names `(tabs)` cannot choose between them. It picked the Home tab's copy,
 * so the Applications tab's links opened in Home and Back landed on the dashboard.
 * Duplicated screens need a real folder that tells them apart, as `calendar/` and
 * `dashboard/` do.
 */

const APP = resolve(__dirname, '../../../app');

// Known clashes, each with why it does no harm yet. Keep this list short; an entry
// whose files no longer clash must go.
const KNOWN_CLASHES: readonly (readonly string[])[] = [
  // Two tab roots at `/`. Both are reached through the tab bar, and the one path to
  // either, `/(tabs)/(home)` after a long background, names the group that only the
  // Home tab's pattern can consume.
  ['(app)/(tabs)/(assistant)/index.tsx', '(app)/(tabs)/(home)/index.tsx'],
];

function routeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : routeFiles(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.startsWith('_') ? [path] : [];
  });
}

/** `(app)/(tabs)/(home)/dashboard/applications/[id]/index.tsx` → `/dashboard/applications/[]`. */
function routeUrl(file: string): string {
  const segments = file
    .replace(/\.tsx?$/, '')
    .split('/')
    .filter((segment) => !/^\(.+\)$/.test(segment))
    .map((segment) => (/^\[.+\]$/.test(segment) ? '[]' : segment));
  if (segments.at(-1) === 'index') segments.pop();
  return `/${segments.join('/')}`;
}

describe('route URLs', () => {
  it('are unique once groups are removed, apart from the known clashes', () => {
    const byUrl = new Map<string, string[]>();
    for (const file of routeFiles(APP).map((path) => relative(APP, path))) {
      const url = routeUrl(file);
      byUrl.set(url, [...(byUrl.get(url) ?? []), file]);
    }
    const clashes = [...byUrl.values()].filter((files) => files.length > 1);
    expect(clashes.map((files) => [...files].sort())).toEqual(KNOWN_CLASHES);
  });

  it.each([
    ['(app)/(tabs)/(home)/applications/[id]/index.tsx', '/applications/[]'],
    ['(app)/(tabs)/applications/[id]/index.tsx', '/applications/[]'],
    ['(app)/(tabs)/(home)/dashboard/applications/[id]/index.tsx', '/dashboard/applications/[]'],
    [
      '(app)/(tabs)/calendar/applications/[id]/offers/[offerId]/edit.tsx',
      '/calendar/applications/[]/offers/[]/edit',
    ],
    ['(app)/(tabs)/(home)/index.tsx', '/'],
  ])('reads %s as %s', (file, url) => {
    expect(routeUrl(file)).toBe(url);
  });
});
