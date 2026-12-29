import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { SocialProofSection } from '#/features/marketing/components/SocialProofSection';
import type { Testimonial } from '#/features/marketing/lib/testimonials';

const { page } = vi.hoisted(() => ({ page: { locale: 'en' } }));

/** Each entry says it is a test entry, so none of them can pass for a real testimonial. */
const STRINGS: Record<string, string> = {
  'landing.proof.title': 'From people using Trakwyn',
  'landing.proof.quoted': '“{{words}}”',
  'landing.proof.translated': 'Translated',
  'landing.proof.one.quote': 'Test entry one',
  'landing.proof.one.role': 'Role one',
  'landing.proof.two.quote': 'Test entry two',
  'landing.proof.two.role': 'Role two',
  'landing.proof.three.quote': 'Test entry three',
  'landing.proof.three.role': 'Role three',
};

vi.mock('#/lib/i18n', () => ({
  useLocale: () => ({
    locale: page.locale,
    t: (key: string, options?: Record<string, string>) =>
      (STRINGS[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => options?.[name] ?? ''),
  }),
}));

const entry = (id: string, writtenIn: Testimonial['writtenIn'] = 'en'): Testimonial => ({
  id,
  name: `Name ${id}`,
  writtenIn,
  source: 'message',
  agreedOn: '2026-12-01',
});

describe('SocialProofSection (JEF-516)', () => {
  beforeEach(() => {
    page.locale = 'en';
  });

  it('renders nothing without a quote, so no bare heading is left behind', () => {
    const { container } = render(<SocialProofSection testimonials={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    { count: 1, ids: ['one'] },
    { count: 2, ids: ['one', 'two'] },
    { count: 3, ids: ['one', 'two', 'three'] },
  ])(
    'lists $count quote(s) in order, each in quotation marks with a name and a role',
    ({ ids }) => {
      render(<SocialProofSection testimonials={ids.map((id) => entry(id))} />);

      const section = screen.getByRole('region', { name: 'From people using Trakwyn' });
      const shown = within(section)
        .getAllByRole('listitem')
        .map((item) => ({
          quote: item.querySelector('blockquote')?.textContent,
          caption: item.querySelector('figcaption')?.textContent,
        }));
      expect(shown).toEqual(
        ids.map((id) => ({ quote: `“Test entry ${id}”`, caption: `Name ${id}Role ${id}` })),
      );
    },
  );

  it.each([
    { locale: 'en', writtenIn: 'zh' },
    { locale: 'en-GB', writtenIn: 'zh' },
    { locale: 'zh-HK', writtenIn: 'en' },
    { locale: 'zh-TW', writtenIn: 'en' },
    { locale: 'zh-CN', writtenIn: 'en' },
  ] as const)(
    'says a $writtenIn quote is translated on a $locale page',
    ({ locale, writtenIn }) => {
      page.locale = locale;
      render(<SocialProofSection testimonials={[entry('one', writtenIn)]} />);

      expect(screen.getByText('Translated')).toBeVisible();
    },
  );

  it.each([
    { locale: 'en', writtenIn: 'en' },
    { locale: 'en-GB', writtenIn: 'en' },
    { locale: 'zh-HK', writtenIn: 'zh' },
    { locale: 'zh-TW', writtenIn: 'zh' },
    { locale: 'zh-CN', writtenIn: 'zh' },
  ] as const)(
    'does not call a $writtenIn quote a translation on a $locale page',
    ({ locale, writtenIn }) => {
      page.locale = locale;
      render(<SocialProofSection testimonials={[entry('one', writtenIn)]} />);

      expect(screen.getByText('“Test entry one”')).toBeVisible();
      expect(screen.queryByText('Translated')).not.toBeInTheDocument();
    },
  );
});
