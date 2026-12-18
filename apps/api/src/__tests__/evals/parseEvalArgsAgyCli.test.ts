import { describe, expect, it } from 'vitest';
import { parseEvalArgs } from '#src/evals/parseEvalArgs.js';

const found = () => true;
const missing = () => false;

describe('parseEvalArgs: agycli', () => {
  it('is a target with no key or base URL', () => {
    const config = parseEvalArgs(['--target', 'agycli:gemini-4-neon-medium'], {}, found);

    expect(config.targets).toEqual([
      { provider: 'agycli', model: 'gemini-4-neon-medium', apiKey: '', baseUrl: null },
    ]);
  });

  it('is a judge with no key', () => {
    const config = parseEvalArgs(
      ['--validate-judge'],
      { EVAL_JUDGE_PROVIDER: 'agycli', EVAL_JUDGE_MODEL: 'gemini-4-neon-medium' },
      found,
    );

    expect(config.judge).toEqual({
      provider: 'agycli',
      model: 'gemini-4-neon-medium',
      apiKey: '',
      baseUrl: null,
    });
  });

  it('fails for a missing binary, naming it and the override, before any call', () => {
    expect(() => parseEvalArgs(['--target', 'agycli'], {}, missing)).toThrow(
      /"agy" was not found.*EVAL_AGY_CLI_BIN/,
    );
    expect(() =>
      parseEvalArgs(['--validate-judge'], { EVAL_JUDGE_PROVIDER: 'agycli' }, missing),
    ).toThrow(/Antigravity CLI/);
  });

  it('looks for EVAL_AGY_CLI_BIN when set', () => {
    const seen: string[] = [];
    parseEvalArgs(['--target', 'agycli'], { EVAL_AGY_CLI_BIN: '/opt/agy' }, (bin) => {
      seen.push(bin);
      return true;
    });

    expect(seen).toEqual(['/opt/agy']);
  });
});
