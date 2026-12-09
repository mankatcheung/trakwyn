import type { FontVariant } from 'react-native';

/**
 * Type scale (JEF-745): five sizes, each with a role.
 *
 * Hierarchy comes from size and colour, never weight (the app only uses 400 and
 * 500) and never italic. A size that is not in this list is a new role, so add
 * it here with the reason, not as a literal in a style block.
 * `__tests__/architecture/typeScale.test.ts` fails on a `fontSize` literal.
 */
export const fontSizes = {
  /** Timestamps, helper and hint text, badges and chips. */
  meta: 12,
  /** Body, labels, buttons, links and error text. */
  body: 14,
  /** Row titles, input text and names. */
  title: 16,
  /** Section and card headings, modal titles. */
  heading: 20,
  /** Screen titles and large figures. */
  display: 28,
} as const;

/** Line height for each role, about 1.3 to 1.5 times its size, on the 4px grid. */
export const lineHeights = {
  meta: 16,
  body: 20,
  title: 24,
  heading: 28,
  display: 36,
} as const;

export type TypeRole = keyof typeof fontSizes;

/**
 * Digits of equal width, so a column of figures lines up and a counter does
 * not jitter as it changes. Use on every figure: stat values, counts, amounts,
 * percentages and dates.
 */
export const tabularNums: FontVariant[] = ['tabular-nums'];
