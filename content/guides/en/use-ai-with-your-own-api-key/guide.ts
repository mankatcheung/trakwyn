import {
  DEMO_AI_KEY,
  expect,
  field,
  removeDemoAiKey,
  shot,
  signInAsDemo,
  t,
  test,
} from '../../../../apps/web/e2e/guides/helpers';

// The other guides share this database and expect no key, even when this one fails.
test.afterEach(async ({ page }) => {
  await removeDemoAiKey(page);
});

// The steps of index.md. Each shot() is the ./<name>.webp that step shows.
test("Use Trakwyn's AI with your own API key", async ({ page }) => {
  await signInAsDemo(page);

  // 1. Open the AI settings
  await page.goto('/settings/ai');
  await expect(page.getByRole('heading', { name: t('aiOrder.title') })).toBeVisible();
  await shot(page, 'ai-settings');

  // 2. Add and test your key
  await field(page, t('integrations.apiKeyLabel')).fill(DEMO_AI_KEY);
  await page.getByRole('button', { name: t('integrations.testKey'), exact: true }).click();
  await expect(page.getByText(t('integrations.testKeySuccess'))).toBeVisible();
  const addKey = page.getByRole('button', { name: t('integrations.addKey') });
  await addKey.scrollIntoViewIfNeeded();
  await shot(page, 'add-key');
  await addKey.click();

  // 3. Set a monthly limit
  const row = page.getByTestId('llm-provider-row-openrouter');
  await row.getByRole('button', { name: t('integrations.keyActions') }).click();
  await page.getByRole('menuitem', { name: t('integrations.setLimit') }).click();
  await row.getByRole('button', { name: '1,000,000' }).click();
  await row.scrollIntoViewIfNeeded();
  await shot(page, 'monthly-limit');
  await row.getByRole('button', { name: t('integrations.saveLimit') }).click();
  await expect(row.getByRole('progressbar')).toBeVisible();

  // 4. Use it: check how well a resume matches a job
  await page.goto('/applications/board');
  await page.getByText('TechCorp').first().click();
  await expect(page).toHaveURL(/\/applications\/[^/]+$/);
  const sections = page.getByRole('navigation', { name: t('applicationDetail.sectionNavAria') });
  await sections.getByRole('button', { name: /^resumes/i }).click();
  await page.getByRole('button', { name: /some overlap/i }).click();
  const dialog = page.getByRole('dialog', { name: t('resumeMatch.resumeMatchTitle') });
  await dialog.getByRole('button', { name: t('resumeMatch.regenerate') }).click();
  await expect(dialog.getByText(t('resumeMatch.missingKeywords'))).toBeVisible();
  await expect(dialog.getByText('Automated testing')).toBeVisible();
  // The time of the check is the server's real clock, so it is left out of the image.
  await dialog.getByText(/^Generated /).evaluate((el) => (el.style.visibility = 'hidden'));
  await shot(page, 'resume-match');

  // A resume never checked before: Generate match opens the result by itself.
  // The seeded one with no match is empty, so write a line in it first.
  await page.goto('/applications/board');
  await page.getByText('Cloudflare').first().click();
  await expect(page).toHaveURL(/\/applications\/[^/]+$/);
  const applicationUrl = page.url();
  await sections.getByRole('button', { name: /^resumes/i }).click();
  await page.getByText('Resume (draft)').click();
  await expect(page).toHaveURL(/\/documents\//);
  await page
    .locator('[contenteditable="true"]')
    .fill('Built services with Node.js and PostgreSQL.');
  const saveStatus = page.getByTestId('save-status');
  await expect(saveStatus).toHaveAttribute('data-state', 'dirty');
  await expect(saveStatus).toHaveAttribute('data-state', 'saved');
  await page.goto(applicationUrl);
  await sections.getByRole('button', { name: /^resumes/i }).click();
  await page.getByRole('button', { name: t('resumeMatch.generate') }).click();
  await expect(dialog.getByText(t('resumeMatch.missingKeywords'))).toBeVisible();
});
