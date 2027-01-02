export interface BudgetNotificationPayload {
  budgetDisplayName?: string;
  costAmount: number;
  budgetAmount: number;
  currencyCode?: string;
  costIntervalStart?: string;
  alertThresholdExceeded?: number;
  forecastThresholdExceeded?: number;
}

export interface BudgetNotificationAttributes {
  billingAccountId?: string;
  budgetId?: string;
}

export type DecodedBudgetNotification =
  | {
      ok: true;
      payload: BudgetNotificationPayload;
      attributes: BudgetNotificationAttributes;
    }
  | {
      ok: false;
      reason: string;
    };

export interface HandlerLogEntry {
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
  event: string;
  message: string;
  [key: string]: unknown;
}

export interface HandleBillingBudgetDeps {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  log?: (entry: HandlerLogEntry) => void;
}

export interface ProjectKillSwitchResult {
  projectId: string;
  action: 'already_disabled' | 'dry_run_would_disable' | 'disabled' | 'error';
  httpStatus?: number;
  retryable?: boolean;
}

export interface HandleBillingBudgetResult {
  status:
    | 'ignored_invalid_payload'
    | 'ignored_billing_account_mismatch'
    | 'ignored_budget_mismatch'
    | 'below_threshold'
    | 'warning'
    | 'dry_run'
    | 'disabled'
    | 'error';
  reason?: string;
  spendRatio?: number;
  dryRun: boolean;
  results?: ProjectKillSwitchResult[];
}

export function parseDryRun(raw: unknown): boolean;
export function parseTargetProjectIds(raw: unknown): string[];
export function parseThresholdRatio(raw: unknown, fallback: number, name: string): number;
export function decodeBudgetNotification(cloudEvent: unknown): DecodedBudgetNotification;
export function fetchAccessToken(fetchImpl?: typeof fetch): Promise<string>;
export function getProjectBillingInfo(
  projectId: string,
  accessToken: string,
  fetchImpl?: typeof fetch,
): Promise<{ billingEnabled: boolean }>;
export function disableProjectBilling(
  projectId: string,
  accessToken: string,
  fetchImpl?: typeof fetch,
): Promise<{ billingEnabled: boolean }>;
export function handleBillingBudgetEvent(
  cloudEvent: unknown,
  deps?: HandleBillingBudgetDeps,
): Promise<HandleBillingBudgetResult>;
