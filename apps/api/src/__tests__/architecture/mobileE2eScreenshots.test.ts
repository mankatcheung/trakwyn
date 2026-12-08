import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve(__dirname, '../../../../../scripts/mobile-e2e-screenshots.mjs');
// Where Maestro 2 puts them under --debug-output.
const RUN = '.maestro/tests/2026-12-08_231142/screens';

let root: string;
let debug: string;
let dest: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'e2e-screenshots-test-'));
  debug = join(root, 'maestro');
  dest = join(root, 'dest');
  mkdirSync(dest);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function write(path: string, content: string) {
  mkdirSync(dirname(join(debug, path)), { recursive: true });
  writeFileSync(join(debug, path), content);
}

const collect = () => spawnSync('node', [SCRIPT, debug, dest], { encoding: 'utf8' });

describe('mobile-e2e-screenshots', () => {
  it('copies takeScreenshot files next to the flow and names them', () => {
    write(`${RUN}/takeScreenshot/home-before.png`, 'home');

    const result = collect();

    expect(result.status).toBe(0);
    expect(readFileSync(join(dest, 'home-before.png'), 'utf8')).toBe('home');
    expect(result.stdout).toContain(join(dest, 'home-before.png'));
  });

  it("leaves Maestro's own failure screenshots behind", () => {
    write(`${RUN}/takeScreenshot/home.png`, 'home');
    write(`${RUN}/screenshot-failed.png`, 'failure');

    collect();

    expect(existsSync(join(dest, 'screenshot-failed.png'))).toBe(false);
  });

  it('fails when the run took no screenshot', () => {
    const result = collect();

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no takeScreenshot files');
  });
});
