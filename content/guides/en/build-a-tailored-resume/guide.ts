import {
  addDemoAiKey,
  expect,
  graphqlAsDemo,
  removeDemoAiKey,
  shot,
  signInAsDemo,
  t,
  test,
} from '../../../../apps/web/e2e/guides/helpers';

let createdDraftId: string | undefined;

// The other guides share this database: they expect no key and no new resume.
test.afterEach(async ({ page }) => {
  await removeDemoAiKey(page);
  if (createdDraftId) {
    await graphqlAsDemo(page, `mutation ($id: ID!) { deleteDocumentDraft(id: $id) }`, {
      id: createdDraftId,
    });
  }
});

// The steps of index.md. Each shot() is the ./<name>.webp that step shows.
test('Build a resume tailored to a job posting', async ({ page }) => {
  await signInAsDemo(page);
  // Setting up a provider is its own guide, so the key is added behind the scenes.
  await addDemoAiKey(page);

  // 1. Check the job description
  await page.goto('/applications/board');
  await page.getByText('TechCorp').first().click();
  await expect(page).toHaveURL(/\/applications\/[^/]+$/);
  const applicationUrl = page.url();
  await expect(
    page
      .getByText(t('applicationDetail.descriptionLabel'), { exact: true })
      .filter({ visible: true }),
  ).toBeVisible();
  await shot(page, 'job-description');

  // 2. Start a new resume
  const sections = page.getByRole('navigation', { name: t('applicationDetail.sectionNavAria') });
  const openResumes = () => sections.getByRole('button', { name: /^resumes/i }).click();
  await openResumes();
  await page.getByRole('button', { name: t('documents.createNew') }).click();
  await expect(page).toHaveURL(/\/documents\//);
  createdDraftId = new URL(page.url()).pathname.split('/').at(-1);
  const helper = page.getByRole('complementary', { name: t('aiHelper.title') });
  await expect(helper.getByText(t('aiHelper.generateHelp'))).toBeVisible();
  await shot(page, 'new-resume');

  // 3. Ask the AI helper for a first draft
  await helper.getByRole('textbox').fill(t('aiHelper.resumeExample2'));
  await helper.getByRole('button', { name: t('aiHelper.generate'), exact: true }).click();
  await expect(page.getByText('Mentored 2 junior engineers.')).toBeVisible();
  // With text in the editor, the same button now improves what is there.
  await expect(
    helper.getByRole('button', { name: t('aiHelper.polish'), exact: true }),
  ).toBeVisible();
  await shot(page, 'first-draft');

  // 4. Polish it: a suggestion you can take or leave
  await helper.getByRole('button', { name: t('aiHelper.polish'), exact: true }).click();
  await expect(helper.getByText(t('aiHelper.previewTitle'))).toBeVisible();
  await expect(helper.getByRole('button', { name: t('aiHelper.replace') })).toBeVisible();
  await expect(helper.getByRole('button', { name: t('aiHelper.insertBelow') })).toBeVisible();
  await helper
    .getByRole('region', { name: t('aiHelper.previewTitle') })
    .evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await shot(page, 'polish-preview');
  await helper.getByRole('button', { name: t('aiHelper.discard') }).click();
  await expect(page.getByRole('button', { name: t('documentDraftEdit.exportPdf') })).toBeVisible();

  // 5. Check it against the job
  await page.goto(applicationUrl);
  await openResumes();
  // The older resume's saved score loads first; then only the new one offers Generate match.
  await expect(page.getByRole('button', { name: /some overlap/i })).toBeVisible();
  await page.getByRole('button', { name: t('resumeMatch.generate') }).click();
  const dialog = page.getByRole('dialog', { name: t('resumeMatch.resumeMatchTitle') });
  await expect(dialog.getByText(t('resumeMatch.missingKeywords'))).toBeVisible();
  // The time of the check is the server's real clock, so it is left out of the image.
  await dialog.getByText(/^Generated /).evaluate((el) => (el.style.visibility = 'hidden'));
  // So is the new resume's date in the list behind it, which is listed first.
  await page
    .getByText(/^Edited /)
    .first()
    .evaluate((el) => (el.style.visibility = 'hidden'));
  await shot(page, 'resume-match');
});
