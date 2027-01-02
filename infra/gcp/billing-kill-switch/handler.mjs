const METADATA_TOKEN_URL =
  'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';
const CLOUD_BILLING_API_ORIGIN = 'https://cloudbilling.googleapis.com/v1';
const GCP_PROJECT_ID_PATTERN = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
const DEFAULT_WARNING_THRESHOLD_RATIO = 0.8;
const DEFAULT_KILL_THRESHOLD_RATIO = 1.0;
const METADATA_TIMEOUT_MS = 10_000;
const BILLING_API_TIMEOUT_MS = 15_000;

/**
 * Fail-safe parser for DRY_RUN: only an explicit "false" (case-insensitive)
 * enables live billing deactivation. Missing, empty, or typoed values stay in
 * dry-run mode.
 */
export function parseDryRun(raw) {
  if (typeof raw !== 'string') return true;
  return raw.trim().toLowerCase() !== 'false';
}

export function parseTargetProjectIds(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new Error('TARGET_PROJECT_IDS must list at least one GCP project ID.');
  }

  const ids = [
    ...new Set(
      raw
        .split(',')
        .map((id) => id.trim())
        .filter((id) => id.length > 0),
    ),
  ];

  if (ids.length === 0) {
    throw new Error('TARGET_PROJECT_IDS must list at least one GCP project ID.');
  }

  for (const id of ids) {
    if (!GCP_PROJECT_ID_PATTERN.test(id)) {
      throw new Error(`Invalid GCP project ID in TARGET_PROJECT_IDS: "${id}".`);
    }
  }

  return ids;
}

export function parseThresholdRatio(raw, fallback, name) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  const value = Number(String(raw).trim());
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a positive finite number.`);
  }
  return value;
}

/**
 * Decodes and validates a Cloud Billing budget Pub/Sub CloudEvent payload
 * (schemaVersion 1.0).
 */
export function decodeBudgetNotification(cloudEvent) {
  const message = cloudEvent?.data?.message;
  const encodedData = message?.data;

  if (typeof encodedData !== 'string' || encodedData.trim() === '') {
    return { ok: false, reason: 'Missing base64 Pub/Sub message data.' };
  }

  const trimmed = encodedData.trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(trimmed) || trimmed.length % 4 !== 0) {
    return { ok: false, reason: 'Pub/Sub message data is not valid base64.' };
  }

  let parsed;
  try {
    const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
    parsed = JSON.parse(decoded);
  } catch {
    return { ok: false, reason: 'Pub/Sub message data is not valid UTF-8 JSON.' };
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'Budget notification payload must be a JSON object.' };
  }

  const { costAmount, budgetAmount } = parsed;
  if (typeof costAmount !== 'number' || !Number.isFinite(costAmount)) {
    return { ok: false, reason: 'Budget payload has invalid or missing costAmount.' };
  }
  if (typeof budgetAmount !== 'number' || !Number.isFinite(budgetAmount) || budgetAmount <= 0) {
    return { ok: false, reason: 'Budget payload has invalid or missing budgetAmount.' };
  }

  const rawAttributes = message?.attributes;
  const attributes =
    rawAttributes !== null && typeof rawAttributes === 'object' && !Array.isArray(rawAttributes)
      ? rawAttributes
      : {};

  return {
    ok: true,
    payload: {
      budgetDisplayName:
        typeof parsed.budgetDisplayName === 'string'
          ? parsed.budgetDisplayName.slice(0, 120)
          : undefined,
      costAmount,
      budgetAmount,
      currencyCode:
        typeof parsed.currencyCode === 'string' ? parsed.currencyCode.slice(0, 12) : undefined,
      costIntervalStart:
        typeof parsed.costIntervalStart === 'string'
          ? parsed.costIntervalStart.slice(0, 64)
          : undefined,
      alertThresholdExceeded:
        typeof parsed.alertThresholdExceeded === 'number' &&
        Number.isFinite(parsed.alertThresholdExceeded)
          ? parsed.alertThresholdExceeded
          : undefined,
      forecastThresholdExceeded:
        typeof parsed.forecastThresholdExceeded === 'number' &&
        Number.isFinite(parsed.forecastThresholdExceeded)
          ? parsed.forecastThresholdExceeded
          : undefined,
    },
    attributes: {
      billingAccountId:
        typeof attributes.billingAccountId === 'string' ? attributes.billingAccountId : undefined,
      budgetId: typeof attributes.budgetId === 'string' ? attributes.budgetId : undefined,
    },
  };
}

class BillingApiError extends Error {
  constructor(message, { status, retryable }) {
    super(message);
    this.name = 'BillingApiError';
    this.status = status;
    this.retryable = retryable;
  }
}

export async function fetchAccessToken(fetchImpl = fetch) {
  const response = await fetchImpl(METADATA_TOKEN_URL, {
    method: 'GET',
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(METADATA_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new BillingApiError(
      `Metadata server token request failed with HTTP ${response.status}.`,
      {
        status: response.status,
        retryable: response.status >= 500 || response.status === 429,
      },
    );
  }

  const body = await response.json();
  if (typeof body?.access_token !== 'string' || body.access_token.length === 0) {
    throw new BillingApiError('Metadata server response omitted access_token.', {
      status: 500,
      retryable: true,
    });
  }

  return body.access_token;
}

export async function getProjectBillingInfo(projectId, accessToken, fetchImpl = fetch) {
  const url = `${CLOUD_BILLING_API_ORIGIN}/projects/${encodeURIComponent(projectId)}/billingInfo`;
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(BILLING_API_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new BillingApiError(
      `Cloud Billing getBillingInfo failed for ${projectId} with HTTP ${response.status}.`,
      {
        status: response.status,
        retryable: response.status >= 500 || response.status === 429,
      },
    );
  }

  const body = await response.json();
  return {
    billingEnabled: Boolean(body?.billingEnabled),
  };
}

export async function disableProjectBilling(projectId, accessToken, fetchImpl = fetch) {
  const url = `${CLOUD_BILLING_API_ORIGIN}/projects/${encodeURIComponent(projectId)}/billingInfo`;
  const response = await fetchImpl(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ billingAccountName: '' }),
    signal: AbortSignal.timeout(BILLING_API_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new BillingApiError(
      `Cloud Billing updateBillingInfo failed for ${projectId} with HTTP ${response.status}.`,
      {
        status: response.status,
        retryable: response.status >= 500 || response.status === 429,
      },
    );
  }

  const body = await response.json();
  return {
    billingEnabled: Boolean(body?.billingEnabled),
  };
}

function defaultLogger(entry) {
  // Structured JSON on stdout/stderr is parsed natively by Cloud Logging
  // (including severity) and escapes control characters safely.
  const line = JSON.stringify(entry);
  if (entry.severity === 'ERROR' || entry.severity === 'CRITICAL') {
    process.stderr.write(`${line}\n`);
  } else {
    process.stdout.write(`${line}\n`);
  }
}

export async function handleBillingBudgetEvent(cloudEvent, deps = {}) {
  const env = deps.env ?? process.env;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const log = deps.log ?? defaultLogger;

  const dryRun = parseDryRun(env.DRY_RUN);
  const targetProjectIds = parseTargetProjectIds(env.TARGET_PROJECT_IDS);
  const warningThresholdRatio = parseThresholdRatio(
    env.WARNING_THRESHOLD_RATIO,
    DEFAULT_WARNING_THRESHOLD_RATIO,
    'WARNING_THRESHOLD_RATIO',
  );
  const killThresholdRatio = parseThresholdRatio(
    env.KILL_THRESHOLD_RATIO,
    DEFAULT_KILL_THRESHOLD_RATIO,
    'KILL_THRESHOLD_RATIO',
  );
  const expectedBillingAccountId =
    typeof env.EXPECTED_BILLING_ACCOUNT_ID === 'string' &&
    env.EXPECTED_BILLING_ACCOUNT_ID.trim() !== ''
      ? env.EXPECTED_BILLING_ACCOUNT_ID.trim()
      : undefined;
  const expectedBudgetId =
    typeof env.EXPECTED_BUDGET_ID === 'string' && env.EXPECTED_BUDGET_ID.trim() !== ''
      ? env.EXPECTED_BUDGET_ID.trim()
      : undefined;

  const decoded = decodeBudgetNotification(cloudEvent);
  if (!decoded.ok) {
    log({
      severity: 'ERROR',
      event: 'billing_kill_switch_invalid_payload',
      message: decoded.reason,
      dryRun,
    });
    return { status: 'ignored_invalid_payload', reason: decoded.reason, dryRun };
  }

  const { payload, attributes } = decoded;
  if (expectedBillingAccountId && attributes.billingAccountId !== expectedBillingAccountId) {
    log({
      severity: 'WARNING',
      event: 'billing_kill_switch_account_mismatch',
      message: 'Ignoring budget notification with missing or unexpected billingAccountId.',
      dryRun,
    });
    return { status: 'ignored_billing_account_mismatch', dryRun };
  }

  if (expectedBudgetId && attributes.budgetId !== expectedBudgetId) {
    log({
      severity: 'WARNING',
      event: 'billing_kill_switch_budget_mismatch',
      message: 'Ignoring budget notification with missing or unexpected budgetId.',
      dryRun,
    });
    return { status: 'ignored_budget_mismatch', dryRun };
  }

  const spendRatio = payload.costAmount / payload.budgetAmount;
  const baseContext = {
    budgetDisplayName: payload.budgetDisplayName,
    costAmount: payload.costAmount,
    budgetAmount: payload.budgetAmount,
    currencyCode: payload.currencyCode,
    costIntervalStart: payload.costIntervalStart,
    spendRatio: Number(spendRatio.toFixed(4)),
    warningThresholdRatio,
    killThresholdRatio,
    dryRun,
    targetProjectIds,
  };

  if (spendRatio < killThresholdRatio) {
    const isWarning = spendRatio >= warningThresholdRatio;
    log({
      severity: isWarning ? 'WARNING' : 'INFO',
      event: isWarning ? 'billing_budget_warning_threshold' : 'billing_budget_below_threshold',
      message: isWarning
        ? 'Monthly GCP spend crossed the warning threshold; billing remains enabled.'
        : 'Monthly GCP spend is below the kill-switch threshold; no action taken.',
      ...baseContext,
    });
    return {
      status: isWarning ? 'warning' : 'below_threshold',
      spendRatio,
      dryRun,
    };
  }

  let accessToken;
  try {
    accessToken = await fetchAccessToken(fetchImpl);
  } catch (err) {
    const retryable = err instanceof BillingApiError ? err.retryable : true;
    log({
      severity: 'ERROR',
      event: 'billing_kill_switch_token_error',
      message: err instanceof Error ? err.message : 'Failed to obtain metadata access token.',
      retryable,
      ...baseContext,
    });
    if (retryable) throw err;
    return { status: 'error', reason: 'token_error', dryRun };
  }

  const results = [];
  let retryableError = null;

  for (const projectId of targetProjectIds) {
    try {
      const billingInfo = await getProjectBillingInfo(projectId, accessToken, fetchImpl);

      if (!billingInfo.billingEnabled) {
        log({
          severity: 'INFO',
          event: 'billing_kill_switch_already_disabled',
          message: `Billing is already disabled for project ${projectId}.`,
          projectId,
          ...baseContext,
        });
        results.push({ projectId, action: 'already_disabled' });
        continue;
      }

      if (dryRun) {
        log({
          severity: 'WARNING',
          event: 'billing_kill_switch_dry_run',
          message: `DRY_RUN is enabled; would disable billing for project ${projectId}.`,
          projectId,
          billingEnabled: true,
          ...baseContext,
        });
        results.push({ projectId, action: 'dry_run_would_disable' });
        continue;
      }

      await disableProjectBilling(projectId, accessToken, fetchImpl);
      log({
        severity: 'CRITICAL',
        event: 'billing_kill_switch_disabled_billing',
        message: `Disabled billing for project ${projectId} after monthly spend reached threshold.`,
        projectId,
        ...baseContext,
      });
      results.push({ projectId, action: 'disabled' });
    } catch (err) {
      const isApiError = err instanceof BillingApiError;
      const retryable = isApiError ? err.retryable : true;
      const status = isApiError ? err.status : undefined;
      log({
        severity: 'ERROR',
        event: 'billing_kill_switch_project_error',
        message: err instanceof Error ? err.message : `Failed handling project ${projectId}.`,
        projectId,
        httpStatus: status,
        retryable,
        ...baseContext,
      });
      results.push({ projectId, action: 'error', httpStatus: status, retryable });
      if (retryable && retryableError === null) {
        retryableError = err;
      }
    }
  }

  if (retryableError !== null) {
    throw retryableError;
  }

  const hasError = results.some((r) => r.action === 'error');
  return {
    status: hasError ? 'error' : dryRun ? 'dry_run' : 'disabled',
    spendRatio,
    dryRun,
    results,
  };
}
