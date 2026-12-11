import { LockIcon } from 'lucide-react';
import type { AdminUserItem, AdminUserPlan } from '#/features/admin/graphql/adminQueries';
import { useLocale } from '#/lib/i18n';

function isPaidPlan(user: AdminUserItem): boolean {
  return user.plan === 'pro' && (user.planSource === 'subscription' || user.planSource === 'pass');
}

const PLAN_SOURCE_LABEL_KEY = {
  subscription: 'admin.planSourceSubscription',
  pass: 'admin.planSourcePass',
  trial: 'admin.planSourceTrial',
  grant: 'admin.planSourceGrant',
} as const;

function formatPlanDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function AdminUserPlanBadge({ user }: { user: AdminUserItem }) {
  const { t, locale } = useLocale();
  const isPro = user.plan === 'pro';
  const sourceKey = isPro && user.planSource ? PLAN_SOURCE_LABEL_KEY[user.planSource] : null;

  let dateLabel: string | null = null;
  if (isPro) {
    if (user.planSource === 'subscription' && user.planRenewsAt) {
      dateLabel = t('admin.planRenewsOn', { date: formatPlanDate(user.planRenewsAt, locale) });
    } else if (user.planExpiresAt) {
      const key = user.planSource === 'subscription' ? 'admin.planEndsOn' : 'admin.planExpiresOn';
      dateLabel = t(key, { date: formatPlanDate(user.planExpiresAt, locale) });
    }
  }

  return (
    <div className="inline-flex flex-col items-end gap-0.5 sm:items-start">
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <span
          data-testid={`admin-user-plan-${user.id}`}
          className={
            isPro
              ? 'inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
              : 'inline-flex items-center rounded-full border border-stone-200 bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700 dark:border-stone-600 dark:bg-stone-700/70 dark:text-stone-300'
          }
        >
          {isPro ? t('admin.planPro') : t('admin.planFree')}
        </span>
        {sourceKey && (
          <span className="text-xs text-stone-500 dark:text-stone-400">{t(sourceKey)}</span>
        )}
      </div>
      {dateLabel && (
        <span
          data-testid={`admin-user-plan-date-${user.id}`}
          className="text-xs text-stone-500 dark:text-stone-400"
        >
          {dateLabel}
        </span>
      )}
    </div>
  );
}

interface AdminUserPlanActionProps {
  user: AdminUserItem;
  isUpdating: boolean;
  disabled: boolean;
  onChangePlan: (userId: string, plan: AdminUserPlan) => void;
}

export function AdminUserPlanAction({
  user,
  isUpdating,
  disabled,
  onChangePlan,
}: AdminUserPlanActionProps) {
  const { t } = useLocale();

  if (isPaidPlan(user)) {
    return (
      <span
        title={t('admin.planManagedByBillingHint')}
        className="inline-flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400"
      >
        <LockIcon size={12} aria-hidden="true" />
        {t('admin.planManagedByBilling')}
      </span>
    );
  }

  const nextPlan: AdminUserPlan = user.plan === 'free' ? 'pro' : 'free';
  const label = user.plan === 'free' ? t('admin.upgradeToPro') : t('admin.setToFree');

  return (
    <button
      type="button"
      disabled={disabled || isUpdating}
      onClick={() => onChangePlan(user.id, nextPlan)}
      className={
        user.plan === 'free'
          ? 'rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600'
          : 'rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium whitespace-nowrap text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-50 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700'
      }
    >
      {isUpdating ? t('admin.updatingPlan') : label}
    </button>
  );
}
