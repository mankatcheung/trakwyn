import { describe, it, expect, vi } from 'vitest';
import { CoalescingCache } from '#src/infrastructure/cache/CoalescingCache.js';
import { RedisCache } from '#src/infrastructure/cache/RedisCache.js';
import type { ICache } from '#src/infrastructure/cache/ICache.js';
import type { IRedisClient } from '#src/infrastructure/cache/IRedisClient.js';
import { makeFakeMetrics } from '#src/__tests__/helpers/fakeMetrics.js';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** An inner cache that never has a hit: every call it receives runs `fetch`. */
function makeInner() {
  const getOrSet = vi.fn((_key: string, fetch: () => Promise<unknown>) => fetch());
  const remove = vi.fn(async (_key: string) => {});
  const removeByPrefix = vi.fn(async (_prefix: string) => {});
  const inner: ICache = {
    getOrSet: getOrSet as ICache['getOrSet'],
    delete: remove,
    deleteByPrefix: removeByPrefix,
  };
  return { inner, getOrSet, remove, removeByPrefix };
}

function makeCache() {
  const stub = makeInner();
  return { cache: new CoalescingCache({ inner: stub.inner }), ...stub };
}

describe('CoalescingCache', () => {
  it('shares one inner call between concurrent calls for the same key', async () => {
    const { cache, getOrSet } = makeCache();
    const shared = deferred<string>();
    const fetches = [1, 2, 3].map(() => vi.fn(() => shared.promise));

    const calls = fetches.map((fetch) => cache.getOrSet('key', fetch));
    shared.resolve('value');

    await expect(Promise.all(calls)).resolves.toEqual(['value', 'value', 'value']);
    expect(getOrSet).toHaveBeenCalledTimes(1);
    expect(fetches[1]).not.toHaveBeenCalled();
    expect(fetches[2]).not.toHaveBeenCalled();
  });

  it('passes the TTL and stampede budget to the inner cache', async () => {
    const { cache, getOrSet } = makeCache();
    const fetch = async () => 'value';
    const stampede = { lockTtlMs: 5, maxWaitMs: 6 };

    await cache.getOrSet('key', fetch, 1_000, stampede);

    expect(getOrSet).toHaveBeenCalledWith('key', fetch, 1_000, stampede);
  });

  it('does not coalesce different keys', async () => {
    const { cache, getOrSet } = makeCache();

    await expect(
      Promise.all([cache.getOrSet('a', async () => 'A'), cache.getOrSet('b', async () => 'B')]),
    ).resolves.toEqual(['A', 'B']);
    expect(getOrSet).toHaveBeenCalledTimes(2);
  });

  it('asks the inner cache again once a call has succeeded', async () => {
    const { cache, getOrSet } = makeCache();

    await cache.getOrSet('key', async () => 'first');
    const second = await cache.getOrSet('key', async () => 'second');

    expect(second).toBe('second');
    expect(getOrSet).toHaveBeenCalledTimes(2);
  });

  it('asks the inner cache again once a call has failed', async () => {
    const { cache, getOrSet } = makeCache();

    await expect(
      cache.getOrSet('key', async () => Promise.reject(new Error('down'))),
    ).rejects.toThrow('down');

    await expect(cache.getOrSet('key', async () => 'value')).resolves.toBe('value');
    expect(getOrSet).toHaveBeenCalledTimes(2);
  });

  it('gives the starter its own error and lets a joiner run its own fetch', async () => {
    const { cache, getOrSet } = makeCache();
    const shared = deferred<string>();
    const error = new Error('starter key rejected');
    const joinerFetch = vi.fn(async () => 'joiner value');

    const starter = cache.getOrSet('key', () => shared.promise);
    const joiner = cache.getOrSet('key', joinerFetch, 1_000, { maxWaitMs: 6 });
    shared.reject(error);

    await expect(starter).rejects.toBe(error);
    await expect(joiner).resolves.toBe('joiner value');
    expect(joinerFetch).toHaveBeenCalledTimes(1);
    expect(getOrSet).toHaveBeenLastCalledWith('key', joinerFetch, 1_000, { maxWaitMs: 6 });
  });

  it('gives a joiner the error of its own fetch when that fails too', async () => {
    const { cache } = makeCache();
    const shared = deferred<string>();
    const joinerError = new Error('joiner failed');
    const joinerFetch = vi.fn(async () => Promise.reject(joinerError));

    const starter = cache.getOrSet('key', () => shared.promise);
    const joiner = cache.getOrSet('key', joinerFetch);
    shared.reject(new Error('starter failed'));

    await expect(starter).rejects.toThrow('starter failed');
    await expect(joiner).rejects.toBe(joinerError);
    expect(joinerFetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['delete', (cache: ICache) => cache.delete('user:1')],
    ['deleteByPrefix', (cache: ICache) => cache.deleteByPrefix('user:')],
  ])('does not join a fetch that started before %s', async (_name, evict) => {
    const { cache, getOrSet } = makeCache();
    const stale = deferred<string>();

    const before = cache.getOrSet('user:1', () => stale.promise);
    await evict(cache);
    const after = cache.getOrSet('user:1', async () => 'fresh');
    stale.resolve('stale');

    await expect(after).resolves.toBe('fresh');
    await expect(before).resolves.toBe('stale');
    expect(getOrSet).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['delete', 'remove', (cache: ICache) => cache.delete('user:1')],
    ['deleteByPrefix', 'removeByPrefix', (cache: ICache) => cache.deleteByPrefix('user:')],
  ] as const)(
    'does not join a fetch that started while %s was still running',
    async (_name, method, evict) => {
      const stub = makeCache();
      const evicted = deferred<void>();
      stub[method].mockReturnValueOnce(evicted.promise);
      const stale = deferred<string>();

      const eviction = evict(stub.cache);
      const during = stub.cache.getOrSet('user:1', () => stale.promise);
      evicted.resolve();
      await eviction;
      const after = stub.cache.getOrSet('user:1', async () => 'fresh');
      stale.resolve('stale');

      await expect(after).resolves.toBe('fresh');
      await expect(during).resolves.toBe('stale');
    },
  );

  it('keeps the newer entry when an evicted fetch settles', async () => {
    const { cache, getOrSet } = makeCache();
    const stale = deferred<string>();
    const fresh = deferred<string>();

    const before = cache.getOrSet('key', () => stale.promise);
    await cache.delete('key');
    const after = cache.getOrSet('key', () => fresh.promise);
    stale.resolve('stale');
    await before;
    const joiner = cache.getOrSet('key', async () => 'not run');
    fresh.resolve('fresh');

    await expect(Promise.all([after, joiner])).resolves.toEqual(['fresh', 'fresh']);
    expect(getOrSet).toHaveBeenCalledTimes(2);
  });

  it('leaves entries outside the evicted key or prefix in progress', async () => {
    const { cache, getOrSet } = makeCache();
    const shared = deferred<string>();

    const first = cache.getOrSet('note:1', () => shared.promise);
    await cache.delete('user:1');
    await cache.deleteByPrefix('user:');
    const second = cache.getOrSet('note:1', async () => 'not run');
    shared.resolve('value');

    await expect(Promise.all([first, second])).resolves.toEqual(['value', 'value']);
    expect(getOrSet).toHaveBeenCalledTimes(1);
  });

  it('forwards evictions to the inner cache', async () => {
    const { cache, remove, removeByPrefix } = makeCache();

    await cache.delete('user:1');
    await cache.deleteByPrefix('user:');

    expect(remove).toHaveBeenCalledWith('user:1');
    expect(removeByPrefix).toHaveBeenCalledWith('user:');
  });

  it('fetches once for concurrent misses while Redis is failing', async () => {
    const down = async (): Promise<never> => {
      throw new Error('Redis unavailable');
    };
    const redis: IRedisClient = {
      get: down,
      set: down,
      eval: down,
      incr: down,
      del: down,
      scan: down,
    };
    const cache = new CoalescingCache({
      inner: new RedisCache({
        redis,
        metrics: makeFakeMetrics(),
        logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      }),
    });
    const fetch = vi.fn(async () => 'value');

    const values = await Promise.all(Array.from({ length: 5 }, () => cache.getOrSet('key', fetch)));

    expect(values).toEqual(Array(5).fill('value'));
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
