import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apiOrigin, webOrigin } from '../../devPorts';
import { withHostAccess, type ExtensionManifest } from './hostAccess';

/** Where WXT leaves the Chrome build. */
const BUILD_DIR = join(import.meta.dirname, '../../../extension/.output/chrome-mv3');

/**
 * The toolbar button grants `activeTab` for the page it is clicked on, which a
 * script cannot do. The guides' copy of the build gets access to their made-up
 * posting's host instead, so the popup shows what a reader's popup shows.
 */
const POSTING_HOST = 'https://jobs.lever.co/*';

/**
 * Builds the Clipper for the guide run's API and web app (JEF-717) and returns
 * a temporary copy to load. The build replaces a local production build in
 * apps/extension/.output/chrome-mv3; `pnpm zip` rebuilds before a release.
 */
export function buildClipper(): string {
  execFileSync('pnpm', ['--filter', '@trakwyn/extension', 'build'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_API_URL: `${apiOrigin}/graphql`,
      VITE_WEB_URL: webOrigin,
      // A guide run reports nothing to PostHog. WXT reads an empty variable as
      // unset, so a key in apps/extension/.env would still be built in: the
      // host is what keeps its reports on this machine.
      VITE_POSTHOG_HOST: apiOrigin,
    },
  });
  const dir = mkdtempSync(join(tmpdir(), 'trakwyn-clipper-'));
  cpSync(BUILD_DIR, dir, { recursive: true });
  const manifestPath = join(dir, 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as ExtensionManifest;
  writeFileSync(manifestPath, JSON.stringify(withHostAccess(manifest, POSTING_HOST)));
  return dir;
}
