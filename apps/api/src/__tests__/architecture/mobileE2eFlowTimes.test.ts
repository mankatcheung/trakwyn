import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const SCRIPT = resolve(__dirname, '../../../../../scripts/mobile-e2e-flow-times.mjs');
const ROOT = mkdtempSync(join(tmpdir(), 'e2e-flow-times-'));

afterAll(() => rmSync(ROOT, { recursive: true, force: true }));

function command(timestamp: number, duration: number, status = 'COMPLETED', depth = 0) {
  return { command: {}, metadata: { status, timestamp, duration, depth } };
}

/** The layout `maestro test --debug-output <dir>` writes. */
function writeFlow(dir: string, flow: string, commands: unknown[]) {
  const target = join(dir, '.maestro/tests/2026-01-01_000000', flow);
  mkdirSync(target, { recursive: true });
  writeFileSync(join(target, 'commands.json'), JSON.stringify(commands));
}

const run = (dir: string) => spawnSync('node', [SCRIPT, dir], { encoding: 'utf8' });

describe('mobile e2e flow times', () => {
  it('lists each flow in the order it ran, from first command start to last command end', () => {
    const dir = join(ROOT, 'ordered');
    writeFlow(dir, '01-sign-in', [command(100_000, 1_000), command(160_000, 5_000)]);
    // Ran first despite sorting second; a failure inside a retry that then
    // passed (depth > 0) does not fail the flow.
    writeFlow(dir, '02-register', [command(10_000, 2_000), command(12_000, 6_000, 'FAILED', 1)]);

    const lines = run(dir).stdout.trimEnd().split('\n');

    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^\s+8s\s+passed\s+02-register$/);
    expect(lines[1]).toMatch(/^\s+1m 05s\s+passed\s+01-sign-in$/);
  });

  it('marks a flow with a failed top-level command as failed', () => {
    const dir = join(ROOT, 'failed');
    writeFlow(dir, '04-notes', [command(1_000, 1_000), command(2_000, 20_000, 'FAILED')]);

    expect(run(dir).stdout).toMatch(/21s\s+failed\s+04-notes/);
  });

  it('does not call a flow that was cut off passed, or time it', () => {
    const dir = join(ROOT, 'cut-off');
    writeFlow(dir, '05-board', [command(1, 1_000), command(1_001, 0, 'RUNNING')]);

    expect(run(dir).stdout).toMatch(/\?\s+unfinished\s+05-board/);
  });

  it('says so, without failing the run, when there is nothing to read', () => {
    const result = run(join(ROOT, 'missing'));

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('no flow timings');
  });
});
