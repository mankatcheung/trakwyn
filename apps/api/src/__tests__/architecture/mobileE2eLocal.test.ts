import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const SCRIPT = resolve(__dirname, '../../../../../scripts/mobile-e2e-local.sh');
// Outside any repository, so each platform's run stops at its first check:
// no API, simulator or emulator is ever started.
const OUTSIDE_REPO = mkdtempSync(join(tmpdir(), 'e2e-local-test-'));

afterAll(() => rmSync(OUTSIDE_REPO, { recursive: true, force: true }));

function run(...args: string[]) {
  return spawnSync('bash', [SCRIPT, ...args], {
    cwd: OUTSIDE_REPO,
    encoding: 'utf8',
    env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
  });
}

describe('pnpm e2e:local --flow', () => {
  const flow = join(OUTSIDE_REPO, 'screenshots.yaml');
  writeFileSync(flow, 'appId: com.trakwyn.app\n---\n- takeScreenshot: home\n');

  it('accepts a flow file and goes on to the usual checks', () => {
    const result = run('ios', '--flow', flow);

    expect(result.stderr).toContain('run this from inside the repository');
  });

  it('takes a path relative to where it is run', () => {
    const result = run('ios', '--flow', 'screenshots.yaml');

    expect(result.stderr).toContain('run this from inside the repository');
  });

  it.each([
    ['a flow number', ['04']],
    ['--smoke', ['--smoke']],
  ])('refuses %s, which picks from the committed flows', (_name, extra) => {
    const result = run('ios', '--flow', flow, ...extra);

    expect(result.status).toBe(2);
    expect(result.stderr).toContain('--flow cannot be combined with flow numbers or --smoke');
  });

  it('needs a value', () => {
    const result = run('ios', '--flow');

    expect(result.status).toBe(2);
    expect(result.stderr).toContain('--flow needs a value');
  });

  it('fails before starting anything when the file does not exist', () => {
    const result = run('ios', '--flow', join(OUTSIDE_REPO, 'missing.yaml'));

    expect(result.status).toBe(2);
    expect(result.stderr).toContain('no flow file at');
  });

  it('is listed in --help', () => {
    expect(run('--help').stdout).toContain('--flow PATH');
  });
});

describe('pnpm e2e:local all', () => {
  it('runs Android even when iOS fails, then reports both and fails', () => {
    const result = run('all', '--smoke', '04');

    expect(result.status).toBe(1);
    expect(result.stderr.match(/run this from inside the repository/g)).toHaveLength(2);
    expect(result.stdout).toMatch(/ios: failed[\s\S]*android: failed/);
  });

  it('refuses --device, which can only name one platform', () => {
    const result = run('all', '--device', 'emulator-5554');

    expect(result.status).toBe(2);
    expect(result.stderr).toContain('--device');
    expect(result.stdout).not.toContain('ios:');
  });

  it('is listed in --help', () => {
    expect(run('--help').stdout).toContain('ios | android | all');
  });
});
