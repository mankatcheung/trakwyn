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

let applicationId: string | undefined;

// The other guides share this database: they expect no key and the seeded rounds only.
test.afterEach(async ({ page }) => {
  await removeDemoAiKey(page);
  if (!applicationId) return;
  const { interviewRounds } = await graphqlAsDemo<{
    interviewRounds: Array<{ id: string; type: string }>;
  }>(page, `query ($id: ID!) { interviewRounds(applicationId: $id) { id type } }`, {
    id: applicationId,
  });
  for (const round of interviewRounds) {
    if (round.type === 'onsite') {
      await graphqlAsDemo(page, `mutation ($id: ID!) { deleteInterviewRound(id: $id) }`, {
        id: round.id,
      });
      continue;
    }
    const { interviewQuestions } = await graphqlAsDemo<{
      interviewQuestions: Array<{ id: string }>;
    }>(page, `query ($id: ID!) { interviewQuestions(interviewRoundId: $id) { id } }`, {
      id: round.id,
    });
    for (const question of interviewQuestions) {
      await graphqlAsDemo(page, `mutation ($id: ID!) { deleteInterviewQuestion(id: $id) }`, {
        id: question.id,
      });
    }
  }
});

// The steps of index.md. Each shot() is the ./<name>.webp that step shows.
test('Prepare for an interview with your notes and contacts', async ({ page }) => {
  await signInAsDemo(page);

  // 1. Check what is coming up
  await page.goto('/applications/board');
  await page.getByText('TechCorp').first().click();
  await expect(page).toHaveURL(/\/applications\/[^/]+$/);
  applicationId = new URL(page.url()).pathname.split('/').at(-1);
  const sections = page.getByRole('navigation', { name: t('applicationDetail.sectionNavAria') });
  const openSection = (key: string) =>
    sections.getByRole('button', { name: new RegExp(`^${t(key)}`, 'i') }).click();
  await openSection('applicationDetail.tabInterviews');
  await expect(page.getByText('David Park')).toBeVisible();
  await shot(page, 'interview-rounds');

  // 2. Add the next round and put it in your calendar
  await page.getByRole('button', { name: t('interviews.addInterviewRound') }).click();
  await page.locator('select[name="type"]').selectOption('onsite');
  await page.locator('input[name="scheduledAt"]').fill('2026-11-18T14:00');
  await page.locator('input[name="interviewerName"]').fill('Carol Wu');
  await shot(page, 'add-round');
  await page.getByRole('button', { name: t('common.save'), exact: true }).click();
  await expect(page.getByText('Carol Wu')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: t('interviews.exportToCalendar') }).click();
  expect((await download).suggestedFilename()).toMatch(/\.ics$/);

  // 3. Write down what you were asked last time
  // The question goes on the phone round, which is listed first; make sure of it.
  await expect(page.getByText(/^with /).first()).toHaveText('with Bob Martinez');
  await page
    .getByRole('button', { name: t('interviews.noQuestionsYet') })
    .first()
    .click();
  await page.getByRole('button', { name: t('interviews.addQuestion'), exact: true }).click();
  await page
    .getByLabel(t('interviews.questionLabel'), { exact: true })
    .fill('Tell me about a project you are proud of.');
  await page
    .getByLabel(new RegExp(`^${t('interviews.responseLabel')}`))
    .fill('The move from class components to React hooks on the main dashboard.');
  await page.getByRole('button', { name: t('common.save'), exact: true }).click();
  await expect(page.getByRole('article')).toBeVisible();
  await page
    .getByRole('heading', { name: t('interviews.questionsHeading') })
    .evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await shot(page, 'questions');

  // 4. Re-read who you will meet, and your notes
  await openSection('applicationDetail.tabContacts');
  await expect(page.getByText('Carol Wu', { exact: true })).toBeVisible();
  // The rounds are still on screen while the section changes.
  await expect(page.getByText('with David Park')).toBeHidden();
  // No hover highlight left on the section menu in the image.
  await page.mouse.move(0, 0);
  await shot(page, 'contacts');
  await openSection('applicationDetail.tabNotes');
  await expect(page.getByText(/review system design/i)).toBeVisible();
  await page.mouse.move(0, 0);
  await shot(page, 'notes');

  // 5. Get a company briefing
  await addDemoAiKey(page);
  await page.reload();
  await openSection('applicationDetail.tabCompanyBriefing');
  await page.getByRole('button', { name: t('companyBriefing.generateBriefing') }).click();
  await expect(page.getByText(t('companyBriefing.disclaimer'))).toBeVisible();
  // The time of the briefing is the server's real clock, so it is left out of the image.
  await page.getByText(/^Generated /).evaluate((el) => (el.style.visibility = 'hidden'));
  const title = page.getByRole('heading', { name: t('companyBriefing.title'), exact: true });
  await title.evaluate((el) => el.scrollIntoView());
  await shot(page, 'company-briefing');
});
