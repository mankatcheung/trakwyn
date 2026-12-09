import { chmodSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../../constants.js';

const modeOf = (path: string) => statSync(path).mode & 0o777;

describe('CLI config file (JEF-749)', () => {
  let home: string;
  let configFile: string;

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'tw-config-'));
    configFile = join(home, CONFIG.DIR_NAME, CONFIG.FILE_NAME);
    // `config.ts` resolves the home directory when it is imported.
    vi.stubEnv('HOME', home);
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true, force: true });
  });

  it('creates the file readable by its owner only', async () => {
    const { saveApiKey, getApiKey } = await import('../../lib/config.js');

    saveApiKey('tw_new');

    expect(getApiKey()).toBe('tw_new');
    expect(modeOf(configFile)).toBe(CONFIG.FILE_MODE);
  });

  it('tightens a file an older version left at 0644', async () => {
    mkdirSync(join(home, CONFIG.DIR_NAME), { recursive: true });
    writeFileSync(configFile, JSON.stringify({ apiKey: 'tw_old' }));
    chmodSync(configFile, 0o644);
    const { saveApiUrl, getApiKey } = await import('../../lib/config.js');

    saveApiUrl('https://api.example.com');

    expect(getApiKey()).toBe('tw_old');
    expect(modeOf(configFile)).toBe(CONFIG.FILE_MODE);
  });
});
