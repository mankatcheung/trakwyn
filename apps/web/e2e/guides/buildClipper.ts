import { execFileSync } from 'node:child_process';
import { apiOrigin, webOrigin } from '../../devPorts';

/**
 * Builds the Clipper for the guide run's API and web app (JEF-717). This replaces a local production build in
 * apps/extension/.output/chrome-mv3; `pnpm zip` rebuilds before a release.
 */
export function buildClipper(): void {
  execFileSync('pnpm', ['--filter', '@trakwyn/extension', 'build'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_API_URL: `${apiOrigin}/graphql`,
      VITE_WEB_URL: webOrigin,
      // A guide run reports nothing, whatever apps/extension/.env says.
      VITE_POSTHOG_KEY: '',
    },
  });
}
