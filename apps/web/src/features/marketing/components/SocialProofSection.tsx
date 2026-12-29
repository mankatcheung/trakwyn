import type { Testimonial } from '#/features/marketing/lib/testimonials';
import { useLocale } from '#/lib/i18n';

interface SocialProofSectionProps {
  testimonials: readonly Testimonial[];
}

/**
 * What people who use Trakwyn say, directly under the hero board (JEF-516). A
 * lone quote is centred and larger; two or three share a row from `md` up, on a
 * subgrid, so the names line up whatever the length of each quote and role.
 * Renders nothing without a quote, so withdrawing the last one cannot leave a
 * bare heading behind.
 *
 * @category Marketing
 */
export function SocialProofSection({ testimonials }: SocialProofSectionProps) {
  const { t, locale } = useLocale();
  if (testimonials.length === 0) return null;

  const pageLanguage = locale.startsWith('zh') ? 'zh' : 'en';
  const isLone = testimonials.length === 1;
  const row = `divide-y divide-stone-200 md:grid md:divide-x md:divide-y-0 dark:divide-stone-800 ${
    testimonials.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
  }`;

  return (
    <section
      aria-labelledby="proof-heading"
      className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8"
    >
      <h2
        id="proof-heading"
        className="text-center text-sm font-medium text-stone-600 dark:text-stone-300"
      >
        {t('landing.proof.title')}
      </h2>
      <ul className={`mt-8 ${isLone ? 'mx-auto max-w-3xl text-center' : row}`}>
        {testimonials.map(({ id, name, writtenIn }) => (
          <li
            key={id}
            className="py-7 first:pt-0 last:pb-0 md:row-span-2 md:grid md:grid-rows-subgrid md:px-8 md:py-0 md:first:pl-0 md:last:pr-0"
          >
            <figure className="flex flex-col gap-5 md:row-span-2 md:grid md:grid-rows-subgrid">
              <blockquote
                className={`text-stone-900 dark:text-stone-100 ${isLone ? 'text-xl/8 sm:text-2xl/9' : 'text-lg/8'}`}
              >
                <p>{t('landing.proof.quoted', { words: t(`landing.proof.${id}.quote`) })}</p>
              </blockquote>
              <figcaption className="text-sm text-stone-600 dark:text-stone-400">
                <span className="block font-medium text-stone-900 dark:text-stone-100">{name}</span>
                <span className="mt-0.5 block">{t(`landing.proof.${id}.role`)}</span>
                {writtenIn !== pageLanguage && (
                  <span className="mt-0.5 block">{t('landing.proof.translated')}</span>
                )}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
