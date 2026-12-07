import { describe, expect, it } from 'vitest';
import en from '#/i18n/en.json';
import enGB from '#/i18n/en-GB.json';
import zhCN from '#/i18n/zh-CN.json';
import zhHK from '#/i18n/zh-HK.json';
import zhTW from '#/i18n/zh-TW.json';

/**
 * The landing hero and the AI demo lead with the tailored resume, and the cover
 * letter is the second promise (JEF-735). Every application needs a resume;
 * many never ask for a letter. These read the real bundles, because the page
 * tests mock the copy and cannot catch a locale left on the old wording.
 */
const LOCALES = [
  { name: 'en', bundle: en, resume: /resume/i, coverLetter: /cover letter/i },
  { name: 'en-GB', bundle: enGB, resume: /\bCV\b/, coverLetter: /cover letter/i },
  { name: 'zh-CN', bundle: zhCN, resume: /简历/, coverLetter: /求职信/ },
  { name: 'zh-HK', bundle: zhHK, resume: /履歷/, coverLetter: /求職信/ },
  { name: 'zh-TW', bundle: zhTW, resume: /履歷/, coverLetter: /求職信/ },
] as const;

const DEMO_COPY_KEYS = [
  'landing.aiDemo.eyebrow',
  'landing.aiDemo.title',
  'landing.aiDemo.description',
  'landing.aiDemo.resumeLabel',
  'landing.aiDemo.learnMore',
] as const;

const text = (bundle: Record<string, string>, key: string): string => bundle[key] ?? '';

describe.each(LOCALES)('landing copy in $name', ({ bundle, resume, coverLetter }) => {
  const strings = bundle as Record<string, string>;

  it('puts the resume, not the cover letter, in the second headline line', () => {
    const line = text(strings, 'landing.heroTitleLine2');
    expect(line).toMatch(resume);
    expect(line).not.toMatch(coverLetter);
  });

  it('names the resume before the cover letter in the hero description', () => {
    const description = text(strings, 'landing.heroDescription');
    const resumeAt = description.search(resume);
    const letterAt = description.search(coverLetter);
    expect(resumeAt).toBeGreaterThanOrEqual(0);
    // The letter stays as the second promise, so it is still mentioned, after the resume.
    expect(letterAt).toBeGreaterThan(resumeAt);
  });

  it.each(DEMO_COPY_KEYS)('describes a tailored resume in %s', (key) => {
    const copy = text(strings, key);
    expect(copy).toMatch(resume);
    expect(copy).not.toMatch(coverLetter);
  });

  it('has no leftover letterLabel key from before the demo showed a resume', () => {
    expect(strings).not.toHaveProperty('landing.aiDemo.letterLabel');
  });
});
