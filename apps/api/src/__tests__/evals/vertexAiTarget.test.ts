import { describe, expect, it, vi } from 'vitest';
import {
  GCLOUD_TOKEN_TTL_MS,
  gcloudAccessTokenProvider,
  type ExecFileFn,
} from '#src/evals/vertexAiTarget.js';

describe('gcloudAccessTokenProvider (JEF-757)', () => {
  it('fetches a token from gcloud auth print-access-token and caches it until TTL', async () => {
    let now = 1_000_000;
    const execFile = vi
      .fn<ExecFileFn>()
      .mockImplementationOnce((_file, _args, _opts, cb) => cb(null, 'ya29.tok-1\n'))
      .mockImplementationOnce((_file, _args, _opts, cb) => cb(null, 'ya29.tok-2\n'));

    const getToken = gcloudAccessTokenProvider({ execFile, now: () => now });

    expect(await getToken()).toBe('ya29.tok-1');
    expect(execFile).toHaveBeenCalledTimes(1);
    expect(execFile).toHaveBeenCalledWith(
      'gcloud',
      ['auth', 'print-access-token'],
      expect.objectContaining({ timeout: expect.any(Number) }),
      expect.any(Function),
    );

    now += GCLOUD_TOKEN_TTL_MS - 1;
    expect(await getToken()).toBe('ya29.tok-1');
    expect(execFile).toHaveBeenCalledTimes(1);

    now += 1;
    expect(await getToken()).toBe('ya29.tok-2');
    expect(execFile).toHaveBeenCalledTimes(2);
  });

  it('coalesces concurrent calls into a single gcloud invocation', async () => {
    let finish!: (err: Error | null, stdout: string) => void;
    const execFile = vi.fn<ExecFileFn>().mockImplementation((_file, _args, _opts, cb) => {
      finish = cb;
    });
    const getToken = gcloudAccessTokenProvider({ execFile, now: () => 1_000_000 });

    const p1 = getToken();
    const p2 = getToken();
    finish(null, 'ya29.shared\n');

    expect(await Promise.all([p1, p2])).toEqual(['ya29.shared', 'ya29.shared']);
    expect(execFile).toHaveBeenCalledTimes(1);
  });

  it('rejects with a clear error when gcloud exits non-zero', async () => {
    const execFile = vi
      .fn<ExecFileFn>()
      .mockImplementation((_file, _args, _opts, cb) => cb(new Error('not logged in'), ''));
    const getToken = gcloudAccessTokenProvider({ execFile });

    await expect(getToken()).rejects.toThrow(/gcloud auth print-access-token: not logged in/);
  });

  it('rejects when gcloud returns empty output', async () => {
    const execFile = vi
      .fn<ExecFileFn>()
      .mockImplementation((_file, _args, _opts, cb) => cb(null, '   \n'));
    const getToken = gcloudAccessTokenProvider({ execFile });

    await expect(getToken()).rejects.toThrow(/empty token/);
  });
});
