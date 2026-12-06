import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { buildTestApp, type TestApp } from './helpers/buildTestApp.js';

const REGISTER_MOBILE_MUTATION = `
  mutation RegisterMobile($email: String!, $password: String!) {
    registerMobile(email: $email, password: $password) { accessToken }
  }
`;

const CREATE_APPLICATION_MUTATION = `
  mutation CreateApplication($input: CreateApplicationInput!) {
    createApplication(input: $input) { id }
  }
`;

const CREATE_NOTE_MUTATION = `
  mutation CreateNote($applicationId: ID!, $content: String!) {
    createNote(applicationId: $applicationId, content: $content) { id }
  }
`;

const ACTIVITY_LOGS_QUERY = `
  query ActivityLogs($applicationId: ID!) {
    activityLogs(applicationId: $applicationId) { id createdAt }
  }
`;

const ACTIVITY_LOGS_PAGE_QUERY = `
  query ActivityLogsPage($applicationId: ID!, $cursor: String, $limit: Int) {
    activityLogsPage(applicationId: $applicationId, cursor: $cursor, limit: $limit) {
      items { id applicationId eventType createdAt }
      nextCursor
      hasNextPage
    }
  }
`;

interface GraphQLResponse<T> {
  data: T | null;
  errors?: Array<{ message: string; extensions?: { code?: string } }>;
}

interface Page {
  activityLogsPage: {
    items: Array<{ id: string; applicationId: string; eventType: string; createdAt: string }>;
    nextCursor: string | null;
    hasNextPage: boolean;
  };
}

describe('activityLogsPage integration', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await buildTestApp();
  });

  afterAll(async () => {
    await testApp.cleanup();
  });

  async function gql<T>(
    token: string | null,
    query: string,
    variables?: Record<string, unknown>,
  ): Promise<GraphQLResponse<T>> {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/graphql',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      payload: { query, variables },
    });
    return res.json() as GraphQLResponse<T>;
  }

  async function register(): Promise<string> {
    const res = await gql<{ registerMobile: { accessToken: string } }>(
      null,
      REGISTER_MOBILE_MUTATION,
      { email: `${randomUUID()}@example.com`, password: 'correct-horse-1' },
    );
    return res.data!.registerMobile.accessToken;
  }

  /** An application with `notes` notes added, each of which writes a log entry. */
  async function applicationWithLog(token: string, notes: number): Promise<string> {
    const app = await gql<{ createApplication: { id: string } }>(
      token,
      CREATE_APPLICATION_MUTATION,
      {
        input: { company: 'Acme', role: 'Engineer', status: 'applied' },
      },
    );
    const applicationId = app.data!.createApplication.id;
    for (let i = 0; i < notes; i += 1) {
      await gql(token, CREATE_NOTE_MUTATION, { applicationId, content: `note ${i}` });
    }
    return applicationId;
  }

  it('walks the whole log in small pages, newest first, with nothing repeated or skipped', async () => {
    const token = await register();
    const applicationId = await applicationWithLog(token, 7);

    const everything = await gql<{ activityLogs: Array<{ id: string; createdAt: string }> }>(
      token,
      ACTIVITY_LOGS_QUERY,
      { applicationId },
    );
    // Newest first by time, ties by id descending: the order the pages promise.
    const expected = [...everything.data!.activityLogs]
      .sort((a, b) =>
        a.createdAt === b.createdAt ? (a.id < b.id ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1,
      )
      .map((l) => l.id);
    expect(expected.length).toBeGreaterThanOrEqual(7);

    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res: GraphQLResponse<Page> = await gql<Page>(token, ACTIVITY_LOGS_PAGE_QUERY, {
        applicationId,
        cursor,
        limit: 3,
      });
      expect(res.errors).toBeUndefined();
      const page: Page['activityLogsPage'] = res.data!.activityLogsPage;
      expect(page.items.length).toBeLessThanOrEqual(3);
      expect(page.items.every((l) => l.applicationId === applicationId)).toBe(true);
      seen.push(...page.items.map((l) => l.id));
      cursor = page.nextCursor;
      expect(page.hasNextPage).toBe(cursor !== null);
      pages += 1;
    } while (cursor && pages < 20);

    expect(seen).toEqual(expected);
    expect(pages).toBe(Math.ceil(expected.length / 3));
  });

  it('returns 20 entries by default and never more than 100', async () => {
    const token = await register();
    const applicationId = await applicationWithLog(token, 25);

    const byDefault = await gql<Page>(token, ACTIVITY_LOGS_PAGE_QUERY, { applicationId });
    const huge = await gql<Page>(token, ACTIVITY_LOGS_PAGE_QUERY, { applicationId, limit: 5000 });

    expect(byDefault.data!.activityLogsPage.items).toHaveLength(20);
    expect(byDefault.data!.activityLogsPage.hasNextPage).toBe(true);
    expect(huge.data!.activityLogsPage.items.length).toBeLessThanOrEqual(100);
  });

  it("refuses an application that is not the caller's", async () => {
    const owner = await register();
    const stranger = await register();
    const applicationId = await applicationWithLog(owner, 1);

    const res = await gql<Page>(stranger, ACTIVITY_LOGS_PAGE_QUERY, { applicationId });

    expect(res.data?.activityLogsPage ?? null).toBeNull();
    expect(res.errors?.[0].extensions?.code).toBe('FORBIDDEN');
  });

  it('refuses an application that does not exist', async () => {
    const token = await register();

    const res = await gql<Page>(token, ACTIVITY_LOGS_PAGE_QUERY, { applicationId: 'no-such-app' });

    expect(res.data?.activityLogsPage ?? null).toBeNull();
    expect(res.errors?.[0].extensions?.code).toBe('NOT_FOUND');
  });

  it('refuses a caller who is not signed in', async () => {
    const res = await gql<Page>(null, ACTIVITY_LOGS_PAGE_QUERY, { applicationId: 'any' });

    expect(res.data?.activityLogsPage ?? null).toBeNull();
    expect(res.errors?.[0].extensions?.code).toBe('UNAUTHORIZED');
  });

  it("does not let one application's entry be used as a position in another's log", async () => {
    const token = await register();
    const first = await applicationWithLog(token, 2);
    const second = await applicationWithLog(token, 2);
    const firstPage = await gql<Page>(token, ACTIVITY_LOGS_PAGE_QUERY, {
      applicationId: first,
      limit: 1,
    });
    const foreignCursor = firstPage.data!.activityLogsPage.items[0].id;

    const res = await gql<Page>(token, ACTIVITY_LOGS_PAGE_QUERY, {
      applicationId: second,
      cursor: foreignCursor,
    });

    expect(res.errors).toBeUndefined();
    expect(res.data!.activityLogsPage).toEqual({ items: [], nextCursor: null, hasNextPage: false });
  });
});
