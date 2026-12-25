import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  articleRouteRules,
  guideRouteRules,
  listArticles,
  listGuides,
} from '@trakwyn/content/node';
import { INDEXED_LOCALES, LOCALIZED_PATHS, localizedRouteRules } from '#/lib/localePaths';

/**
 * Guards the marketing-pages SSR/prerender setup (JEF-169 follow-up):
 *
 * 1. Marketing pages must never set `ssr: false` — they exist to be indexed,
 *    and their prerendered HTML is only real content because the server
 *    renders them unconditionally.
 * 2. Every marketing page must appear in vite.config.ts's nitro `routeRules`
 *    prerender list, and nothing else may — a page missing from the list is
 *    served by the serverless function per request (the JEF-168 cost); a
 *    stale entry prerenders a page that no longer exists.
 *
 * Any new top-level route (outside `_authenticated/`) must be classified here
 * — same forcing function as the architecture tests: the lists below are
 * exhaustive over `src/routes`, so adding a file fails this test until a
 * deliberate decision lands.
 */

const WEB_ROOT = join(import.meta.dirname, '..', '..', '..');
const ROUTES_DIR = join(WEB_ROOT, 'src', 'routes');
const VITE_CONFIG = readFileSync(join(WEB_ROOT, 'vite.config.ts'), 'utf8');

/** Route path → file, for pages that must SSR and be prerendered. */
const PRERENDERED_MARKETING: Record<string, string> = {
  '/': 'index.tsx',
  '/features': 'features/index.tsx',
  '/features/tracking': 'features/tracking.tsx',
  '/features/ai-assistant': 'features/ai-assistant.tsx',
  '/features/resume-cover-letter': 'features/resume-cover-letter.tsx',
  '/features/analytics': 'features/analytics.tsx',
  '/pricing': 'pricing.tsx',
  '/privacy': 'privacy.tsx',
  '/terms': 'terms.tsx',
  '/accessibility': 'accessibility.tsx',
  '/ai-mcp-setup': 'ai-mcp-setup.tsx',
  '/guides': 'guides/index.tsx',
  '/articles': 'articles/index.tsx',
};

/**
 * Prerendered XML feeds (JEF-531). Server routes, not pages, so they are not
 * checked for SSR or a social card; they are listed so a stale entry in
 * vite.config.ts is caught.
 */
const PRERENDERED_FEEDS: Record<string, string> = {
  '/guides/rss.xml': 'guides/rss[.]xml.ts',
  '/articles/rss.xml': 'articles/rss[.]xml.ts',
  '/sitemap.xml': 'sitemap[.]xml.ts',
  '/llms.txt': 'llms[.]txt.ts',
};

/**
 * `/guides/$slug` is one route file for every guide. vite.config.ts prerenders
 * one entry per published guide, generated from `content/` by
 * `guideRouteRules()`, so a new guide needs no config change.
 */
const GUIDE_ROUTE_FILE = 'guides/$slug.tsx';

/** The same for `/articles/$slug`, from `articleRouteRules()` (JEF-722). */
const ARTICLE_ROUTE_FILE = 'articles/$slug.tsx';

/**
 * Every other route file outside `_authenticated/`, with the reason it is
 * NOT in the prerender list. Auth pages opt out of SSR entirely (client-only
 * cookie check); the transactional/token pages are server-rendered but carry
 * per-request query params, so their HTML can't be baked at build time.
 */
const EXCEPTIONS: Record<string, string> = {
  'login.tsx': 'auth page, ssr: false',
  'register.tsx': 'auth page, ssr: false',
  'oauth/authorize.tsx': 'auth flow, ssr: false',
  'forgot-password.tsx': 'token/query-param form',
  'reset-password.tsx': 'token/query-param form',
  'verify-email.tsx': 'token query param',
  'verify-email-required.tsx': 'signed-in reminder, ssr: false',
  'confirm-email-change.tsx': 'token query param',
  'confirm-backup-email.tsx': 'token query param',
  'confirm-account-deletion.tsx': 'token query param (JEF-463)',
  'cancel-account-deletion.tsx': 'token query param (JEF-463)',
  'account-deletion-scheduled.tsx': 'signed-in page for a scheduled account, ssr: false (JEF-463)',
  'share.tsx': 'per-token shared summary',
  'skills/$file.ts': 'a zip download built per request, not a page (JEF-733)',
};

/**
 * Marketing pages that may skip `marketingHead` (JEF-462), and so ship no
 * link-preview card. Every other marketing page must use it, so a new one
 * can't go out with no og:image, or with the square app icon WhatsApp used
 * to blow up above the title. They use `legalHead` instead: the localized
 * title, canonical and hreflang (JEF-653), without the card.
 */
const NO_SOCIAL_CARD: Record<string, string> = {
  'privacy.tsx': 'legal page, not shared as a link preview',
  'terms.tsx': 'legal page, not shared as a link preview',
  'accessibility.tsx': 'legal page, not shared as a link preview',
};

/** Walks src/routes, skipping private (-prefixed) files/dirs. */
function discoverRouteFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry.startsWith('-') || entry.startsWith('_')) continue;
    if (statSync(full).isDirectory()) {
      found.push(...discoverRouteFiles(full));
    } else if (entry.endsWith('.tsx') || entry.endsWith('.ts')) {
      found.push(relative(ROUTES_DIR, full));
    }
  }
  return found.sort();
}

/** Strips line comments so prose mentioning `ssr: false` doesn't count. */
function withoutComments(source: string): string {
  return source.replace(/^.*\/\/.*$/gm, (line) => line.slice(0, Math.max(0, line.indexOf('//'))));
}

function parsePrerenderedPaths(config: string): string[] {
  return [...config.matchAll(/'(\/[^']*)':\s*\{\s*prerender:\s*true\s*\}/g)].map((m) => m[1]);
}

describe('marketing page SSR/prerender invariant', () => {
  it('every marketing route SSRs (no ssr: false)', () => {
    for (const [path, file] of Object.entries(PRERENDERED_MARKETING)) {
      const source = readFileSync(join(ROUTES_DIR, file), 'utf8');
      expect(withoutComments(source), `${path} (${file})`).not.toMatch(/ssr:\s*false/);
    }
  });

  it('every marketing route builds its head with marketingHead (the social card)', () => {
    const marketingFiles = new Set(Object.values(PRERENDERED_MARKETING));
    for (const file of Object.keys(NO_SOCIAL_CARD)) {
      expect(marketingFiles, `stale NO_SOCIAL_CARD entry ${file}`).toContain(file);
    }

    for (const [path, file] of Object.entries(PRERENDERED_MARKETING)) {
      if (file in NO_SOCIAL_CARD) continue;
      const source = withoutComments(readFileSync(join(ROUTES_DIR, file), 'utf8'));
      expect(source, `${path} (${file})`).toMatch(
        /head:\s*\(\{\s*match\s*\}\)\s*=>\s*marketingHead\(/,
      );
      // The path it passes is the route's own, so og:url and the canonical
      // link point at this page rather than one it was copied from.
      expect(source, `${path} (${file}) passes its own path`).toContain(`path: '${path}'`);
    }
  });

  it('every marketing head is built in the page locale, from the translation bundles (JEF-653)', () => {
    for (const [path, file] of Object.entries(PRERENDERED_MARKETING)) {
      const source = withoutComments(readFileSync(join(ROUTES_DIR, file), 'utf8'));
      const builder = file in NO_SOCIAL_CARD ? 'legalHead' : 'marketingHead';
      expect(source, `${path} (${file})`).toMatch(
        new RegExp(`head:\\s*\\(\\{\\s*match\\s*\\}\\)\\s*=>\\s*${builder}\\(`),
      );
      // The text comes from `seo.<key>.*` in the bundles, not a string typed
      // into the route, which would be English on every locale's page.
      expect(source, `${path} (${file}) uses a seo key`).toMatch(/seo:\s*'[A-Za-z]+'/);
      expect(source, `${path} (${file}) passes the page locale`).toContain(
        'match.context.pageLocale',
      );
      expect(source, `${path} (${file}) has no hand-written title`).not.toMatch(/title:\s*'/);
    }
  });

  it('localizes exactly the prerendered marketing pages (JEF-653)', () => {
    expect([...LOCALIZED_PATHS].sort()).toEqual(Object.keys(PRERENDERED_MARKETING).sort());
  });

  it('vite.config prerenders every localized page in every non-English locale (JEF-653)', () => {
    expect(VITE_CONFIG).toContain('...localizedRouteRules()');
    const rules = localizedRouteRules();
    const expected = INDEXED_LOCALES.filter((l) => l !== 'en').flatMap((locale) =>
      Object.keys(PRERENDERED_MARKETING).map((path) =>
        path === '/' ? `/${locale.toLowerCase()}` : `/${locale.toLowerCase()}${path}`,
      ),
    );
    expect(Object.keys(rules).sort()).toEqual(expected.sort());
    for (const rule of Object.values(rules)) expect(rule).toEqual({ prerender: true });
  });

  it('vite.config prerenders exactly the marketing routes', () => {
    expect(parsePrerenderedPaths(VITE_CONFIG).sort()).toEqual(
      [...Object.keys(PRERENDERED_MARKETING), ...Object.keys(PRERENDERED_FEEDS)].sort(),
    );
  });

  it('vite.config prerenders every published guide and no draft (JEF-531)', () => {
    expect(VITE_CONFIG).toContain('...guideRouteRules()');
    const rules = guideRouteRules();
    const published = listGuides().map((g) => `/guides/${g.slug}`);
    expect(published.length).toBeGreaterThan(0);
    expect(Object.keys(rules).sort()).toEqual(published.sort());
    for (const rule of Object.values(rules)) expect(rule).toEqual({ prerender: true });
    const drafts = listGuides({ includeDrafts: true }).filter((g) => g.frontmatter.draft);
    for (const draft of drafts) expect(rules).not.toHaveProperty(`/guides/${draft.slug}`);
  });

  it('vite.config prerenders every published article and no draft (JEF-722)', () => {
    expect(VITE_CONFIG).toContain('...articleRouteRules()');
    const published = listArticles().map((a) => [`/articles/${a.slug}`, { prerender: true }]);
    expect(published.length).toBeGreaterThan(0);
    expect(articleRouteRules()).toEqual(Object.fromEntries(published));
  });

  it.each([
    ['guide', GUIDE_ROUTE_FILE],
    ['article', ARTICLE_ROUTE_FILE],
  ])('the %s page route SSRs and builds its head with marketingHead', (_name, file) => {
    const source = withoutComments(readFileSync(join(ROUTES_DIR, file), 'utf8'));
    expect(source).not.toMatch(/ssr:\s*false/);
    expect(source).toMatch(/marketingHead\(/);
  });

  it('every public route file is classified as marketing or exempt', () => {
    const files = discoverRouteFiles(ROUTES_DIR);
    const marketingFiles = new Set([
      ...Object.values(PRERENDERED_MARKETING),
      ...Object.values(PRERENDERED_FEEDS),
      GUIDE_ROUTE_FILE,
      ARTICLE_ROUTE_FILE,
    ]);

    for (const file of files) {
      if (marketingFiles.has(file)) continue;
      expect(
        EXCEPTIONS,
        `classify ${file}: marketing page (add to PRERENDERED_MARKETING) or exempt with a reason (add to EXCEPTIONS)`,
      ).toHaveProperty(file);
    }

    // No stale exemptions: a deleted route must leave the list too.
    for (const file of Object.keys(EXCEPTIONS)) {
      expect(files, `stale exception ${file}`).toContain(file);
    }
    for (const file of [
      ...Object.values(PRERENDERED_MARKETING),
      ...Object.values(PRERENDERED_FEEDS),
      GUIDE_ROUTE_FILE,
      ARTICLE_ROUTE_FILE,
    ]) {
      expect(files, `classified route points at missing file ${file}`).toContain(file);
    }
  });
});
