import { test, type Clipper } from '../../../../apps/web/e2e/guides/clipper';
import {
  expect,
  graphqlAsDemo,
  shot,
  signInAsDemo,
  t,
} from '../../../../apps/web/e2e/guides/helpers';

/**
 * A made-up posting at a Lever-shaped address, so the Clipper's content script
 * runs on it. It is served from here: Lever is never requested.
 */
const POSTING_URL = 'https://jobs.lever.co/northwind-labs/senior-frontend-engineer';
const POSTING = {
  '@context': 'https://schema.org',
  '@type': 'JobPosting',
  title: 'Senior Frontend Engineer',
  hiringOrganization: { '@type': 'Organization', name: 'Northwind Labs' },
  jobLocation: { '@type': 'Place', address: { addressLocality: 'Remote' } },
  description:
    'Build the design system our product teams share, and improve the speed and accessibility of our web app. You will work with React and TypeScript.',
};
const POSTING_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Senior Frontend Engineer - Northwind Labs</title>
    <script type="application/ld+json">${JSON.stringify(POSTING)}</script>
    <style>
      body { font: 17px/1.6 system-ui, sans-serif; color: #1c1917; background: #fff; margin: 0; }
      main { max-width: 720px; margin: 64px auto; padding: 0 24px; }
      h1 { font-size: 32px; margin: 0 0 4px; }
      p.meta { color: #78716c; margin: 0 0 32px; }
      button { font: inherit; padding: 10px 20px; border-radius: 8px; border: 0; background: #1c1917; color: #fff; }
    </style>
  </head>
  <body>
    <main>
      <h1>${POSTING.title}</h1>
      <p class="meta">Northwind Labs · Remote · Full time</p>
      <p>${POSTING.description}</p>
      <p>Northwind Labs is a made-up company, used to show how the Clipper works.</p>
      <button type="button">Apply for this job</button>
    </main>
  </body>
</html>`;

/** The tab the guide drives, typed from the fixture: `content/` has no Playwright of its own. */
type Tab = Clipper['page'];

const COMPANY = POSTING.hiringOrganization.name;

// The other guides share this database: they expect no clipped application.
// Found by company, so a run that fails right after saving is cleaned up too.
test.afterEach(async ({ clipper }) => {
  const { applications } = await graphqlAsDemo<{
    applications: Array<{ id: string; company: string }>;
  }>(clipper.page, `{ applications { id company } }`);
  for (const { id } of applications.filter((a) => a.company === COMPANY)) {
    for (const mutation of ['deleteApplication', 'permanentlyDeleteApplication']) {
      await graphqlAsDemo(clipper.page, `mutation ($id: ID!) { ${mutation}(id: $id) }`, { id });
    }
  }
});

// The popup is a page of its own, so each of its steps is a function of it.

/** Step 2: the popup's first screen, then sign in. */
async function signInToClipper(clipper: Clipper, page: Tab): Promise<void> {
  await expect(page.getByText('Sign in to save job postings')).toBeVisible();
  await shot(page, 'sign-in');
  await clipper.signInAsDemo(page);
  await page.close();
}

/** Step 4: check what was read and save it. */
async function saveClip(page: Tab): Promise<void> {
  await expect(page.getByRole('heading', { name: POSTING.title })).toBeVisible();
  await expect(page.getByText('Northwind Labs', { exact: true })).toBeVisible();
  const save = page.getByRole('button', { name: 'Save as Application' });
  await expect(save).toBeEnabled();
  // Both are missing when the popup cannot see which page it is reading.
  await expect(page.getByRole('button', { name: 'Read with parser' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Read with AI' })).toBeVisible();
  await shot(page, 'clip');
  await save.click();
  await expect(page.getByRole('link', { name: /open application/i })).toBeVisible();
  await shot(page, 'saved');
  await page.close();
}

// The steps of index.md. Each shot() is the ./<name>.webp that step shows.
test('Save a job from any job board with the Clipper', async ({ clipper }) => {
  const { page, context } = clipper;
  // The web app's own sign-in, for the last step and the cleanup.
  await signInAsDemo(page);
  await context.route(POSTING_URL, (route) =>
    route.fulfill({ contentType: 'text/html', body: POSTING_HTML }),
  );

  // 2. Sign in to the Clipper
  await page.goto(POSTING_URL);
  await signInToClipper(clipper, await clipper.openPopup(page));

  // 3. Open a job posting
  await expect(page.getByRole('heading', { name: POSTING.title })).toBeVisible();
  await shot(page, 'job-posting');

  // 4. Check what the Clipper read, then save it
  await saveClip(await clipper.openPopup(page));

  // 5. Find it in Applications
  await page.goto('/applications/board');
  const card = page.getByText('Northwind Labs').first();
  await expect(card).toBeVisible();
  // The new card is dated by the API's real clock: hide dates, so that the
  // image reads the same on any day.
  const details = page.getByRole('button', { name: t('applications.displayFields.pickerAria') });
  await details.click();
  await page.getByRole('checkbox', { name: t('applications.displayFields.date') }).uncheck();
  await details.click();
  await card.scrollIntoViewIfNeeded();
  await shot(page, 'board');
});
