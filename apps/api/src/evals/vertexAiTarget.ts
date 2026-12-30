import { execFile as nodeExecFile } from 'node:child_process';
import { PLATFORM_LLM } from '#src/infrastructure/config/constants.js';
import type { BinaryCheck } from '#src/evals/claudeCodeProvider.js';
import { VERTEX_AI_PROVIDER, type EvalTarget } from '#src/evals/types.js';

type Env = Readonly<Record<string, string | undefined>>;

export type ExecFileFn = (
  file: string,
  args: readonly string[],
  options: { timeout: number },
  callback: (err: Error | null, stdout: string) => void,
) => void;

export const GCLOUD_TOKEN_TTL_MS = 45 * 60 * 1000;
const GCLOUD_TOKEN_TIMEOUT_MS = 10_000;

/** Vertex AI MaaS settings for `vertexai`, kept apart from production `PLATFORM_VERTEX_*` (JEF-757). */
const VERTEX_AI_VARIABLES = {
  target: {
    projectId: 'EVAL_VERTEX_PROJECT_ID',
    location: 'EVAL_VERTEX_LOCATION',
    token: 'EVAL_VERTEX_ACCESS_TOKEN',
  },
  judge: {
    projectId: 'EVAL_JUDGE_VERTEX_PROJECT_ID',
    location: 'EVAL_JUDGE_VERTEX_LOCATION',
    token: 'EVAL_JUDGE_VERTEX_ACCESS_TOKEN',
  },
} as const;

export function parseVertexAiTarget(
  model: string,
  env: Env,
  isJudge: boolean,
  hasBinary: BinaryCheck,
): EvalTarget {
  if (!model) {
    throw new Error('The vertexai provider needs a model: --target vertexai:<model>');
  }
  const names = VERTEX_AI_VARIABLES[isJudge ? 'judge' : 'target'];
  const projectId = env[names.projectId]?.trim();
  if (!projectId) {
    throw new Error(`The vertexai provider needs a project id: set ${names.projectId}`);
  }
  const location = (env[names.location]?.trim() || PLATFORM_LLM.DEFAULT_LOCATION).toLowerCase();
  if (!PLATFORM_LLM.LOCATION_PATTERN.test(location)) {
    throw new Error(`Invalid ${names.location}: "${location}"`);
  }
  const token = env[names.token]?.trim() ?? '';
  if (!token && !hasBinary('gcloud', env)) {
    throw new Error(
      `The vertexai provider needs an access token: set ${names.token} or authenticate with gcloud`,
    );
  }
  return {
    provider: VERTEX_AI_PROVIDER,
    model,
    apiKey: token,
    baseUrl: PLATFORM_LLM.chatCompletionsUrl(projectId, location),
  };
}

export function gcloudAccessTokenProvider(
  deps: { execFile?: ExecFileFn; now?: () => number } = {},
): () => Promise<string> {
  const runExecFile: ExecFileFn = deps.execFile ?? nodeExecFile;
  const now = deps.now ?? Date.now;
  let cached: { token: string; expiresAt: number } | null = null;
  let inflight: Promise<string> | null = null;
  return async () => {
    if (cached && now() < cached.expiresAt) return cached.token;
    if (!inflight) {
      const fetchedAt = now();
      inflight = new Promise<string>((resolve, reject) => {
        runExecFile(
          'gcloud',
          ['auth', 'print-access-token'],
          { timeout: GCLOUD_TOKEN_TIMEOUT_MS },
          (err, stdout) => {
            if (err) {
              reject(
                new Error(
                  `Failed to get Vertex AI access token from gcloud auth print-access-token: ${err.message}`,
                ),
              );
              return;
            }
            const token = stdout.trim();
            if (!token) {
              reject(new Error('gcloud auth print-access-token returned an empty token'));
              return;
            }
            cached = { token, expiresAt: fetchedAt + GCLOUD_TOKEN_TTL_MS };
            resolve(token);
          },
        );
      }).finally(() => {
        inflight = null;
      });
    }
    return inflight;
  };
}
