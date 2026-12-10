import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildTestApp, type TestApp } from './helpers/buildTestApp.js';
import type { Cradle } from '#src/http/di/types.js';

const REGISTER_MOBILE = `
  mutation RegisterMobile($email: String!, $password: String!) {
    registerMobile(email: $email, password: $password) { accessToken }
  }
`;

const ME_ROLE_QUERY = `
  query MeRole {
    me { id email role }
  }
`;

const ADMIN_USERS_QUERY = `
  query AdminUsers($cursor: String, $limit: Int) {
    adminUsers(cursor: $cursor, limit: $limit) {
      items { id email name createdAt }
      nextCursor
      hasNextPage
      totalCount
    }
  }
`;

interface GraphQLResponse<T> {
  data: T | null;
  errors?: Array<{ message: string; extensions?: { code?: string } }>;
}

describe('adminUsers GraphQL integration', () => {
  let testApp: TestApp;
  let adminToken: string;
  let userToken: string;

  async function gql<T>(
    query: string,
    variables?: Record<string, unknown>,
    token?: string,
  ): Promise<GraphQLResponse<T>> {
    const res = await testApp.app.inject({
      method: 'POST',
      url: '/graphql',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      payload: { query, variables },
    });
    return res.json() as GraphQLResponse<T>;
  }

  beforeAll(async () => {
    testApp = await buildTestApp();

    const adminRes = await gql<{ registerMobile: { accessToken: string } }>(REGISTER_MOBILE, {
      email: 'admin@example.com',
      password: 'Password123!',
    });
    adminToken = adminRes.data!.registerMobile.accessToken;

    const userRes = await gql<{ registerMobile: { accessToken: string } }>(REGISTER_MOBILE, {
      email: 'regular@example.com',
      password: 'Password123!',
    });
    userToken = userRes.data!.registerMobile.accessToken;

    // Promote admin@example.com and set display names via repository
    const cradle = testApp.app.diContainer.cradle as unknown as Cradle;
    const adminUser = await cradle.userRepository.findByEmail('admin@example.com');
    await cradle.userRepository.update(adminUser!.id, { role: 'admin', name: 'Admin User' });
    const regularUser = await cradle.userRepository.findByEmail('regular@example.com');
    await cradle.userRepository.update(regularUser!.id, { name: 'Regular User' });
  });

  afterAll(async () => {
    await testApp.cleanup();
  });

  it('rejects unauthenticated callers with UNAUTHORIZED', async () => {
    const res = await gql(ADMIN_USERS_QUERY);
    expect(res.errors?.[0]?.extensions?.code).toBe('UNAUTHORIZED');
  });

  it('rejects authenticated non-admin callers with FORBIDDEN', async () => {
    const res = await gql(ADMIN_USERS_QUERY, undefined, userToken);
    expect(res.errors?.[0]?.extensions?.code).toBe('FORBIDDEN');
  });

  it('rejects API tokens belonging to an admin with FORBIDDEN', async () => {
    const createRes = await gql<{ createApiToken: { token: string } }>(
      `mutation CreateApiToken { createApiToken(name: "cli", scope: full) { token } }`,
      undefined,
      adminToken,
    );
    const apiToken = createRes.data!.createApiToken.token;
    const res = await gql(ADMIN_USERS_QUERY, undefined, apiToken);
    expect(res.errors?.[0]?.extensions?.code).toBe('FORBIDDEN');
  });

  it('exposes role on me', async () => {
    const adminMe = await gql<{ me: { role: string } }>(ME_ROLE_QUERY, undefined, adminToken);
    expect(adminMe.data?.me.role).toBe('admin');

    const userMe = await gql<{ me: { role: string } }>(ME_ROLE_QUERY, undefined, userToken);
    expect(userMe.data?.me.role).toBe('user');
  });

  it('returns paginated registered users for an admin session', async () => {
    const page1 = await gql<{
      adminUsers: {
        items: Array<{ id: string; email: string; name: string | null; createdAt: string }>;
        nextCursor: string | null;
        hasNextPage: boolean;
        totalCount: number;
      };
    }>(ADMIN_USERS_QUERY, { limit: 1 }, adminToken);

    expect(page1.errors).toBeUndefined();
    expect(page1.data?.adminUsers.totalCount).toBe(2);
    expect(page1.data?.adminUsers.items).toHaveLength(1);
    expect(page1.data?.adminUsers.hasNextPage).toBe(true);
    expect(page1.data?.adminUsers.nextCursor).toBeTruthy();

    const page2 = await gql<{
      adminUsers: {
        items: Array<{ id: string; email: string; name: string | null; createdAt: string }>;
        nextCursor: string | null;
        hasNextPage: boolean;
        totalCount: number;
      };
    }>(ADMIN_USERS_QUERY, { cursor: page1.data!.adminUsers.nextCursor, limit: 1 }, adminToken);

    expect(page2.errors).toBeUndefined();
    expect(page2.data?.adminUsers.items).toHaveLength(1);
    expect(page2.data?.adminUsers.hasNextPage).toBe(false);
    expect(page2.data?.adminUsers.nextCursor).toBeNull();

    const emails = [page1.data!.adminUsers.items[0].email, page2.data!.adminUsers.items[0].email];
    expect(emails.sort()).toEqual(['admin@example.com', 'regular@example.com']);
  });
});
