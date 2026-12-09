import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, chmodSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { CONFIG, DEFAULT_API_URL } from '../constants.js';

const CONFIG_DIR = join(homedir(), CONFIG.DIR_NAME);
const CONFIG_FILE = join(CONFIG_DIR, CONFIG.FILE_NAME);

interface Config {
  apiKey?: string;
  apiUrl?: string;
}

function readConfig(): Config {
  if (!existsSync(CONFIG_FILE)) return {};
  try {
    return JSON.parse(readFileSync(CONFIG_FILE, 'utf-8')) as Config;
  } catch {
    return {};
  }
}

function writeConfig(config: Config): void {
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), { mode: CONFIG.FILE_MODE });
  // `mode` applies only when the file is created, so a config an older version
  // wrote as 0644 would keep holding the API key world-readable (JEF-749).
  chmodSync(CONFIG_FILE, CONFIG.FILE_MODE);
}

export function getApiKey(): string | null {
  return readConfig().apiKey ?? null;
}

export function saveApiKey(apiKey: string): void {
  writeConfig({ ...readConfig(), apiKey });
}

export function clearApiKey(): void {
  if (!existsSync(CONFIG_FILE)) return;
  const { apiKey: _k, ...rest } = readConfig();
  if (Object.keys(rest).length === 0) {
    rmSync(CONFIG_FILE);
  } else {
    writeConfig(rest);
  }
}

export function getApiUrl(): string {
  return readConfig().apiUrl ?? DEFAULT_API_URL;
}

export function saveApiUrl(url: string): void {
  writeConfig({ ...readConfig(), apiUrl: url });
}
