import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  decodeBudgetNotification,
  disableProjectBilling,
  fetchAccessToken,
  getProjectBillingInfo,
  handleBillingBudgetEvent,
  parseDryRun,
  parseTargetProjectIds,
  parseThresholdRatio,
  type HandlerLogEntry,
} from '../../../../../infra/gcp/billing-kill-switch/handler.mjs';

const REPO = join(process.cwd(), '..', '..');
const read = (relPath: string) => readFileSync(join(REPO, relPath), 'utf8');

function makeCloudEvent(
  payload: unknown,
  attributes?: Record<string, string>,
): { data: { message: { data: string; attributes?: Record<string, string> } } } {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  return {
    data: {
      message: {
        data: encoded,
        ...(attributes ? { attributes } : {}),
      },
    },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('GCP billing kill-switch handler (JEF-758)', () => {
  describe('config parsers', () => {
    it('fails safe to DRY_RUN=true unless explicitly set to "false"', () => {
      expect(parseDryRun(undefined)).toBe(true);
      expect(parseDryRun('')).toBe(true);
      expect(parseDryRun('true')).toBe(true);
      expect(parseDryRun('1')).toBe(true);
      expect(parseDryRun('no')).toBe(true);
      expect(parseDryRun('false')).toBe(false);
      expect(parseDryRun(' FALSE ')).toBe(false);
    });

    it('parses, deduplicates and validates GCP project IDs', () => {
      expect(parseTargetProjectIds('job-finder-503217')).toEqual(['job-finder-503217']);
      expect(
        parseTargetProjectIds(' job-finder-503217 , trakwyn-ai-prod , job-finder-503217 '),
      ).toEqual(['job-finder-503217', 'trakwyn-ai-prod']);

      expect(() => parseTargetProjectIds('')).toThrow(/at least one/i);
      expect(() => parseTargetProjectIds('../other-project')).toThrow(/Invalid GCP project ID/);
      expect(() => parseTargetProjectIds('UPPERCASE-123')).toThrow(/Invalid GCP project ID/);
      expect(() => parseTargetProjectIds('abc')).toThrow(/Invalid GCP project ID/);
    });

    it('validates threshold ratios with safe fallbacks', () => {
      expect(parseThresholdRatio(undefined, 0.8, 'WARNING_THRESHOLD_RATIO')).toBe(0.8);
      expect(parseThresholdRatio('', 1.0, 'KILL_THRESHOLD_RATIO')).toBe(1.0);
      expect(parseThresholdRatio('0.75', 0.8, 'WARNING_THRESHOLD_RATIO')).toBe(0.75);
      expect(() => parseThresholdRatio('0', 0.8, 'WARNING_THRESHOLD_RATIO')).toThrow(
        /positive finite number/,
      );
      expect(() => parseThresholdRatio('NaN', 1.0, 'KILL_THRESHOLD_RATIO')).toThrow(
        /positive finite number/,
      );
    });
  });

  describe('decodeBudgetNotification', () => {
    it('decodes a valid schemaVersion 1.0 budget Pub/Sub CloudEvent', () => {
      const event = makeCloudEvent(
        {
          budgetDisplayName: 'trakwyn monthly guardrail',
          alertThresholdExceeded: 1.0,
          costAmount: 21.5,
          budgetAmount: 20,
          currencyCode: 'GBP',
          costIntervalStart: '2026-12-01T08:00:00Z',
        },
        {
          billingAccountId: '012345-6789AB-CDEF01',
          budgetId: 'budget-123',
        },
      );

      const result = decodeBudgetNotification(event);
      expect(result).toEqual({
        ok: true,
        payload: {
          budgetDisplayName: 'trakwyn monthly guardrail',
          costAmount: 21.5,
          budgetAmount: 20,
          currencyCode: 'GBP',
          costIntervalStart: '2026-12-01T08:00:00Z',
          alertThresholdExceeded: 1.0,
          forecastThresholdExceeded: undefined,
        },
        attributes: {
          billingAccountId: '012345-6789AB-CDEF01',
          budgetId: 'budget-123',
        },
      });
    });

    it('rejects missing, non-base64, non-JSON, or invalid numeric payloads', () => {
      expect(decodeBudgetNotification({})).toMatchObject({ ok: false });
      expect(
        decodeBudgetNotification({ data: { message: { data: 'not-base64!!!' } } }),
      ).toMatchObject({
        ok: false,
      });
      expect(
        decodeBudgetNotification({
          data: { message: { data: Buffer.from('{bad json', 'utf8').toString('base64') } },
        }),
      ).toMatchObject({ ok: false });
      expect(decodeBudgetNotification(makeCloudEvent([1, 2, 3]))).toMatchObject({ ok: false });
      expect(
        decodeBudgetNotification(makeCloudEvent({ costAmount: -1, budgetAmount: 20 })),
      ).toMatchObject({ ok: false });
      expect(
        decodeBudgetNotification(makeCloudEvent({ costAmount: 10, budgetAmount: 0 })),
      ).toMatchObject({ ok: false });
      expect(
        decodeBudgetNotification(makeCloudEvent({ costAmount: '20', budgetAmount: 20 })),
      ).toMatchObject({ ok: false });
    });
  });

  describe('handleBillingBudgetEvent', () => {
    const baseEnv = {
      TARGET_PROJECT_IDS: 'job-finder-503217',
      DRY_RUN: 'true',
      WARNING_THRESHOLD_RATIO: '0.8',
      KILL_THRESHOLD_RATIO: '1.0',
      EXPECTED_BILLING_ACCOUNT_ID: '012345-6789AB-CDEF01',
    };

    it('ignores malformed payloads without throwing (no infinite Eventarc retries)', async () => {
      const logs: HandlerLogEntry[] = [];
      const fetchImpl = vi.fn();

      const res = await handleBillingBudgetEvent(
        { data: { message: { data: '!!!' } } },
        { env: baseEnv, fetchImpl: fetchImpl as unknown as typeof fetch, log: (e) => logs.push(e) },
      );

      expect(res.status).toBe('ignored_invalid_payload');
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(logs).toHaveLength(1);
      expect(logs[0]?.severity).toBe('ERROR');
    });

    it('ignores notifications from an unexpected billing account when attribute is present', async () => {
      const logs: HandlerLogEntry[] = [];
      const fetchImpl = vi.fn();

      const res = await handleBillingBudgetEvent(
        makeCloudEvent(
          { costAmount: 25, budgetAmount: 20, currencyCode: 'GBP' },
          { billingAccountId: 'FFFFFF-FFFFFF-FFFFFF' },
        ),
        { env: baseEnv, fetchImpl: fetchImpl as unknown as typeof fetch, log: (e) => logs.push(e) },
      );

      expect(res.status).toBe('ignored_billing_account_mismatch');
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(logs[0]?.severity).toBe('WARNING');
    });

    it('logs INFO and skips billing API calls when spend is below warning threshold', async () => {
      const logs: HandlerLogEntry[] = [];
      const fetchImpl = vi.fn();

      const res = await handleBillingBudgetEvent(
        makeCloudEvent({ costAmount: 5, budgetAmount: 20, currencyCode: 'GBP' }),
        { env: baseEnv, fetchImpl: fetchImpl as unknown as typeof fetch, log: (e) => logs.push(e) },
      );

      expect(res).toMatchObject({ status: 'below_threshold', spendRatio: 0.25, dryRun: true });
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(logs[0]?.severity).toBe('INFO');
      expect(logs[0]?.event).toBe('billing_budget_below_threshold');
    });

    it('logs WARNING and keeps billing enabled between warning and kill thresholds', async () => {
      const logs: HandlerLogEntry[] = [];
      const fetchImpl = vi.fn();

      const res = await handleBillingBudgetEvent(
        makeCloudEvent({
          costAmount: 16,
          budgetAmount: 20,
          currencyCode: 'GBP',
          alertThresholdExceeded: 0.8,
        }),
        { env: baseEnv, fetchImpl: fetchImpl as unknown as typeof fetch, log: (e) => logs.push(e) },
      );

      expect(res).toMatchObject({ status: 'warning', spendRatio: 0.8, dryRun: true });
      expect(fetchImpl).not.toHaveBeenCalled();
      expect(logs[0]?.severity).toBe('WARNING');
      expect(logs[0]?.event).toBe('billing_budget_warning_threshold');
    });

    it('in DRY_RUN=true mode reads billingInfo to verify IAM but does NOT detach billing', async () => {
      const logs: HandlerLogEntry[] = [];
      const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('metadata.google.internal')) {
          expect(init?.headers).toEqual({ 'Metadata-Flavor': 'Google' });
          return jsonResponse({ access_token: 'test-token-value' });
        }
        if (url.endsWith('/projects/job-finder-503217/billingInfo') && init?.method === 'GET') {
          return jsonResponse({
            billingEnabled: true,
            billingAccountName: 'billingAccounts/012345-6789AB-CDEF01',
          });
        }
        throw new Error(`Unexpected fetch: ${init?.method} ${url}`);
      });

      const res = await handleBillingBudgetEvent(
        makeCloudEvent({
          budgetDisplayName: 'trakwyn monthly guardrail',
          costAmount: 20,
          budgetAmount: 20,
          currencyCode: 'GBP',
          alertThresholdExceeded: 1.0,
        }),
        { env: baseEnv, fetchImpl: fetchImpl as unknown as typeof fetch, log: (e) => logs.push(e) },
      );

      expect(res).toEqual({
        status: 'dry_run',
        spendRatio: 1,
        dryRun: true,
        results: [{ projectId: 'job-finder-503217', action: 'dry_run_would_disable' }],
      });
      expect(fetchImpl).toHaveBeenCalledTimes(2);
      expect(logs[0]?.severity).toBe('WARNING');
      expect(logs[0]?.event).toBe('billing_kill_switch_dry_run');
      // Access token must never appear in structured logs.
      expect(JSON.stringify(logs)).not.toContain('test-token-value');
    });

    it('in DRY_RUN=false mode detaches billing when costAmount >= budgetAmount', async () => {
      const logs: HandlerLogEntry[] = [];
      const calls: Array<{ method: string; url: string; body?: string }> = [];

      const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        calls.push({ method, url, body: typeof init?.body === 'string' ? init.body : undefined });

        if (url.includes('metadata.google.internal')) {
          return jsonResponse({ access_token: 'live-token-secret' });
        }
        if (method === 'GET' && url.endsWith('/projects/job-finder-503217/billingInfo')) {
          return jsonResponse({ billingEnabled: true });
        }
        if (method === 'PUT' && url.endsWith('/projects/job-finder-503217/billingInfo')) {
          return jsonResponse({ billingEnabled: false, billingAccountName: '' });
        }
        throw new Error(`Unexpected fetch: ${method} ${url}`);
      });

      const res = await handleBillingBudgetEvent(
        makeCloudEvent({ costAmount: 24.1, budgetAmount: 20, currencyCode: 'GBP' }),
        {
          env: { ...baseEnv, DRY_RUN: 'false' },
          fetchImpl: fetchImpl as unknown as typeof fetch,
          log: (e) => logs.push(e),
        },
      );

      expect(res).toEqual({
        status: 'disabled',
        spendRatio: 24.1 / 20,
        dryRun: false,
        results: [{ projectId: 'job-finder-503217', action: 'disabled' }],
      });
      expect(calls[2]).toEqual({
        method: 'PUT',
        url: 'https://cloudbilling.googleapis.com/v1/projects/job-finder-503217/billingInfo',
        body: JSON.stringify({ billingAccountName: '' }),
      });
      expect(logs[0]?.severity).toBe('CRITICAL');
      expect(logs[0]?.event).toBe('billing_kill_switch_disabled_billing');
      expect(JSON.stringify(logs)).not.toContain('live-token-secret');
    });

    it('is idempotent when billing is already disabled on a target project', async () => {
      const logs: HandlerLogEntry[] = [];
      const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('metadata.google.internal')) {
          return jsonResponse({ access_token: 'token' });
        }
        if (init?.method === 'GET' && url.endsWith('/billingInfo')) {
          return jsonResponse({ billingEnabled: false, billingAccountName: '' });
        }
        throw new Error(`Should not call PUT when already disabled: ${init?.method} ${url}`);
      });

      const res = await handleBillingBudgetEvent(
        makeCloudEvent({ costAmount: 25, budgetAmount: 20, currencyCode: 'GBP' }),
        {
          env: { ...baseEnv, DRY_RUN: 'false' },
          fetchImpl: fetchImpl as unknown as typeof fetch,
          log: (e) => logs.push(e),
        },
      );

      expect(res.results).toEqual([{ projectId: 'job-finder-503217', action: 'already_disabled' }]);
      expect(logs[0]?.event).toBe('billing_kill_switch_already_disabled');
    });

    it('returns error without throwing on non-retryable 403 PERMISSION_DENIED and continues remaining projects', async () => {
      const logs: HandlerLogEntry[] = [];
      const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('metadata.google.internal')) {
          return jsonResponse({ access_token: 'token' });
        }
        if (url.includes('project-alpha-1')) {
          return new Response('forbidden', { status: 403 });
        }
        if (url.includes('project-beta-2') && init?.method === 'GET') {
          return jsonResponse({ billingEnabled: true });
        }
        if (url.includes('project-beta-2') && init?.method === 'PUT') {
          return jsonResponse({ billingEnabled: false });
        }
        throw new Error(`Unexpected: ${url}`);
      });

      const res = await handleBillingBudgetEvent(
        makeCloudEvent({ costAmount: 22, budgetAmount: 20, currencyCode: 'GBP' }),
        {
          env: {
            ...baseEnv,
            DRY_RUN: 'false',
            TARGET_PROJECT_IDS: 'project-alpha-1,project-beta-2',
          },
          fetchImpl: fetchImpl as unknown as typeof fetch,
          log: (e) => logs.push(e),
        },
      );

      expect(res.status).toBe('error');
      expect(res.results).toEqual([
        { projectId: 'project-alpha-1', action: 'error', httpStatus: 403, retryable: false },
        { projectId: 'project-beta-2', action: 'disabled' },
      ]);
      expect(logs.some((l) => l.severity === 'ERROR' && l.httpStatus === 403)).toBe(true);
      expect(logs.some((l) => l.severity === 'CRITICAL' && l.projectId === 'project-beta-2')).toBe(
        true,
      );
    });

    it('throws on transient 5xx Cloud Billing errors so Eventarc retries', async () => {
      const logs: HandlerLogEntry[] = [];
      const fetchImpl = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes('metadata.google.internal')) {
          return jsonResponse({ access_token: 'token' });
        }
        return new Response('service unavailable', { status: 503 });
      });

      await expect(
        handleBillingBudgetEvent(
          makeCloudEvent({ costAmount: 22, budgetAmount: 20, currencyCode: 'GBP' }),
          {
            env: { ...baseEnv, DRY_RUN: 'false' },
            fetchImpl: fetchImpl as unknown as typeof fetch,
            log: (e) => logs.push(e),
          },
        ),
      ).rejects.toThrow(/HTTP 503/);
      expect(logs[0]?.severity).toBe('ERROR');
      expect(logs[0]?.retryable).toBe(true);
    });

    it('surfaces direct API helper errors cleanly', async () => {
      const failFetch = (async () =>
        new Response('boom', { status: 500 })) as unknown as typeof fetch;
      await expect(fetchAccessToken(failFetch)).rejects.toThrow(/HTTP 500/);
      await expect(getProjectBillingInfo('job-finder-503217', 'tok', failFetch)).rejects.toThrow(
        /HTTP 500/,
      );
      await expect(disableProjectBilling('job-finder-503217', 'tok', failFetch)).rejects.toThrow(
        /HTTP 500/,
      );
    });
  });
});

describe('infra/gcp billing kill-switch Terraform invariants (JEF-758)', () => {
  const gcpDir = join(REPO, 'infra/gcp');
  const tfFiles = readdirSync(gcpDir)
    .filter((f) => f.endsWith('.tf'))
    .map((f) => ({ name: f, content: read(`infra/gcp/${f}`) }));
  const allTf = tfFiles.map((f) => f.content).join('\n');
  const killSwitchTf = read('infra/gcp/billing_kill_switch.tf');
  const versionsTf = read('infra/gcp/versions.tf');
  const apisTf = read('infra/gcp/apis.tf');
  const variablesTf = read('infra/gcp/variables.tf');

  it('never manages google_project or google_billing_project_info (prevents re-attach drift)', () => {
    expect(allTf).not.toMatch(/resource\s+"google_project"\s+/);
    expect(allTf).not.toMatch(/resource\s+"google_billing_project_info"\s+/);
  });

  it('enables every required GCP API for budgets, Pub/Sub, Cloud Billing and Cloud Run functions', () => {
    for (const api of [
      'billingbudgets.googleapis.com',
      'pubsub.googleapis.com',
      'cloudbilling.googleapis.com',
      'run.googleapis.com',
      'cloudfunctions.googleapis.com',
      'cloudbuild.googleapis.com',
      'eventarc.googleapis.com',
    ]) {
      expect(apisTf).toContain(`"${api}"`);
    }
  });

  it('configures an aliased google.billing provider with user_project_override and billing_project', () => {
    expect(versionsTf).toMatch(/provider\s+"google"\s*\{[^}]*alias\s*=\s*"billing"[^}]*\}/s);
    expect(versionsTf).toContain('user_project_override = true');
    expect(versionsTf).toContain('billing_project       = var.project_id');
    expect(killSwitchTf).toMatch(
      /resource\s+"google_billing_budget"\s+"monthly_guardrail"\s*\{[^}]*provider\s*=\s*google\.billing/s,
    );
  });

  it('defaults billing_kill_switch_dry_run to true so live deactivation requires explicit opt-in', () => {
    expect(variablesTf).toMatch(
      /variable\s+"billing_kill_switch_dry_run"\s*\{[^}]*default\s*=\s*true/s,
    );
  });

  it('keeps the kill-switch function internal-only and grants least-privilege IAM', () => {
    expect(killSwitchTf).toContain('ingress_settings               = "ALLOW_INTERNAL_ONLY"');
    expect(killSwitchTf).toContain('role    = "roles/billing.projectManager"');
    expect(killSwitchTf).not.toContain('roles/billing.admin');
    expect(killSwitchTf).not.toContain('roles/owner');
    expect(killSwitchTf).not.toContain('roles/editor');
    expect(killSwitchTf).not.toContain('allUsers');
  });
});
