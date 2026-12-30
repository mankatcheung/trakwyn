import { describe, expect, it } from 'vitest';
import { parseEvalArgs } from '#src/evals/parseEvalArgs.js';

const parse = (argv: string[], env: Record<string, string> = {}) => parseEvalArgs(argv, env);

describe('parseEvalArgs', () => {
  it('reads one target from EVAL_PROVIDER, EVAL_MODEL and EVAL_API_KEY', () => {
    const config = parse([], {
      EVAL_PROVIDER: 'openai',
      EVAL_MODEL: 'gpt-x',
      EVAL_API_KEY: 'sk-1',
    });

    expect(config.targets).toEqual([
      { provider: 'openai', model: 'gpt-x', apiKey: 'sk-1', baseUrl: null },
    ]);
  });

  it('takes repeated --target flags and a per-provider key before the shared one', () => {
    const config = parse(['--target', 'openai:gpt-x', '--target', 'anthropic'], {
      EVAL_API_KEY: 'shared',
      EVAL_API_KEY_ANTHROPIC: 'sk-ant',
    });

    expect(config.targets).toEqual([
      { provider: 'openai', model: 'gpt-x', apiKey: 'shared', baseUrl: null },
      { provider: 'anthropic', model: null, apiKey: 'sk-ant', baseUrl: null },
    ]);
  });

  it('splits a target on the first colon only, so a slashed model name survives', () => {
    const config = parse(['--target', 'openrouter:anthropic/claude:beta'], { EVAL_API_KEY: 'k' });

    expect(config.targets[0]).toMatchObject({
      provider: 'openrouter',
      model: 'anthropic/claude:beta',
    });
  });

  it('collects --case ids and the cache switches', () => {
    const config = parse(['--case', 'a', '--case', 'b,c', '--cache', '--refresh'], {
      EVAL_PROVIDER: 'openai',
      EVAL_API_KEY: 'k',
    });

    expect(config.caseIds).toEqual(['a', 'b', 'c']);
    expect(config.cache).toBe(true);
    expect(config.refresh).toBe(true);
  });

  it('treats --refresh as turning the cache on, since it exists to rewrite it', () => {
    const config = parse(['--refresh'], { EVAL_PROVIDER: 'openai', EVAL_API_KEY: 'k' });

    expect(config.cache).toBe(true);
  });

  it('defaults the pass-rate floor and lets a flag or the env override it', () => {
    const base = { EVAL_PROVIDER: 'openai', EVAL_API_KEY: 'k' };

    expect(parse([], base).minPassRate).toBe(0.8);
    expect(parse([], { ...base, EVAL_MIN_PASS_RATE: '0.5' }).minPassRate).toBe(0.5);
    expect(parse(['--min-pass-rate', '0.9'], base).minPassRate).toBe(0.9);
  });

  it.each([[['--min-pass-rate', '1.5']], [['--min-pass-rate', 'abc']]])(
    'rejects a pass-rate floor outside 0-1: %j',
    (argv) => {
      expect(() => parse(argv, { EVAL_PROVIDER: 'openai', EVAL_API_KEY: 'k' })).toThrow(
        /min-pass-rate/,
      );
    },
  );

  it('defaults the error ceiling to 10% and lets a flag or the env override it (JEF-559)', () => {
    const base = { EVAL_PROVIDER: 'openai', EVAL_API_KEY: 'k' };

    expect(parse([], base).maxErrorRate).toBe(0.1);
    expect(parse([], { ...base, EVAL_MAX_ERROR_RATE: '0.25' }).maxErrorRate).toBe(0.25);
    expect(parse(['--max-error-rate', '0.05'], base).maxErrorRate).toBe(0.05);
    expect(
      parse(['--max-error-rate', '0'], { ...base, EVAL_MAX_ERROR_RATE: '0.5' }).maxErrorRate,
    ).toBe(0);
  });

  it.each([
    [['--max-error-rate', '2']],
    [['--max-error-rate', '-0.1']],
    [['--max-error-rate', 'abc']],
    [['--max-error-rate', ' ']],
  ])('rejects an error ceiling outside 0-1: %j', (argv) => {
    expect(() => parse(argv, { EVAL_PROVIDER: 'openai', EVAL_API_KEY: 'k' })).toThrow(
      /max-error-rate/,
    );
  });

  it('rejects a bad EVAL_MAX_ERROR_RATE too', () => {
    expect(() =>
      parse([], { EVAL_PROVIDER: 'openai', EVAL_API_KEY: 'k', EVAL_MAX_ERROR_RATE: 'lots' }),
    ).toThrow(/max-error-rate/);
  });

  it('says what is missing when no target is configured', () => {
    expect(() => parse([], {})).toThrow(/--target|EVAL_PROVIDER/);
  });

  it('rejects an unknown provider, naming the valid ones', () => {
    expect(() => parse(['--target', 'nope'], { EVAL_API_KEY: 'k' })).toThrow(/openai/);
  });

  it('rejects a target with no API key, naming the variables it looked for', () => {
    expect(() => parse(['--target', 'openai'], {})).toThrow(/EVAL_API_KEY_OPENAI/);
  });

  it('requires a model and base URL for the custom provider', () => {
    const env = { EVAL_API_KEY: 'k' };

    expect(() => parse(['--target', 'custom'], env)).toThrow(/model/);
    expect(() => parse(['--target', 'custom:m'], env)).toThrow(/EVAL_BASE_URL/);
    expect(
      parse(['--target', 'custom:m'], { ...env, EVAL_BASE_URL: 'https://x.test/v1' }).targets[0],
    ).toMatchObject({ baseUrl: 'https://x.test/v1' });
  });

  it('rejects flags it does not know instead of ignoring a typo', () => {
    expect(() => parse(['--targt', 'openai'], { EVAL_API_KEY: 'k' })).toThrow(/--targt/);
  });

  it('rejects a flag that is missing its value', () => {
    expect(() => parse(['--case'], { EVAL_PROVIDER: 'openai', EVAL_API_KEY: 'k' })).toThrow(
      /--case/,
    );
  });
  describe('vertexai (JEF-757)', () => {
    const vertex = {
      EVAL_VERTEX_PROJECT_ID: 'proj-1',
      EVAL_VERTEX_ACCESS_TOKEN: 'ya29.tok',
    };

    it('builds the global OpenAPI endpoint by default and takes the token as the key', () => {
      const config = parse(['--target', 'vertexai:google/gemma-4-31b-it-maas'], vertex);

      expect(config.targets).toEqual([
        {
          provider: 'vertexai',
          model: 'google/gemma-4-31b-it-maas',
          apiKey: 'ya29.tok',
          baseUrl:
            'https://aiplatform.googleapis.com/v1/projects/proj-1/locations/global/endpoints/openapi/chat/completions',
        },
      ]);
    });

    it('uses the regional host when EVAL_VERTEX_LOCATION is set', () => {
      const config = parse(['--target', 'vertexai:openai/gpt-oss-120b-maas'], {
        ...vertex,
        EVAL_VERTEX_LOCATION: 'us-central1',
      });

      expect(config.targets[0]?.baseUrl).toBe(
        'https://us-central1-aiplatform.googleapis.com/v1/projects/proj-1/locations/us-central1/endpoints/openapi/chat/completions',
      );
    });

    it('allows omitting EVAL_VERTEX_ACCESS_TOKEN when gcloud is available on PATH', () => {
      const config = parseEvalArgs(
        ['--target', 'vertexai:google/gemma-4-31b-it-maas'],
        { EVAL_VERTEX_PROJECT_ID: 'proj-1' },
        (bin) => bin === 'gcloud',
      );

      expect(config.targets[0]).toMatchObject({
        provider: 'vertexai',
        model: 'google/gemma-4-31b-it-maas',
        apiKey: '',
      });
    });

    it('needs no EVAL_API_KEY, and names the missing Vertex variable (not the production one)', () => {
      expect(() =>
        parse(['--target', 'vertexai:m'], { EVAL_VERTEX_ACCESS_TOKEN: 'ya29.tok' }),
      ).toThrow(/EVAL_VERTEX_PROJECT_ID/);
      expect(() =>
        parseEvalArgs(
          ['--target', 'vertexai:m'],
          { EVAL_VERTEX_PROJECT_ID: 'proj-1' },
          () => false,
        ),
      ).toThrow(/EVAL_VERTEX_ACCESS_TOKEN/);
    });

    it('ignores the production PLATFORM_VERTEX_* variables', () => {
      expect(() =>
        parse(['--target', 'vertexai:m'], {
          PLATFORM_VERTEX_PROJECT_ID: 'prod',
          PLATFORM_VERTEX_ACCESS_TOKEN: 'prod-tok',
        }),
      ).toThrow(/EVAL_VERTEX_PROJECT_ID/);
    });

    it('normalizes uppercase location values and rejects malformed locations', () => {
      expect(
        parse(['--target', 'vertexai:m'], {
          ...vertex,
          EVAL_VERTEX_LOCATION: 'GLOBAL',
        }).targets[0]?.baseUrl,
      ).toBe(
        'https://aiplatform.googleapis.com/v1/projects/proj-1/locations/global/endpoints/openapi/chat/completions',
      );
      expect(() =>
        parse(['--target', 'vertexai:m'], {
          ...vertex,
          EVAL_VERTEX_LOCATION: 'evil.com/x',
        }),
      ).toThrow(/EVAL_VERTEX_LOCATION/);
      expect(() =>
        parse(['--target', 'vertexai:m'], {
          ...vertex,
          EVAL_VERTEX_LOCATION: '-',
        }),
      ).toThrow(/EVAL_VERTEX_LOCATION/);
    });

    it('requires a model', () => {
      expect(() => parse(['--target', 'vertexai'], vertex)).toThrow(/model/);
    });

    it('works as the judge, from its own EVAL_JUDGE_VERTEX_* variables', () => {
      const env = {
        ...vertex,
        EVAL_PROVIDER: 'openai',
        EVAL_API_KEY: 'k',
        EVAL_JUDGE_PROVIDER: 'vertexai',
        EVAL_JUDGE_MODEL: 'openai/gpt-oss-120b-maas',
      };

      expect(() => parse([], env)).toThrow(/EVAL_JUDGE_VERTEX_PROJECT_ID/);
      expect(
        parse([], {
          ...env,
          EVAL_JUDGE_VERTEX_PROJECT_ID: 'proj-2',
          EVAL_JUDGE_VERTEX_LOCATION: 'us-central1',
          EVAL_JUDGE_VERTEX_ACCESS_TOKEN: 'judge-tok',
        }).judge,
      ).toMatchObject({
        provider: 'vertexai',
        apiKey: 'judge-tok',
        baseUrl: expect.stringContaining('/projects/proj-2/locations/us-central1/'),
      });
    });
  });
});

describe('parseEvalArgs --out', () => {
  const env = { EVAL_PROVIDER: 'openai', EVAL_API_KEY: 'k' };

  it('reads the report file, and has none by default', () => {
    expect(parseEvalArgs(['--out', 'reports/run.txt'], env).reportFile).toBe('reports/run.txt');
    expect(parseEvalArgs([], env).reportFile).toBeNull();
  });

  it('needs a value', () => {
    expect(() => parseEvalArgs(['--out'], env)).toThrow('--out needs a value');
    expect(() => parseEvalArgs(['--out', '--cache'], env)).toThrow('--out needs a value');
  });
});

describe('parseEvalArgs --publish (JEF-550)', () => {
  const env = { EVAL_PROVIDER: 'openai', EVAL_API_KEY: 'k' };
  const langfuse = {
    EVAL_LANGFUSE_PUBLIC_KEY: 'pk-lf-test',
    EVAL_LANGFUSE_SECRET_KEY: 'sk-lf-test',
  };

  it('publishes nowhere by default, and reads no Langfuse variable', () => {
    expect(parseEvalArgs([], env).publish).toBeNull();
    expect(parseEvalArgs([], { ...env, ...langfuse }).publish).toBeNull();
  });

  it('reads the keys and defaults the base URL to Langfuse Cloud (EU)', () => {
    expect(parseEvalArgs(['--publish'], { ...env, ...langfuse }).publish).toEqual({
      publicKey: 'pk-lf-test',
      secretKey: 'sk-lf-test',
      baseUrl: 'https://cloud.langfuse.com',
    });
  });

  it('takes the base URL from EVAL_LANGFUSE_BASE_URL', () => {
    const config = parseEvalArgs(['--publish'], {
      ...env,
      ...langfuse,
      EVAL_LANGFUSE_BASE_URL: 'https://us.cloud.langfuse.com',
    });

    expect(config.publish?.baseUrl).toBe('https://us.cloud.langfuse.com');
  });

  it.each(['EVAL_LANGFUSE_PUBLIC_KEY', 'EVAL_LANGFUSE_SECRET_KEY'])(
    'refuses --publish without %s, before any model call',
    (missing) => {
      const partial = { ...env, ...langfuse, [missing]: '  ' };

      expect(() => parseEvalArgs(['--publish'], partial)).toThrow(missing);
    },
  );

  it('does not let a target key stand in for the Langfuse keys', () => {
    expect(() => parseEvalArgs(['--publish'], env)).toThrow(/EVAL_LANGFUSE_PUBLIC_KEY/);
  });

  it('refuses a base URL that is not http(s)', () => {
    expect(() =>
      parseEvalArgs(['--publish'], { ...env, ...langfuse, EVAL_LANGFUSE_BASE_URL: 'ftp://x' }),
    ).toThrow('EVAL_LANGFUSE_BASE_URL');
  });

  it('does not publish a judge validation run (--validate-judge)', () => {
    const judgeEnv = {
      EVAL_JUDGE_PROVIDER: 'openai',
      EVAL_JUDGE_MODEL: 'm',
      EVAL_JUDGE_API_KEY: 'jk',
      ...langfuse,
    };

    expect(parseEvalArgs(['--validate-judge', '--publish'], judgeEnv).publish).toBeNull();
  });
});

describe('parseEvalArgs --label and --no-save', () => {
  const env = { EVAL_PROVIDER: 'openai', EVAL_API_KEY: 'k' };

  it('saves the run by default, with no label', () => {
    const config = parseEvalArgs([], env);
    expect(config.save).toBe(true);
    expect(config.label).toBeNull();
  });

  it('reads the label and skips saving with --no-save', () => {
    const config = parseEvalArgs(['--label', 'baseline', '--no-save'], env);
    expect(config.label).toBe('baseline');
    expect(config.save).toBe(false);
  });

  it('needs a value for --label', () => {
    expect(() => parseEvalArgs(['--label'], env)).toThrow('--label needs a value');
  });
});

describe('parseEvalArgs --publish-from (JEF-562)', () => {
  const langfuse = { EVAL_LANGFUSE_PUBLIC_KEY: 'pk-lf-1', EVAL_LANGFUSE_SECRET_KEY: 'sk-lf-1' };

  it('needs no target, judge or provider variable, only the Langfuse keys', () => {
    const config = parseEvalArgs(['--publish-from', '.eval-runs/x'], langfuse);

    expect(config.publishFrom).toEqual({
      dir: '.eval-runs/x',
      langfuse: {
        publicKey: 'pk-lf-1',
        secretKey: 'sk-lf-1',
        baseUrl: 'https://cloud.langfuse.com',
      },
      force: false,
    });
    expect(config.targets).toEqual([]);
    expect(config.judge).toBeNull();
    expect(config.save).toBe(false);
  });

  it('ignores provider and judge variables that are broken', () => {
    expect(() =>
      parseEvalArgs(['--publish-from', 'd'], {
        ...langfuse,
        EVAL_PROVIDER: 'nonsense',
        EVAL_JUDGE_PROVIDER: 'openai',
      }),
    ).not.toThrow();
  });

  it('passes --force through', () => {
    expect(parseEvalArgs(['--publish-from', 'd', '--force'], langfuse).publishFrom?.force).toBe(
      true,
    );
  });

  it.each([
    [['--target', 'openai:gpt-x'], '--target'],
    [['--case', 'a'], '--case'],
    [['--cache'], '--cache'],
    [['--refresh'], '--refresh'],
    [['--publish'], '--publish'],
  ])('rejects --publish-from with %s', (extra, flag) => {
    expect(() => parseEvalArgs(['--publish-from', 'd', ...extra], langfuse)).toThrow(flag);
  });

  it('refuses a missing Langfuse key', () => {
    expect(() => parseEvalArgs(['--publish-from', 'd'], {})).toThrow(
      /--publish-from needs a Langfuse public key/,
    );
  });

  it('needs a directory, and --force needs --publish-from', () => {
    expect(() => parseEvalArgs(['--publish-from'], langfuse)).toThrow(/needs a value/);
    expect(() =>
      parseEvalArgs(['--force', '--target', 'openai:gpt-x'], {
        EVAL_API_KEY: 'k',
      }),
    ).toThrow(/--force only goes with --publish-from/);
  });
});

describe('parseEvalArgs --show', () => {
  it('needs no target, judge, key or Langfuse variable', () => {
    const config = parseEvalArgs(['--show', '.eval-runs/x'], {});

    expect(config.show).toBe('.eval-runs/x');
    expect(config.caseIds).toEqual([]);
    expect(config.targets).toEqual([]);
    expect(config.publishFrom).toBeNull();
    expect(config.save).toBe(false);
  });

  it('keeps --case, repeated or comma separated, to pick the cases to print', () => {
    const config = parseEvalArgs(['--show', 'd', '--case', 'a,b', '--case', 'c'], {});

    expect(config.caseIds).toEqual(['a', 'b', 'c']);
  });

  it('ignores provider and judge variables that are broken', () => {
    expect(() =>
      parseEvalArgs(['--show', 'd'], { EVAL_PROVIDER: 'nonsense', EVAL_JUDGE_PROVIDER: 'openai' }),
    ).not.toThrow();
  });

  it.each([
    [['--target', 'openai:gpt-x'], '--target'],
    [['--cache'], '--cache'],
    [['--out', 'f.txt'], '--out'],
    [['--publish'], '--publish'],
    [['--publish-from', 'e'], '--publish-from'],
    [['--force'], '--force'],
  ])('rejects --show with %s', (extra, flag) => {
    expect(() => parseEvalArgs(['--show', 'd', ...extra], {})).toThrow(flag);
  });

  it('needs a directory', () => {
    expect(() => parseEvalArgs(['--show'], {})).toThrow(/needs a value/);
  });
});
