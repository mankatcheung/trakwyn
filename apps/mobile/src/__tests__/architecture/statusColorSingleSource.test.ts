import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * A status has one colour everywhere (JEF-743).
 *
 * Lists, the board and the filter take it from `statusColors.ts`. The charts
 * and the calendar once carried their own bright hues (purple for interviewing,
 * orange for offered, neon green for accepted), so one status showed in two
 * colours and the funnel was a rainbow. This is a source scan like
 * `noGlyphIcons.test.ts`:
 *
 * - no `.ts`/`.tsx` outside `theme/colors.ts` holds one of the retired hues;
 * - every dim behind a modal or sheet reads `colors.backdrop`, not an `rgba`;
 * - the charts and the calendar read status colours through `statusDotColor`.
 */

const PACKAGE_ROOT = resolve(__dirname, '../../..');
const SOURCE_ROOTS = ['src', 'app'];

/** The bright one-off hues the app used to have, in any case. */
const RETIRED_HUES = ['#a855f7', '#f97316', '#22c55e', '#f59e0b', '#eab308', '#d97706'];

/** Files that must pick their status colours from `statusColors.ts`. */
const STATUS_COLOUR_READERS = [
  'src/features/analytics/components/StageFunnelChart.tsx',
  'src/features/analytics/components/ApplicationChannelAnalyticsSection.tsx',
  'src/features/analytics/components/DocumentVersionOutcomesSection.tsx',
  'src/features/analytics/components/InterviewRoundAnalyticsSection.tsx',
  'src/features/calendar/screens/CalendarScreen.tsx',
];

function walk(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__' && entry.name !== 'node_modules') found.push(...walk(path));
    } else if (/\.tsx?$/.test(entry.name)) {
      found.push(path);
    }
  }
  return found;
}

const files = SOURCE_ROOTS.flatMap((root) => walk(join(PACKAGE_ROOT, root))).map((path) => ({
  rel: relative(PACKAGE_ROOT, path),
  source: readFileSync(path, 'utf8'),
}));

describe('one colour per status (JEF-743)', () => {
  it('keeps the retired bright hues out of the app', () => {
    const hits = files.flatMap(({ rel, source }) =>
      RETIRED_HUES.filter((hue) => source.toLowerCase().includes(hue)).map(
        (hue) => `${rel} holds ${hue}`,
      ),
    );
    expect(hits).toEqual([]);
  });

  it('dims every modal and sheet with colors.backdrop, never an rgba literal', () => {
    const hits = files
      .filter(({ rel }) => rel !== 'src/theme/colors.ts')
      .filter(({ source }) => /backgroundColor:\s*'rgba\(/.test(source))
      .map(({ rel }) => `${rel} dims with an rgba literal`);
    expect(hits).toEqual([]);
  });

  it.each(STATUS_COLOUR_READERS)('%s reads status colours from statusColors', (rel) => {
    const source = readFileSync(join(PACKAGE_ROOT, rel), 'utf8');
    expect(source).toMatch(/statusDotColor/);
    expect(source).not.toMatch(/fixedColors/);
  });
});
