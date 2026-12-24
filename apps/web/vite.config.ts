import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { apiOrigin, webPort } from './devPorts.ts';
import { articleRouteRules, guideRouteRules } from '../../content/src/node.ts';
import { localizedRouteRules } from './src/lib/localePaths.ts';
import { DEFAULT_API_URL, POSTHOG_EU_HOST } from './src/constants.ts';
import { securityHeaders } from './src/server/securityHeaders.ts';
import { devtools } from '@tanstack/devtools-vite';

import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { nitro } from 'nitro/vite';

import viteReact from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { reactCompiler } from './reactCompiler.ts';
import { visualizer } from 'rollup-plugin-visualizer';

// PostHog tags every event with `release` (lib/analytics). Vite only exposes
// VITE_-prefixed vars to the client, and Vercel does not expand
// `$VERCEL_GIT_COMMIT_SHA` inside a dashboard value, so derive it here. An
// explicitly set VITE_APP_RELEASE still wins. Guarded because assigning
// `undefined` to process.env stores the string "undefined".
if (!process.env.VITE_APP_RELEASE && process.env.VERCEL_GIT_COMMIT_SHA) {
  process.env.VITE_APP_RELEASE = process.env.VERCEL_GIT_COMMIT_SHA;
}

// The API origin for the CSP's connect-src. A relative VITE_API_URL (the dev
// proxy) means the API shares the web origin and needs no entry (JEF-685).
function cspApiOrigin(): string {
  const url = process.env.VITE_API_URL ?? DEFAULT_API_URL;
  return /^https?:\/\//.test(url) ? new URL(url).origin : '';
}

const config = defineConfig(({ command }) => ({
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    tailwindcss(),
    // `router.semicolons` matches this repo's Prettier style (`semi: true`)
    // — without it, the generator's own default (no semicolons) means the
    // committed routeTree.gen.ts perpetually diffs against what `pnpm dev`/
    // `pnpm build` regenerate. tsr.config.json alone does NOT cover this:
    // this plugin resolves its own router config independently and does not
    // read that file for the dev/build code path.
    tanstackStart({ router: { semicolons: true } }),
    // nitro() enables platform-targeted build output (Vercel, Netlify, etc.) —
    // without it, `vite build` only emits a generic dist/server/server.js
    // fetch handler with no adapter for any specific hosting platform.
    // preset: 'vercel' is explicit, not auto-detected — this nitro version
    // (unlike unjs/nitropack, which Nuxt uses) has no VERCEL=1 auto-detection,
    // confirmed by a real `vercel build` run producing a generic .output/
    // instead of .vercel/output/ (Build Output API v3) without this.
    // Restricted to `build`: nitro also resolves 'vercel' to its 'vercel-dev'
    // alias for `vite dev`, emulating the Vercel runtime locally — skipped
    // here so `pnpm dev` runs as a plain local dev server instead.
    // Also skipped when E2E_PLAIN_BUILD is set (CI e2e, JEF-487): `vite
    // preview` can only serve the plain build (dist/server/server.js), not the
    // Vercel Build Output, and the e2e job never deploys what it builds.
    ...(command === 'build' && !process.env.E2E_PLAIN_BUILD
      ? [
          nitro({
            preset: 'vercel',
            // Prerender every marketing page at build time (JEF-169, extended
            // to the full set) so each is emitted as a real HTML file under
            // .vercel/output/static/. The Vercel route config puts
            // `handle: filesystem` ahead of the `/(.*) -> /__server`
            // fallback, so those files are served straight from the edge —
            // the serverless function is never invoked for them.
            //
            // Measured before this (JEF-168): documents returned
            // `x-vercel-cache: MISS` on every request with
            // `cache-control: max-age=0, must-revalidate`, so every
            // anonymous visit invoked the function and paid a London->
            // Virginia hop. Warm TTFB ~150 ms, one cold start at 1.18 s.
            //
            // Every path here is a marketing page that SSRs unconditionally
            // (none sets `ssr: false`), so the prerendered HTML carries the
            // real content — hero copy, feature text, policy documents — and
            // crawlers index it without executing JS. This invariant is
            // enforced by src/__tests__/routes/marketingSsr.test.ts; if a
            // route below ever gains an auth gate or client-only cookie
            // check, remove it from this list in the same change.
            routeRules: {
              // Response headers for every route, prerendered or not (JEF-685).
              ...Object.fromEntries(
                Object.entries(
                  securityHeaders({
                    apiOrigin: cspApiOrigin(),
                    posthogHost: process.env.VITE_POSTHOG_HOST || POSTHOG_EU_HOST,
                  }),
                ).map(([route, headers]) => [route, { headers }]),
              ),
              '/': { prerender: true },
              '/features': { prerender: true },
              '/features/tracking': { prerender: true },
              '/features/ai-assistant': { prerender: true },
              '/features/resume-cover-letter': { prerender: true },
              '/features/analytics': { prerender: true },
              '/pricing': { prerender: true },
              '/privacy': { prerender: true },
              '/terms': { prerender: true },
              '/accessibility': { prerender: true },
              '/ai-mcp-setup': { prerender: true },
              '/guides': { prerender: true },
              '/guides/rss.xml': { prerender: true },
              '/articles': { prerender: true },
              '/articles/rss.xml': { prerender: true },
              '/sitemap.xml': { prerender: true },
              '/llms.txt': { prerender: true },
              // The same pages once more per non-English locale, `/zh-hk/pricing`
              // and so on (JEF-653). The router rewrite (lib/localeRewrite.ts)
              // maps each back to the route above, rendered in that language.
              ...localizedRouteRules(),
              // One entry per published guide and article, read from content/
              // (JEF-531, JEF-722).
              ...guideRouteRules(),
              ...articleRouteRules(),
            },
          }),
        ]
      : []),
    viteReact(),
    // Must follow viteReact(): the compiler runs on the JSX it hands over.
    reactCompiler(),
    // `ANALYZE=1 pnpm build` writes dist/stats.html (JEF-537): a treemap of
    // what lands in each chunk, to check what the dashboard's first paint pulls.
    // `ANALYZE=json` writes the raw data (dist/stats.json) instead. Dev-only and
    // opt-in, so a normal or CI build never emits it.
    ...(command === 'build' && process.env.ANALYZE
      ? [
          {
            ...(process.env.ANALYZE === 'json'
              ? visualizer({ filename: 'dist/stats.json', gzipSize: true, template: 'raw-data' })
              : visualizer({ filename: 'dist/stats.html', gzipSize: true, template: 'treemap' })),
            // Start builds a client and a server bundle; only the client one
            // is what a browser downloads (and the server run would overwrite it).
            applyToEnvironment: (env: { name: string }) => env.name === 'client',
          },
        ]
      : []),
  ],
  server: {
    // content/ sits at the repo root, outside apps/web (JEF-531).
    fs: { allow: [searchForWorkspaceRoot(process.cwd())] },
    // Per checkout (devPorts.ts), so parallel worktrees do not share a port.
    // strictPort: a taken port fails instead of drifting, which would break CORS.
    port: webPort,
    strictPort: true,
    proxy: {
      '/graphql': { target: apiOrigin, changeOrigin: true },
      '/auth': { target: apiOrigin, changeOrigin: true },
      '/oauth': { target: apiOrigin, changeOrigin: true },
      '/chat/stream': { target: apiOrigin, changeOrigin: true },
      // Exact enough not to catch the web app's own /profile routes.
      '/profile/cv-import': { target: apiOrigin, changeOrigin: true },
    },
  },
}));

export default config;
