import en from '#/i18n/en.json';
import { pageUrl } from '#/lib/seo';

/**
 * What the machine-readable descriptions of the site (the landing page's
 * JSON-LD and `/llms.txt`, JEF-718) say about Trakwyn. Everything here is read
 * from the English bundle, so a price or a feature name changed there changes
 * these too. They are English on purpose: JSON-LD is read per page and
 * `hreflang` carries the language, and `/llms.txt` is a single file.
 */

const bundle = en as Record<string, string>;

function text(key: string): string {
  const value = bundle[key];
  if (!value) throw new Error(`Missing English string: ${key}`);
  return value;
}

/** `"$49"` → `49`. Throws on a price that is not a plain dollar amount. */
export function parseUsd(price: string): number {
  const match = /^\$(\d+(?:\.\d+)?)$/.exec(price);
  if (!match) throw new Error(`Not a USD amount: ${price}`);
  return Number(match[1]);
}

export const PRICE_CURRENCY = 'USD';

export interface PlanPrice {
  name: string;
  price: string;
}

/** The free plan and every way to buy Pro, cheapest first. */
export const PRICES: readonly PlanPrice[] = [
  { name: 'Free', price: text('pricing.freePrice') },
  { name: text('pricing.monthlyName'), price: text('pricing.monthlyPrice') },
  { name: text('pricing.pass3Name'), price: text('pricing.pass3Price') },
  { name: text('pricing.pass6Name'), price: text('pricing.pass6Price') },
];

const AMOUNTS = PRICES.map((p) => parseUsd(p.price));
export const LOW_PRICE = Math.min(...AMOUNTS);
export const HIGH_PRICE = Math.max(...AMOUNTS);

export interface FeatureFact {
  name: string;
  description: string;
  path: string;
}

/** The four `/features/*` pages, in the order the landing page lists them. */
export const FEATURES: readonly FeatureFact[] = [
  {
    name: text('landing.tracking'),
    description: text('landing.trackingDescription'),
    path: '/features/tracking',
  },
  {
    name: text('landing.assistant'),
    description: text('landing.assistantDescription'),
    path: '/features/ai-assistant',
  },
  {
    name: text('landing.resumeCoverLetters'),
    description: text('landing.resumeCoverLettersDescription'),
    path: '/features/resume-cover-letter',
  },
  {
    name: text('landing.analytics'),
    description: text('landing.analyticsDescription'),
    path: '/features/analytics',
  },
];

/** What Trakwyn is, in a sentence an assistant can repeat. */
export const SITE_SUMMARY =
  'Trakwyn is a free job application tracker. Save jobs from any posting with one click, keep every application on one Kanban board, and get cover letters and resumes drafted from your own experience.';

export const LOGO_URL = pageUrl('/logo512.png');
export const SCREENSHOT_URL = pageUrl('/screenshots/board-light.webp');
