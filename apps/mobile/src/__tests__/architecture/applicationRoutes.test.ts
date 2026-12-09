import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * No navigation call names a bare `/applications/…` path (JEF-750).
 *
 * The application screens are duplicated under the Home, Applications and Calendar
 * tabs (JEF-291), and `(home)` is a route group that adds nothing to the URL, so
 * `/applications/{id}` matches both the Home tab's copy and the Applications tab's.
 * expo-router settles the tie on the Home tab: the screen opens there and Back lands
 * on the dashboard. Build the path with `applicationRoute` or `useApplicationRoute`
 * (components/navigation/applicationRoute.ts), which name the tab.
 */

const SRC = resolve(__dirname, '../..');
const APP = resolve(SRC, '../app');

// router.push('/applications/…'), replace(`/applications/…`), href="/applications/…" and the like.
const BARE_APPLICATIONS_PATH =
  /\b(?:push|replace|navigate|href)\s*[(=:]\s*\{?\s*['"`]\/applications\b/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe('links into the application screens', () => {
  it('never navigate to a bare /applications path', () => {
    const offenders = [...sourceFiles(SRC), ...sourceFiles(APP)].flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, i) => ({ line, at: `${relative(SRC, file)}:${i + 1}` }))
        .filter(({ line }) => BARE_APPLICATIONS_PATH.test(line))
        .map(({ at }) => at),
    );
    expect(offenders).toEqual([]);
  });

  it.each([
    "router.push('/applications/new')",
    'router.push(`/applications/${id}`)',
    'router.replace(`/applications/${id}/offers/new`)',
    '<Link href="/applications/trash">',
    "{ href: '/applications/1' }",
  ])('the pattern catches %s', (line) => {
    expect(BARE_APPLICATIONS_PATH.test(line)).toBe(true);
  });

  it.each([
    "router.push('./applications/new')",
    "router.push('/(tabs)/applications/new')",
    "import { X } from '../../applications/components/X';",
  ])('the pattern ignores %s', (line) => {
    expect(BARE_APPLICATIONS_PATH.test(line)).toBe(false);
  });
});
