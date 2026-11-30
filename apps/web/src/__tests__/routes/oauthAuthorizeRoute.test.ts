import { describe, it, expect, vi } from 'vitest';

vi.mock('../../features/auth/pages/McpAuthorizePage', () => ({ McpAuthorizePage: () => null }));

type Options = { validateSearch: { parse: (input: unknown) => Record<string, unknown> } };

async function loadOptions(): Promise<Options> {
  const mod = await import('#/routes/oauth/authorize');
  return (mod.Route as unknown as { options: Options }).options;
}

describe('/oauth/authorize route', () => {
  it('lets an incomplete request through instead of throwing a route error', async () => {
    const { validateSearch } = await loadOptions();

    // A bookmark or crawler hitting the bare URL used to throw a ZodError here.
    expect(() => validateSearch.parse({})).not.toThrow();
    expect(validateSearch.parse({ client_id: 42, response_type: ['x'] })).toMatchObject({
      client_id: undefined,
      response_type: undefined,
    });
  });

  it('keeps every parameter of a complete request', async () => {
    const { validateSearch } = await loadOptions();
    const search = {
      client_id: 'client-1',
      redirect_uri: 'http://localhost:6274/callback',
      response_type: 'code',
      scope: 'read',
      code_challenge: 'challenge-1',
      code_challenge_method: 'S256',
      state: 'state-1',
    };

    expect(validateSearch.parse(search)).toEqual(search);
  });
});
