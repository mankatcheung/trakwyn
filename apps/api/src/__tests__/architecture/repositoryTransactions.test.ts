import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A repository that talks to its own `db` instead of `getClient(db)` never
 * joins the transaction a use case opened with `ITransactionManager.run`, so
 * its writes survive a rollback of everything around them (JEF-427:
 * `DrizzlePushSubscriptionRepository` did exactly that). Every concrete
 * repository must therefore resolve its client through `getClient`.
 */
const REPOSITORIES_DIR = path.resolve(import.meta.dirname, '../../infrastructure/db/repositories');

const concreteRepositories = readdirSync(REPOSITORIES_DIR).filter((file) =>
  /^Drizzle.*Repository\.ts$/.test(file),
);

const cachedRepositories = readdirSync(REPOSITORIES_DIR).filter((file) =>
  /^Cached.*Repository\.ts$/.test(file),
);

const EVICTION = /\bcache\.(?:delete|deleteByPrefix)\(/g;

/** Source ranges of every `runAfterCommit(...)` call, matched by bracket depth. */
function runAfterCommitSpans(source: string): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  for (const match of source.matchAll(/\brunAfterCommit\(/g)) {
    const start = match.index + match[0].length;
    let depth = 1;
    let end = start;
    while (end < source.length && depth > 0) {
      if (source[end] === '(') depth++;
      else if (source[end] === ')') depth--;
      end++;
    }
    spans.push([start, end]);
  }
  return spans;
}

/** 1-based line numbers of evictions that run straight away instead of after commit. */
function evictionsOutsideRunAfterCommit(source: string): number[] {
  const spans = runAfterCommitSpans(source);
  return [...source.matchAll(EVICTION)]
    .filter(({ index }) => !spans.some(([start, end]) => index >= start && index < end))
    .map(({ index }) => source.slice(0, index).split('\n').length);
}

describe('repository transaction participation', () => {
  it('finds the repositories it is meant to guard', () => {
    expect(concreteRepositories.length).toBeGreaterThan(30);
  });

  it.each(concreteRepositories)('%s resolves its client through getClient', (file) => {
    const source = readFileSync(path.join(REPOSITORIES_DIR, file), 'utf8');
    expect(source).toMatch(/\bgetClient\(/);
  });
});

/**
 * A cache entry dropped while the transaction is still open can be read again,
 * and re-cached from the row as it was before, for the whole TTL (JEF-694,
 * JEF-699). Every eviction in a `Cached*Repository` therefore goes through
 * `runAfterCommit`, which waits for the commit and skips a rollback.
 */
describe('cache eviction after commit', () => {
  it('finds the decorators it is meant to guard', () => {
    expect(cachedRepositories.length).toBeGreaterThanOrEqual(14);
  });

  it('flags an eviction outside runAfterCommit', () => {
    const source = [
      'await this.cache.delete(a);',
      'await runAfterCommit(async () => {',
      '  await this.cache.deleteByPrefix(f(b));',
      '});',
    ].join('\n');
    expect(evictionsOutsideRunAfterCommit(source)).toEqual([1]);
  });

  it.each(cachedRepositories)('%s evicts only inside runAfterCommit', (file) => {
    const source = readFileSync(path.join(REPOSITORIES_DIR, file), 'utf8');
    expect(evictionsOutsideRunAfterCommit(source)).toEqual([]);
  });
});
