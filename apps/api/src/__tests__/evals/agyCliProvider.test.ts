import { describe, expect, it } from 'vitest';
import {
  buildAgyArgs,
  agyCliSettings,
  buildAgyPrompt,
  createAgyCliProvider,
  readAgyResult,
} from '#src/evals/agyCliProvider.js';
import type { SpawnResult } from '#src/evals/claudeCodeProvider.js';

const run = (overrides: Partial<SpawnResult>): SpawnResult => ({
  code: 0,
  stdout: '',
  stderr: '',
  timedOut: false,
  startError: null,
  ...overrides,
});

const success = JSON.stringify({
  status: 'SUCCESS',
  response: 'pong\n',
  usage: { input_tokens: 100, output_tokens: 5, thinking_tokens: 3, cache_read_tokens: 0 },
});

describe('agycli provider', () => {
  it('attaches the prompt to -p and puts system text first', () => {
    const prompt = buildAgyPrompt([
      { role: 'system', content: 'Be brief.' },
      { role: 'user', content: 'Hi' },
    ]);
    expect(prompt).toBe('Be brief.\n\nHi');
    expect(buildAgyArgs('gemini-4-neon-medium', '--odd')).toEqual([
      '--output-format',
      'json',
      '--model',
      'gemini-4-neon-medium',
      '-p=--odd',
    ]);
  });

  it('reads the reply and counts thinking tokens as output', () => {
    expect(readAgyResult(run({ stdout: success }), 1000)).toEqual({
      content: 'pong\n',
      usage: { promptTokens: 100, completionTokens: 8 },
    });
  });

  it('maps failures to provider errors', () => {
    expect(() => readAgyResult(run({ startError: 'ENOENT' }), 1000)).toThrow();
    expect(() => readAgyResult(run({ timedOut: true }), 1000)).toThrow();
    expect(() => readAgyResult(run({ code: 1, stderr: 'quota exhausted' }), 1000)).toThrow();
    expect(() =>
      readAgyResult(run({ stdout: JSON.stringify({ status: 'ERROR', response: 'x' }) }), 1000),
    ).toThrow();
  });

  it.each([
    ['quota exhausted for today', 'quota'],
    ['429 rate limit, too many requests', 'rate_limited'],
    ['not logged in, run agy login', 'auth'],
    ['something else broke', 'unavailable'],
  ])('classifies "%s" as %s', (stderr, kind) => {
    try {
      readAgyResult(run({ code: 1, stderr }), 1000);
      expect.unreachable();
    } catch (error) {
      expect(error).toMatchObject({ kind });
    }
  });

  it('reports a prompt too long for argv as a bad request, not an unreachable binary', () => {
    try {
      readAgyResult(run({ startError: 'spawn E2BIG' }), 1000);
      expect.unreachable();
    } catch (error) {
      expect(error).toMatchObject({ kind: 'bad_request' });
    }
  });

  it('reads settings from the environment', () => {
    expect(agyCliSettings({})).toEqual({ bin: 'agy', concurrency: 1 });
    expect(
      agyCliSettings({ EVAL_AGY_CLI_BIN: ' /opt/agy ', EVAL_AGY_CLI_CONCURRENCY: '3' }),
    ).toEqual({ bin: '/opt/agy', concurrency: 3 });
    expect(agyCliSettings({ EVAL_AGY_CLI_CONCURRENCY: '0' }).concurrency).toBe(1);
    expect(agyCliSettings({ EVAL_AGY_CLI_CONCURRENCY: 'x' }).concurrency).toBe(1);
  });

  it('runs one call at a time by default', async () => {
    let active = 0;
    let peak = 0;
    const provider = createAgyCliProvider({
      model: null,
      spawn: async () => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 5));
        active -= 1;
        return run({ stdout: success });
      },
    });
    await Promise.all(
      [1, 2, 3].map(() => provider.complete([{ role: 'user', content: 'ping' }], 100)),
    );

    expect(peak).toBe(1);
  });

  it('runs through the injected spawn and refuses chat', async () => {
    const provider = createAgyCliProvider({
      model: null,
      spawn: async () => run({ stdout: success }),
    });
    const result = await provider.complete([{ role: 'user', content: 'ping' }], 100);
    expect(result.content).toBe('pong\n');
    await expect(provider.completeWithToolsStream([], [], 100).next()).rejects.toThrow(
      /cannot run chat/,
    );
  });
});
