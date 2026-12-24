import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import en from '#/i18n/en.json';
import enGB from '#/i18n/en-GB.json';
import zhCN from '#/i18n/zh-CN.json';
import zhHK from '#/i18n/zh-HK.json';
import zhTW from '#/i18n/zh-TW.json';
import { TESTIMONIALS } from '#/features/marketing/lib/testimonials';

/**
 * Holds the published quotes to JEF-516's rule: real words, shown with permission.
 * These read the real list and the real bundles, because the component tests mock
 * both and cannot see a missing translation or a withdrawn quote's leftover words.
 */
const LOCALES: readonly { name: string; bundle: Record<string, string> }[] = [
  { name: 'en', bundle: en },
  { name: 'en-GB', bundle: enGB },
  { name: 'zh-HK', bundle: zhHK },
  { name: 'zh-TW', bundle: zhTW },
  { name: 'zh-CN', bundle: zhCN },
];

/** The filled-in copy of single quotes. The section's own keys have no second dot. */
const quoteCopy = (bundle: Record<string, string>): string[] =>
  Object.keys(bundle)
    .filter((key) => /^landing\.proof\.[^.]+\./.test(key) && bundle[key]?.trim())
    .sort();

describe('testimonials (JEF-516)', () => {
  it.each(LOCALES)('$name has the copy of every listed quote, and of no other', ({ bundle }) => {
    const listed = TESTIMONIALS.flatMap(({ id }) => [
      `landing.proof.${id}.quote`,
      `landing.proof.${id}.role`,
    ]).sort();

    expect(quoteCopy(bundle)).toEqual(listed);
  });

  it.each(LOCALES)('$name has the heading, the quotation marks and the label', ({ bundle }) => {
    expect(bundle['landing.proof.title']).toBeTruthy();
    expect(bundle['landing.proof.translated']).toBeTruthy();
    expect(bundle['landing.proof.quoted']).toMatch(/^[“「]\{\{words\}\}[”」]$/);
  });

  it('gives both English pages the same words when the person wrote in English', () => {
    const english: Record<string, string> = en;
    const british: Record<string, string> = enGB;
    const reworded = TESTIMONIALS.filter(({ id, writtenIn }) => {
      const key = `landing.proof.${id}.quote`;
      return writtenIn === 'en' && english[key] !== british[key];
    });

    expect(reworded).toEqual([]);
  });

  it('records a real date, not a future one, for each permission', () => {
    const undated = TESTIMONIALS.filter(
      ({ agreedOn }) =>
        !z.iso.date().safeParse(agreedOn).success || Date.parse(agreedOn) > Date.now(),
    );

    expect(undated).toEqual([]);
  });

  it('shows three quotes at most, which is what one row holds', () => {
    expect(TESTIMONIALS.length).toBeLessThanOrEqual(3);
  });
});
