import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ENV, NODE_ENV } from '#src/infrastructure/config/constants.js';
import { buildTestApp, type TestApp } from './helpers/buildTestApp.js';

/**
 * JEF-749: the app Mercurius actually serves refuses introspection in
 * production, while `__typename` (the deploy smoke test) keeps working.
 */

interface GraphQLResponse {
  data?: Record<string, unknown> | null;
  errors?: Array<{ message: string }>;
}

async function post(testApp: TestApp, query: string) {
  const res = await testApp.app.inject({ method: 'POST', url: '/graphql', payload: { query } });
  return res.json<GraphQLResponse>();
}

describe('GraphQL introspection in production (JEF-749)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    vi.stubEnv(ENV.NODE_ENV, NODE_ENV.PRODUCTION);
    testApp = await buildTestApp();
  });

  afterAll(async () => {
    await testApp.cleanup();
    vi.unstubAllEnvs();
  });

  it('refuses __schema', async () => {
    const body = await post(testApp, '{ __schema { queryType { name } } }');

    expect(body.errors?.[0]?.message).toContain('introspection');
    expect(body.data ?? null).toBeNull();
  });

  it('refuses __type', async () => {
    const body = await post(testApp, '{ __type(name: "Query") { name } }');

    expect(body.errors?.[0]?.message).toContain('introspection');
  });

  it('still answers __typename', async () => {
    const body = await post(testApp, '{ __typename }');

    expect(body.errors).toBeUndefined();
    expect(body.data).toEqual({ __typename: 'Query' });
  });
});

describe('GraphQL introspection outside production', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await buildTestApp();
  });

  afterAll(async () => {
    await testApp.cleanup();
  });

  it('answers __schema, so codegen and GraphiQL keep working', async () => {
    const body = await post(testApp, '{ __schema { queryType { name } } }');

    expect(body.errors).toBeUndefined();
    expect(body.data).toEqual({ __schema: { queryType: { name: 'Query' } } });
  });
});
