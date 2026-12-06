import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { buildTestApp, type TestApp } from './helpers/buildTestApp.js';
import type { Cradle } from '#src/http/di/types.js';

const REGISTER = `mutation R($email: String!, $password: String!) { register(email: $email, password: $password) }`;
const CREATE_CONVERSATION = `mutation C { createConversation { id } }`;
const PAGE = `
  query P($conversationId: ID!, $before: String, $limit: Int) {
    chatHistoryPage(conversationId: $conversationId, before: $before, limit: $limit) {
      hasMore
      cursor
      messages { id role content proposals { id } myRating { rating } }
    }
  }
`;
const HISTORY = `query H($conversationId: ID!) { chatHistory(conversationId: $conversationId) { id } }`;

interface Page {
  chatHistoryPage: {
    hasMore: boolean;
    cursor: string | null;
    messages: Array<{ id: string; role: string; content: string }>;
  };
}
interface GraphQLResponse<T> {
  data: T | null;
  errors?: Array<{ message: string; extensions?: { code?: string } }>;
}

describe('chatHistoryPage (JEF-730)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await buildTestApp();
  });
  afterAll(async () => {
    await testApp.cleanup();
  });

  const gql = <T>(token: string, query: string, variables?: Record<string, unknown>) =>
    testApp.app
      .inject({
        method: 'POST',
        url: '/graphql',
        cookies: { trakwyn_access_token: token },
        payload: { query, variables },
      })
      .then((res) => res.json() as GraphQLResponse<T>);

  async function newUser() {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/graphql',
      payload: {
        query: REGISTER,
        variables: { email: `${randomUUID()}@example.com`, password: 'correct-horse-1' },
      },
    });
    const token = (res.cookies as Array<{ name: string; value: string }>).find(
      (c) => c.name === 'trakwyn_access_token',
    )!.value;
    const created = await gql<{ createConversation: { id: string } }>(token, CREATE_CONVERSATION);
    return { token, conversationId: created.data!.createConversation.id };
  }

  async function seed(conversationId: string, count: number) {
    const { messageRepository } = testApp.app.diContainer.cradle as unknown as Cradle;
    for (let i = 1; i <= count; i++) {
      await messageRepository.create({
        id: `${conversationId}-${String(i).padStart(3, '0')}`,
        conversationId,
        role: i % 2 === 1 ? 'user' : 'assistant',
        content: `message ${i}`,
      });
    }
  }

  it('pages back through the conversation and ends with no cursor', async () => {
    const { token, conversationId } = await newUser();
    await seed(conversationId, 5);

    const first = await gql<Page>(token, PAGE, { conversationId, limit: 2 });
    const second = await gql<Page>(token, PAGE, {
      conversationId,
      limit: 2,
      before: first.data!.chatHistoryPage.cursor,
    });
    const third = await gql<Page>(token, PAGE, {
      conversationId,
      limit: 2,
      before: second.data!.chatHistoryPage.cursor,
    });

    const texts = (p: GraphQLResponse<Page>) =>
      p.data!.chatHistoryPage.messages.map((m) => m.content);
    expect(texts(first)).toEqual(['message 4', 'message 5']);
    expect(texts(second)).toEqual(['message 2', 'message 3']);
    expect(texts(third)).toEqual(['message 1']);
    expect(first.data!.chatHistoryPage.hasMore).toBe(true);
    expect(third.data!.chatHistoryPage).toMatchObject({ hasMore: false, cursor: null });
  });

  it('returns the same messages as chatHistory, which stays for older mobile builds', async () => {
    const { token, conversationId } = await newUser();
    await seed(conversationId, 4);

    const page = await gql<Page>(token, PAGE, { conversationId });
    const all = await gql<{ chatHistory: Array<{ id: string }> }>(token, HISTORY, {
      conversationId,
    });

    expect(page.data!.chatHistoryPage.messages.map((m) => m.id)).toEqual(
      all.data!.chatHistory.map((m) => m.id),
    );
  });

  it("refuses another user's conversation and a missing one", async () => {
    const owner = await newUser();
    const other = await newUser();
    await seed(owner.conversationId, 2);

    const forbidden = await gql<Page>(other.token, PAGE, { conversationId: owner.conversationId });
    const missing = await gql<Page>(owner.token, PAGE, { conversationId: 'nope' });

    expect(forbidden.errors?.[0].extensions?.code).toBe('FORBIDDEN');
    expect(missing.errors?.[0].extensions?.code).toBe('NOT_FOUND');
  });

  it('requires a signed-in user', async () => {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/graphql',
      payload: { query: PAGE, variables: { conversationId: 'x' } },
    });

    expect((res.json() as GraphQLResponse<Page>).errors?.[0].extensions?.code).toBe('UNAUTHORIZED');
  });
});
