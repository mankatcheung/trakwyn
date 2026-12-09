/**
 * Spacing and corner scales (JEF-744).
 *
 * Every padding, margin and gap sits on a 4px grid, so equal things get equal
 * sizes and the rhythm stays even. `2` is the one allowed half-step, for a
 * nudge inside a small control. `__tests__/architecture/spacingScale.test.ts`
 * fails on an off-grid value in a style block.
 */
export const GRID = 4;

export const space = {
  /** A nudge inside a small control. */
  hairline: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

/**
 * Corners. Nested radius = the outer radius minus the padding between the two,
 * never below `chip`. `pill` is for true pills (filter chips, badges, meter
 * bars, dots and circles) and is larger than any half-height, so it always
 * renders as a full pill.
 */
export const radius = {
  chip: 4,
  control: 8,
  card: 12,
  panel: 16,
  pill: 9999,
} as const;

export type RadiusToken = keyof typeof radius;
