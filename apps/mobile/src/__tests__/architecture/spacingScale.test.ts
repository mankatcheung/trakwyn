import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { GRID, radius, space } from '../../theme/spacing';

/**
 * Spacing sits on a 4px grid and corners come from one scale (JEF-744).
 *
 * A source scan like `noGlyphIcons.test.ts`: it fails on a numeric `padding`,
 * `margin` or `gap` that is off the grid, and on any numeric `borderRadius`
 * (use `radius.chip|control|card|panel|pill` from `theme/spacing`).
 *
 * `2` is the allowed nudge inside a small control. An odd value that exactly
 * centres something may stay: add it to `OFF_GRID_ALLOWED` with the reason.
 */

const PACKAGE_ROOT = resolve(__dirname, '../../..');
const SOURCE_ROOTS = ['src', 'app'];

const SPACING =
  /\b((?:padding|margin)(?:Horizontal|Vertical|Block|Inline|Top|Bottom|Left|Right|Start|End)?|gap|rowGap|columnGap): (-?\d+(?:\.\d+)?)\b/g;
const RADIUS = /\b(border(?:Top|Bottom)?(?:Left|Right|Start|End)?Radius): (-?\d+(?:\.\d+)?)\b/g;

/** `file:property:value` => why this off-grid value is right. */
const OFF_GRID_ALLOWED: Readonly<Record<string, string>> = {};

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

function matches(source: string, pattern: RegExp): { property: string; value: number }[] {
  return [...source.matchAll(pattern)].map((m) => ({ property: m[1], value: Number(m[2]) }));
}

describe('spacing scale (JEF-744)', () => {
  it('keeps every padding, margin and gap on the 4px grid', () => {
    const hits = files.flatMap(({ rel, source }) =>
      matches(source, SPACING)
        .filter(({ value }) => value % GRID !== 0 && value !== space.hairline)
        .map(({ property, value }) => `${rel}:${property}:${value}`)
        .filter((hit) => !(hit in OFF_GRID_ALLOWED)),
    );
    expect(hits).toEqual([]);
  });

  it('writes every border radius from the scale, never a number', () => {
    const hits = files
      .filter(({ rel }) => rel !== 'src/theme/spacing.ts')
      .flatMap(({ rel, source }) =>
        matches(source, RADIUS).map(({ property, value }) => `${rel}:${property}:${value}`),
      );
    expect(hits).toEqual([]);
  });

  it('keeps the scales themselves on the grid and in order', () => {
    expect(Object.values(space).every((v) => v % GRID === 0 || v === space.hairline)).toBe(true);
    const corners = [radius.chip, radius.control, radius.card, radius.panel, radius.pill];
    expect(corners).toEqual([...corners].sort((a, b) => a - b));
    expect(radius.chip).toBeGreaterThanOrEqual(GRID);
  });

  it('keeps the allow-list honest: every entry still occurs', () => {
    for (const entry of Object.keys(OFF_GRID_ALLOWED)) {
      const [rel, property, value] = entry.split(':');
      const file = files.find((f) => f.rel === rel);
      const found =
        file &&
        matches(file.source, SPACING).some(
          (m) => m.property === property && m.value === Number(value),
        );
      expect(found).toBe(true);
    }
  });
});
