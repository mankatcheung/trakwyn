import { join } from 'node:path';
import { chromium, test as base, type BrowserContext, type Page } from '@playwright/test';
import { apiOrigin, webOrigin } from '../../devPorts';
import { buildClipper } from './buildClipper';
import { extensionIdFrom } from './extensionId';
import { DEMO_EMAIL, DEMO_PASSWORD, expect } from './helpers';

// The Clipper in the guide harness (JEF-717). An extension needs a persistent
// context of its own, so this is a separate `test`; the other guides keep the
// ordinary `page` fixture.

/** Where `buildClipper` leaves the Chrome build. */
const EXTENSION_DIR = join(import.meta.dirname, '../../../extension/.output/chrome-mv3');

/** The extension API, as far as these helpers use it inside the worker. */
declare const chrome: {
  tabs: { create(options: { url: string; active: boolean }): Promise<unknown> };
  storage: { session: { get(key: string): Promise<Record<string, { email?: string }>> } };
};

export interface Clipper {
  context: BrowserContext;
  /** The tab the guide drives, in the same browser as the extension. */
  page: Page;
  /**
   * Opens the popup's own page without taking focus: the popup reads the active
   * tab, so `jobPage` has to stay the active one.
   */
  openPopup(jobPage: Page): Promise<Page>;
  /** Signs the popup, on its sign-in screen, in as the demo account. */
  signInAsDemo(popup: Page): Promise<void>;
  /** Refuses to continue unless the Clipper is signed in as the demo account. */
  expectSignedInAsDemo(): Promise<void>;
}

/** Centres the popup, enlarged, on a plain background so it reads in an image. */
const POPUP_FRAME_CSS = `
  html { background: #e7e5e4; min-height: 100%; }
  body {
    margin: 32px auto !important;
    zoom: 1.35;
    background: var(--bg);
    border: 1px solid var(--border-strong);
    border-radius: 12px;
    overflow: hidden;
  }
`;

const BUILD_TIMEOUT_MS = 120_000;

export const test = base.extend<{ clipper: Clipper }, { builtClipper: void }>({
  // Built once per worker, and only when a guide that uses the Clipper runs.
  builtClipper: [
    async ({}, provide) => {
      buildClipper();
      await provide();
    },
    { scope: 'worker', timeout: BUILD_TIMEOUT_MS },
  ],
  // `provide` is Playwright's `use`, which the hooks lint rule reads as React's.
  clipper: async ({ builtClipper: _built }, provide) => {
    // Extensions load in the full Chromium build's headless mode, not in the
    // headless shell, which is what `channel: 'chromium'` selects.
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      baseURL: webOrigin,
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1.25,
      reducedMotion: 'reduce',
      colorScheme: 'light',
      args: [`--disable-extensions-except=${EXTENSION_DIR}`, `--load-extension=${EXTENSION_DIR}`],
    });
    // No page reaches the network: no job board and no avatar host. A guide
    // serves its own pages by routing them after this. Routing does not cover
    // the extension's background worker, which only calls the API it was built
    // for and reports nothing without a PostHog key.
    const local = new Set([new URL(webOrigin).host, new URL(apiOrigin).host]);
    await context.route(/^https?:\/\//, (route) =>
      local.has(new URL(route.request().url()).host) ? route.fallback() : route.abort(),
    );

    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const popupUrl = `chrome-extension://${extensionIdFrom(worker.url())}/popup.html`;
    const page = context.pages()[0] ?? (await context.newPage());

    await provide({
      context,
      page,
      async openPopup(jobPage) {
        await jobPage.bringToFront();
        const opened = context.waitForEvent('page');
        await worker.evaluate((url) => chrome.tabs.create({ url, active: false }), popupUrl);
        const popup = await opened;
        await popup.waitForLoadState();
        await popup.addStyleTag({ content: POPUP_FRAME_CSS });
        return popup;
      },
      async signInAsDemo(popup) {
        await popup.getByPlaceholder('you@example.com').fill(DEMO_EMAIL);
        await popup.getByPlaceholder('••••••••').fill(DEMO_PASSWORD);
        await popup.getByRole('button', { name: 'Sign in', exact: true }).click();
        await this.expectSignedInAsDemo();
      },
      async expectSignedInAsDemo() {
        await expect
          .poll(
            () =>
              worker.evaluate(
                async () =>
                  (await chrome.storage.session.get('cachedUser')).cachedUser?.email ?? null,
              ),
            {
              message: `The Clipper is not signed in as ${DEMO_EMAIL}. Run the guides through \`pnpm guides:verify\`.`,
            },
          )
          .toBe(DEMO_EMAIL);
      },
    });
    await context.close();
  },
});
