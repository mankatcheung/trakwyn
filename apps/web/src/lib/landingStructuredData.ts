import { pageUrl, SITE_NAME, SITE_URL } from '#/lib/seo';
import {
  FEATURES,
  HIGH_PRICE,
  HOME_DESCRIPTION,
  LOGO_URL,
  LOW_PRICE,
  PRICE_CURRENCY,
  SCREENSHOT_URL,
} from '#/lib/siteFacts';

/**
 * The landing page's JSON-LD (JEF-718): the app as a `SoftwareApplication`
 * with its price range and features, and the `Organization` behind it.
 * `sameAs` stays empty until the social profiles exist, and there is no
 * `aggregateRating` until there are real public reviews.
 */
export function buildLandingStructuredData(
  description: string = HOME_DESCRIPTION,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: SITE_NAME,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web, iOS, Android, Chrome',
        description,
        url: SITE_URL,
        screenshot: SCREENSHOT_URL,
        featureList: FEATURES.map((f) => f.name),
        offers: {
          '@type': 'AggregateOffer',
          lowPrice: String(LOW_PRICE),
          highPrice: String(HIGH_PRICE),
          priceCurrency: PRICE_CURRENCY,
        },
      },
      {
        '@type': 'Organization',
        name: SITE_NAME,
        url: pageUrl('/'),
        logo: LOGO_URL,
        sameAs: [],
      },
    ],
  };
}
