import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Agent } from 'undici';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createOutboundDispatcher,
  createPinnedLookup,
  outboundDispatcher,
  outboundFetch,
  pinnedFetchInit,
  PrivateAddressError,
  type DnsResolve,
} from '#src/infrastructure/net/pinnedDispatcher.js';

const answering =
  (...addresses: string[]): DnsResolve =>
  (_hostname, _options, callback) =>
    callback(
      null,
      addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })),
    );

const lookupOnce = (
  resolve: DnsResolve,
  options: { all?: boolean } = {},
): Promise<{ error: Error | null; result: unknown }> =>
  new Promise((done) => {
    createPinnedLookup(resolve)('example.com', options, ((
      error: Error | null,
      ...result: unknown[]
    ) => done({ error, result: result.length === 1 ? result[0] : result })) as never);
  });

describe('createPinnedLookup', () => {
  it('hands back a public address as a single answer', async () => {
    const { error, result } = await lookupOnce(answering('93.184.216.34'));
    expect(error).toBeNull();
    expect(result).toEqual(['93.184.216.34', 4]);
  });

  it('hands back every address when the caller asked for all of them', async () => {
    const { error, result } = await lookupOnce(answering('93.184.216.34', '2606:4700::1111'), {
      all: true,
    });
    expect(error).toBeNull();
    expect(result).toEqual([
      { address: '93.184.216.34', family: 4 },
      { address: '2606:4700::1111', family: 6 },
    ]);
  });

  it.each([['127.0.0.1'], ['169.254.169.254'], ['::ffff:7f00:1'], ['fe90::1']])(
    'refuses a name that resolves to %s at connect time',
    async (address) => {
      const { error } = await lookupOnce(answering(address));
      expect(error).toBeInstanceOf(PrivateAddressError);
    },
  );

  it('refuses the whole answer when only one address is private', async () => {
    const { error } = await lookupOnce(answering('93.184.216.34', '10.0.0.1'), { all: true });
    expect(error).toBeInstanceOf(PrivateAddressError);
  });

  it('fails closed on an empty answer, and passes a resolver error through', async () => {
    expect((await lookupOnce(answering())).error).toBeInstanceOf(PrivateAddressError);
    const failing: DnsResolve = (_h, _o, callback) =>
      callback(Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' }), []);
    expect((await lookupOnce(failing)).error?.message).toBe('ENOTFOUND');
  });
});

/** The error, or one of its `cause`s, that has this name. */
const causeNamed = (err: unknown, name: string): unknown => {
  for (let e = err; e instanceof Error; e = (e as { cause?: unknown }).cause) {
    if (e.name === name) return e;
  }
  return undefined;
};

describe('a fetch through the pinned agent', () => {
  let server: Server | undefined;
  const hit = vi.fn();

  afterEach(async () => {
    await new Promise<void>((done) => (server ? server.close(() => done()) : done()));
    server = undefined;
    hit.mockReset();
  });

  async function listen(): Promise<number> {
    server = createServer((_req, res) => {
      hit();
      res.end('internal');
    });
    await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
    return (server.address() as AddressInfo).port;
  }

  it('is refused when a public-looking name rebinds to loopback, and never reaches the server', async () => {
    const port = await listen();
    const dispatcher = new Agent({
      connect: { lookup: createPinnedLookup(answering('127.0.0.1')) },
    });

    // `rebind.example.test` passed the policy check when it resolved to a
    // public address; by the time `fetch` connects it answers 127.0.0.1.
    const err = await outboundFetch(`http://rebind.example.test:${port}/`, {
      dispatcher,
    } as RequestInit).catch((e: unknown) => e);

    expect(causeNamed(err, 'PrivateAddressError')).toBeInstanceOf(PrivateAddressError);
    expect(hit).not.toHaveBeenCalled();
    await dispatcher.close();
  });

  it('completes a request through the same agent and fetch when the address is allowed', async () => {
    // The production lookup with the address rule opened up, so the agent,
    // the pinned lookup and undici's fetch are exercised end to end locally.
    const port = await listen();
    const dispatcher = new Agent({
      connect: { lookup: createPinnedLookup(answering('127.0.0.1'), () => true) },
    });

    const res = await outboundFetch(`http://pinned.example.test:${port}/`, {
      dispatcher,
    } as RequestInit);

    expect(res.status).toBe(200);
    expect(await res.text()).toBe('internal');
    expect(hit).toHaveBeenCalledTimes(1);
    await dispatcher.close();
  });
});

describe('outboundFetch without a dispatcher', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is the global fetch, looked up per call', async () => {
    const stub = vi.fn().mockResolvedValue(new Response('ok'));
    vi.stubGlobal('fetch', stub);

    await outboundFetch('https://example.com/', { method: 'GET' });

    expect(stub).toHaveBeenCalledWith('https://example.com/', { method: 'GET' });
  });
});

describe('createOutboundDispatcher', () => {
  it('builds the pinned agent when strict, and nothing otherwise', async () => {
    const strict = createOutboundDispatcher(true);
    expect(strict).toBeInstanceOf(Agent);
    expect(createOutboundDispatcher(false)).toBeUndefined();
    await strict?.close();
  });
});

describe('outboundDispatcher', () => {
  it('is absent when the policy is not strict, so dev and CI can reach a local provider', () => {
    // Vitest runs with NODE_ENV=test and no OUTBOUND_URL_POLICY.
    expect(outboundDispatcher()).toBeUndefined();
    expect(pinnedFetchInit()).toEqual({});
  });
});
