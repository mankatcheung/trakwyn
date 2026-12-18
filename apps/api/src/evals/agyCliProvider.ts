import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LlmProviderError, type LlmProviderErrorKind } from '#src/use-cases/errors/DomainError.js';
import type {
  ILLMProvider,
  LLMCompleteResult,
  LLMUsage,
} from '#src/use-cases/ports/ILLMProvider.js';
import { splitMessages, spawnClaude, type SpawnResult } from '#src/evals/claudeCodeProvider.js';
import { AGY_CLI_PROVIDER, AGY_CLI_DEFAULT_BIN, AGY_CLI_TIMEOUT_MS } from '#src/evals/types.js';

export type AgySpawn = typeof spawnClaude;

export interface AgyCliOptions {
  model: string | null;
  bin?: string;
  /** Calls allowed at once. One by default, so a run is not a burst against account quota. */
  concurrency?: number;
  timeoutMs?: number;
  spawn?: AgySpawn;
}

/** Why an `agycli` target cannot run a chat case. */
export const AGY_CLI_CHAT_UNSUPPORTED =
  'The agycli provider cannot run chat cases: `agy -p` takes no native tool schemas. Use another target for chat-* cases.';

const EXCERPT_CHARS = 300;

/** Run settings read from the environment: the binary and how many calls may overlap. */
export function agyCliSettings(env: Readonly<Record<string, string | undefined>>): {
  bin: string;
  concurrency: number;
} {
  const raw = Number(env.EVAL_AGY_CLI_CONCURRENCY);
  return {
    bin: env.EVAL_AGY_CLI_BIN?.trim() || AGY_CLI_DEFAULT_BIN,
    concurrency: Number.isInteger(raw) && raw >= 1 ? raw : 1,
  };
}

/**
 * `agy` has no system-prompt flag and `-p` takes the prompt as an argument
 * (`-p=<prompt>`, so a prompt that starts with `--` is not read as a flag), so
 * the system messages are put in front of the conversation in one prompt.
 */
export function buildAgyArgs(model: string | null, prompt: string): string[] {
  return ['--output-format', 'json', ...(model ? ['--model', model] : []), `-p=${prompt}`];
}

export function buildAgyPrompt(messages: Parameters<typeof splitMessages>[0]): string {
  const { systemPrompt, input } = splitMessages(messages);
  return systemPrompt === null ? input : `${systemPrompt}\n\n${input}`;
}

interface AgyJson {
  status?: unknown;
  response?: unknown;
  usage?: Record<string, unknown>;
}

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;

function usageOf(usage: AgyJson['usage']): LLMUsage | null {
  if (!usage) return null;
  const cacheRead = count(usage.cache_read_tokens);
  return {
    promptTokens: count(usage.input_tokens) + cacheRead,
    completionTokens: count(usage.output_tokens) + count(usage.thinking_tokens),
    ...(cacheRead > 0 ? { cacheReadTokens: cacheRead } : {}),
  };
}

function failureKind(text: string): LlmProviderErrorKind {
  if (/quota|usage limit|limit reached|resets? (at|in)/i.test(text)) return 'quota';
  if (/rate.?limit|too many requests|overloaded|resource.?exhausted/i.test(text)) {
    return 'rate_limited';
  }
  if (/not logged in|login|sign in|unauthenticated|permission|authenticat/i.test(text)) {
    return 'auth';
  }
  if (/model/i.test(text)) return 'bad_request';
  return 'unavailable';
}

const providerError = (kind: LlmProviderErrorKind, detail: string) =>
  new LlmProviderError(kind, {
    provider: AGY_CLI_PROVIDER,
    status: null,
    detail: detail.trim().slice(0, EXCERPT_CHARS) || null,
  });

function parseOutput(stdout: string): AgyJson | null {
  try {
    const parsed: unknown = JSON.parse(stdout);
    return typeof parsed === 'object' && parsed !== null ? (parsed as AgyJson) : null;
  } catch {
    return null;
  }
}

/** Turns one finished run into a reply, or the provider error the report shows. */
export function readAgyResult(run: SpawnResult, timeoutMs: number): LLMCompleteResult {
  if (run.startError !== null) {
    // The prompt travels in argv, so one that is too long fails to start.
    const tooLong = /E2BIG|argument list too long/i.test(run.startError);
    throw providerError(tooLong ? 'bad_request' : 'unreachable', run.startError);
  }
  if (run.timedOut) {
    throw providerError('unavailable', `agy -p did not finish within ${timeoutMs} ms`);
  }

  const parsed = parseOutput(run.stdout);
  const text = typeof parsed?.response === 'string' ? parsed.response : '';

  if (run.code !== 0 || parsed === null || parsed.status !== 'SUCCESS') {
    const detail = run.stderr || text || run.stdout || `exit code ${run.code}`;
    throw providerError(failureKind(detail), detail);
  }
  if (typeof parsed.response !== 'string') {
    throw providerError('unavailable', 'agy -p returned no response field');
  }

  return { content: text, usage: usageOf(parsed.usage) };
}

function limiter(limit: number): <T>(task: () => Promise<T>) => Promise<T> {
  let active = 0;
  const waiting: Array<() => void> = [];
  return async (task) => {
    if (active >= limit) await new Promise<void>((resolve) => waiting.push(resolve));
    active += 1;
    try {
      return await task();
    } finally {
      active -= 1;
      waiting.shift()?.();
    }
  };
}

/**
 * Runs a model through the Antigravity CLI (`agy -p`) so the judge and
 * single-call cases can use an Antigravity login instead of an API key.
 * Eval-only. `agy` is an agent with its own system prompt, and temperature and
 * max tokens cannot be set, so read its score as a reference and let the judge
 * validation decide whether to trust it. Each call runs in an empty temporary
 * directory. Chat is refused.
 */
export function createAgyCliProvider(options: AgyCliOptions): ILLMProvider {
  const bin = options.bin ?? AGY_CLI_DEFAULT_BIN;
  const timeoutMs = options.timeoutMs ?? AGY_CLI_TIMEOUT_MS;
  const run = options.spawn ?? spawnClaude;
  const limit = limiter(options.concurrency ?? 1);

  return {
    async complete(messages, _maxTokens, signal) {
      const prompt = buildAgyPrompt(messages);
      return limit(async () => {
        signal?.throwIfAborted();
        const cwd = await mkdtemp(join(tmpdir(), 'trakwyn-eval-agy-'));
        try {
          const result = await run({
            bin,
            args: buildAgyArgs(options.model, prompt),
            cwd,
            input: '',
            timeoutMs,
            signal,
          });
          return readAgyResult(result, timeoutMs);
        } finally {
          await rm(cwd, { recursive: true, force: true });
        }
      });
    },

    async *completeWithToolsStream() {
      throw new Error(AGY_CLI_CHAT_UNSUPPORTED);
    },
  };
}
