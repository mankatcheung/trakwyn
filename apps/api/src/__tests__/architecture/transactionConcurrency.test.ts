import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A transaction is one connection, and its queries must run one after another.
 * With `Promise.all` (or `allSettled`) inside the body, a failed item rolls the
 * transaction back while its siblings are still running, and their later
 * writes go out on the released connection with no transaction around them, so
 * they commit (JEF-696: a rejected bulk "star" still starred the good ids). It
 * also trips pg's "client is already executing a query" deprecation, an error
 * in pg 9. Loop with `for … of` instead.
 *
 * This finds every `runInTransaction(…)` and `transactionManager.run(…)` call
 * in `use-cases/`, takes its callback (inline, or the `const` it names) and
 * looks for a parallel await in it. It is a text scan, not a type check, so it
 * cannot follow a helper method the callback calls.
 */

const USE_CASES = join(process.cwd(), 'src', 'use-cases');

/**
 * JEF-697 removes these: the TOTP backup-code inserts. Delete an entry once
 * its file is fixed; the list only shrinks.
 */
const EXEMPT = ['user/ConfirmTotpSetupUseCase.ts', 'user/RegenerateTotpBackupCodesUseCase.ts'];

const PARALLEL = /\bPromise\.(all|allSettled)\s*\(/;
const TRANSACTION_CALL = /\brunInTransaction\s*\(|\btransactionManager\??\.run\s*\(/g;

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (entry.endsWith('.ts')) out.push(full);
  }
  return out;
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

const OPEN = new Set(['(', '[', '{']);
const CLOSE = new Set([')', ']', '}']);

/** Text from `start` up to the bracket that closes the one just before it. */
function untilClosed(source: string, start: number): string {
  let depth = 1;
  for (let i = start; i < source.length; i++) {
    if (OPEN.has(source[i]!)) depth++;
    else if (CLOSE.has(source[i]!) && --depth === 0) return source.slice(start, i);
  }
  return source.slice(start);
}

/** The `const name = …;` statement, brackets balanced, or '' when there is none. */
function constDefinition(source: string, name: string): string {
  const match = new RegExp(`\\bconst\\s+${name}\\s*=`).exec(source);
  if (!match) return '';
  let depth = 0;
  for (let i = match.index; i < source.length; i++) {
    if (OPEN.has(source[i]!)) depth++;
    else if (CLOSE.has(source[i]!)) depth--;
    else if (source[i] === ';' && depth === 0) return source.slice(match.index, i);
  }
  return source.slice(match.index);
}

/** The callback bodies passed to a transaction, inline or by name. */
function transactionBodies(rawSource: string): string[] {
  const source = stripComments(rawSource);
  return [...source.matchAll(TRANSACTION_CALL)].map((match) => {
    const args = untilClosed(source, match.index + match[0].length);
    const callback =
      args.includes(',') && match[0].startsWith('runInTransaction')
        ? args.slice(args.indexOf(',') + 1).trim()
        : args.trim();
    return /^[A-Za-z_$][\w$]*$/.test(callback) ? constDefinition(source, callback) : callback;
  });
}

/** The helper itself, whose `transactionManager.run(fn)` passes its own parameter on. */
const HELPER = 'runInTransaction.ts';

const files = sourceFiles(USE_CASES)
  .map((file) => ({ file, name: relative(USE_CASES, file).split(sep).join('/') }))
  .filter(({ name }) => name !== HELPER)
  .map(({ file, name }) => ({ name, bodies: transactionBodies(readFileSync(file, 'utf8')) }));

describe('transaction bodies run their queries one at a time', () => {
  it('flags an inline and a named parallel callback, and passes a sequential one', () => {
    const inline = `await runInTransaction(this.deps.transactionManager, async () => {
      await Promise.all(ids.map((id) => repo.create(id)));
    });`;
    const named = `const run = () => Promise.allSettled(ids.map((id) => repo.create(id)));
    return this.deps.transactionManager ? this.deps.transactionManager.run(run) : run();`;
    const sequential = `// Promise.all here would be wrong.
    await runInTransaction(tm, async () => {
      for (const id of ids) await repo.create(id);
    });
    await Promise.all(ids.map((id) => email.send(id)));`;

    expect(transactionBodies(inline).some((b) => PARALLEL.test(b))).toBe(true);
    expect(transactionBodies(named).some((b) => PARALLEL.test(b))).toBe(true);
    expect(transactionBodies(sequential).some((b) => PARALLEL.test(b))).toBe(false);
  });

  it('found a realistic number of transaction bodies', () => {
    const bodies = files.flatMap((file) => file.bodies);
    expect(bodies.length).toBeGreaterThan(20);
    expect(bodies.every((body) => body.length > 0)).toBe(true);
  });

  it('no use case awaits in parallel inside a transaction', () => {
    const offenders = files
      .filter((file) => !EXEMPT.includes(file.name))
      .filter((file) => file.bodies.some((body) => PARALLEL.test(body)))
      .map((file) => file.name);

    expect(offenders).toEqual([]);
  });
});
