import { describe, expect, it } from 'vitest';
import {
  buildAgyArgs,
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
