import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fontSizes, lineHeights, tabularNums } from '../../theme/typography';

/**
 * One type scale, tabular figures and no emphasis italic (JEF-745).
 *
 * A source scan like `spacingScale.test.ts`:
 * - no numeric `fontSize` or `lineHeight` outside `theme/typography.ts`;
 * - `fontStyle: 'italic'` only where it is real formatting (Markdown `em`, the
 *   editor's italic button);
 * - every figure style listed below carries `fontVariant: tabularNums`.
 */

const PACKAGE_ROOT = resolve(__dirname, '../../..');
const SOURCE_ROOTS = ['src', 'app'];

/** Italic that is formatting, not emphasis. */
const ITALIC_ALLOWED = [
  'src/components/Markdown.tsx',
  'src/features/documents/components/DraftFormattingToolbar.tsx',
];

/** file => style keys that render a figure (count, amount, percentage, date or time). */
const FIGURE_STYLES: Readonly<Record<string, readonly string[]>> = {
  'src/features/dashboard/components/StatCard.tsx': ['value'],
  'src/features/dashboard/screens/DashboardScreen.tsx': ['goalProgress', 'goalStreak'],
  'src/features/analytics/screens/AnalyticsScreen.tsx': ['statValue'],
  'src/features/analytics/components/WeeklyBarChart.tsx': ['barCount', 'barLabel'],
  'src/features/analytics/components/ApplicationChannelAnalyticsSection.tsx': ['groupCount'],
  'src/features/analytics/components/RatioBar.tsx': ['meta', 'percent'],
  'src/features/analytics/components/OfferAnalyticsSection.tsx': [
    'currencyValue',
    'trendDate',
    'trendSalary',
  ],
  'src/features/analytics/components/InterviewRoundAnalyticsSection.tsx': ['summaryValue'],
  'src/features/analytics/components/StageFunnelChart.tsx': ['count'],
  'src/features/offers/screens/OffersScreen.tsx': ['offerSalary'],
  'src/features/offers/screens/AllOffersScreen.tsx': [
    'optionSalary',
    'optionMeta',
    'resultTotal',
    'resultRowValue',
  ],
  'src/features/calendar/screens/CalendarScreen.tsx': ['dayNumber', 'eventTimeValue'],
  'src/features/applications/screens/BoardScreen.tsx': ['countText', 'cardDate'],
  'src/features/applications/components/ApplicationListItem.tsx': ['date'],
  'src/features/applications/screens/ActivityScreen.tsx': ['timelineDate'],
  'src/features/applications/components/SectionIndexList.tsx': ['badgeText'],
  'src/features/applications/components/CollapsibleCard.tsx': ['badgeText'],
  'src/components/navigation/NotificationBell.tsx': ['badgeText'],
  'src/features/notifications/components/NotificationListItem.tsx': ['time'],
  'src/features/notes/screens/NotesScreen.tsx': ['timestamp'],
  'src/features/documents/components/DraftStatusBar.tsx': ['count'],
  'src/features/quota/components/QuotaHint.tsx': ['text'],
  'src/features/chat/screens/ConversationsScreen.tsx': ['meta'],
  'src/features/settings/components/AiCreditsCard.tsx': ['left'],
  'src/features/settings/screens/IntegrationsScreen.tsx': ['rowMeta'],
  'src/features/applications/components/ApplicationInfoChips.tsx': ['chipText'],
  'src/features/applications/screens/ApplicationDetailScreen.tsx': ['infoValue'],
  'src/features/dashboard/components/CvProfileSummaryCard.tsx': ['completenessLabel'],
};

function walk(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!['__tests__', '__integration__', 'node_modules'].includes(entry.name)) {
        found.push(...walk(path));
      }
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

/** Every `key: { ... }` style block with this name in the file (a name can repeat). */
function styleBlocks(source: string, key: string): string[] {
  const blocks: string[] = [];
  for (const match of source.matchAll(new RegExp(`^\\s+${key}: \\{`, 'gm'))) {
    const open = source.indexOf('{', match.index);
    let depth = 0;
    for (let i = open; i < source.length; i += 1) {
      if (source[i] === '{') depth += 1;
      if (source[i] === '}') depth -= 1;
      if (depth === 0) {
        blocks.push(source.slice(open, i + 1));
        break;
      }
    }
  }
  return blocks;
}

describe('type scale (JEF-745)', () => {
  it('has five sizes, each with a line height, in ascending order', () => {
    const sizes = Object.values(fontSizes);
    expect(sizes).toHaveLength(5);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(Object.keys(lineHeights)).toEqual(Object.keys(fontSizes));
    for (const role of Object.keys(fontSizes) as (keyof typeof fontSizes)[]) {
      expect(lineHeights[role]).toBeGreaterThan(fontSizes[role]);
      expect(lineHeights[role] % 4).toBe(0);
    }
    expect(tabularNums).toEqual(['tabular-nums']);
  });

  it('writes every fontSize and lineHeight from the scale, never a number', () => {
    const hits = files
      .filter(({ rel }) => rel !== 'src/theme/typography.ts')
      .flatMap(({ rel, source }) =>
        [...source.matchAll(/\b(fontSize|lineHeight): (\d+(?:\.\d+)?)\b/g)].map(
          (m) => `${rel}:${m[1]}:${m[2]}`,
        ),
      );
    expect(hits).toEqual([]);
  });

  it('takes fontSize and lineHeight from the scale, not from a local constant', () => {
    const hits = files
      .filter(({ rel }) => rel !== 'src/theme/typography.ts')
      .flatMap(({ rel, source }) =>
        [...source.matchAll(/\b(fontSize|lineHeight): ([A-Z][A-Z_0-9]+)\b/g)].map(
          (m) => `${rel}:${m[1]}:${m[2]}`,
        ),
      );
    expect(hits).toEqual([]);
  });

  it('keeps italic for real formatting only', () => {
    const hits = files
      .filter(({ rel }) => !ITALIC_ALLOWED.includes(rel))
      .filter(({ source }) => /fontStyle: ['"]italic['"]/.test(source))
      .map(({ rel }) => `${rel} uses italic for emphasis`);
    expect(hits).toEqual([]);
  });

  it('keeps the italic allow-list honest: every entry still uses italic', () => {
    for (const rel of ITALIC_ALLOWED) {
      const file = files.find((f) => f.rel === rel);
      expect(file && /fontStyle: ['"]italic['"]/.test(file.source)).toBe(true);
    }
  });

  it.each(Object.entries(FIGURE_STYLES))('%s sets tabular figures', (rel, keys) => {
    const file = files.find((f) => f.rel === rel);
    expect(file).toBeDefined();
    for (const key of keys) {
      const blocks = styleBlocks(file!.source, key);
      expect(blocks.length).toBeGreaterThan(0);
      for (const block of blocks) expect(`${key}: ${block}`).toMatch(/fontVariant: tabularNums/);
    }
  });
});
