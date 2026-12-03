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

// The two messages the fake provider answers with real tool calls, as it knows
// them in apps/api/src/http/routes/fakeLlmGuideReplies.ts.
const QUESTION = 'Which applications am I interviewing for?';
const CHANGE_REQUEST =
  'Add a note to my TechCorp application: ask how new engineers are onboarded.';
const NOTE = 'Ask how new engineers are onboarded.';

/** The note and the conversation this guide adds; the other guides share this database. */
async function removeWhatTheGuideAdded(page: Parameters<typeof signInAsDemo>[0]): Promise<void> {
  const { applications } = await graphqlAsDemo<{
    applications: Array<{ id: string; company: string }>;
  }>(page, `query { applications { id company } }`);
  for (const { id } of applications.filter((a) => a.company === 'TechCorp')) {
    const { notes } = await graphqlAsDemo<{ notes: Array<{ id: string; content: string }> }>(
      page,
      `query ($id: ID!) { notes(applicationId: $id) { id content } }`,
      { id },
    );
    for (const note of notes.filter((n) => n.content === NOTE)) {
      await graphqlAsDemo(page, `mutation ($id: ID!) { deleteNote(id: $id) }`, { id: note.id });
    }
  }
  const { conversations } = await graphqlAsDemo<{
    conversations: Array<{ id: string; title: string | null }>;
  }>(page, `query { conversations { id title } }`);
  for (const conversation of conversations.filter((c) => c.title === QUESTION)) {
    await graphqlAsDemo(page, `mutation ($id: ID!) { deleteConversation(id: $id) }`, {
      id: conversation.id,
    });
  }
}

test.afterEach(async ({ page }) => {
  try {
    await removeWhatTheGuideAdded(page);
  } finally {
    await removeDemoAiKey(page);
  }
});

// The steps of index.md. Each shot() is the ./<name>.webp that step shows.
test('Ask the assistant about your job search', async ({ page }) => {
  await signInAsDemo(page);
  await addDemoAiKey(page);

  // 1. Open the assistant
  await page.getByRole('link', { name: t('nav.assistant'), exact: true }).click();
  await expect(page.getByText(t('chat.emptyPrompt'))).toBeVisible();
  await expect(page.getByText(t('assistant.suggestedQuestion3'))).toBeVisible();
  await shot(page, 'assistant');

  // 2. Ask a question
  const input = page.getByPlaceholder(t('chat.inputPlaceholder'));
  const send = page.getByRole('button', { name: t('chat.send'), exact: true });
  await input.fill(QUESTION);
  await send.click();
  await expect(page.getByRole('listitem').filter({ hasText: 'TechCorp' })).toBeVisible();
  await shot(page, 'answer');

  // 3. Ask for a change
  await input.fill(CHANGE_REQUEST);
  await send.click();
  const card = page.getByTestId('chat-proposal');
  await expect(card.getByText(t('chat.proposal.heading'))).toBeVisible();
  await expect(card).toContainText(NOTE);
  await expect(card.getByRole('button', { name: t('chat.proposal.dismiss') })).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  await shot(page, 'proposal');

  // 4. Confirm it
  await card.getByRole('button', { name: t('chat.proposal.confirm') }).click();
  await expect(card.getByText(t('chat.proposal.confirmed'), { exact: true })).toBeVisible();
  await page.mouse.move(0, 0);
  await shot(page, 'confirmed');

  // 5. Check the result on the application
  await page.goto('/applications/board');
  await page.getByText('TechCorp').first().click();
  await expect(page).toHaveURL(/\/applications\/[^/]+$/);
  const sections = page.getByRole('navigation', { name: t('applicationDetail.sectionNavAria') });
  await sections
    .getByRole('button', { name: new RegExp(`^${t('applicationDetail.tabNotes')}`, 'i') })
    .click();
  const added = page.getByText(NOTE, { exact: true });
  await expect(added).toBeVisible();
  // The note's time is the server's real clock, so it is left out of the image.
  await added.evaluate((el) => {
    // The time is the last line of the note's own card, two levels above its text.
    const time = el.parentElement?.parentElement?.lastElementChild;
    if (!(time instanceof HTMLElement) || !/\d:\d\d/.test(time.textContent ?? '')) {
      throw new Error('note timestamp not found');
    }
    time.style.visibility = 'hidden';
  });
  await added.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await shot(page, 'note');
});
