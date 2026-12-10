import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheckIcon, UsersIcon } from 'lucide-react';
import {
  AdminUserPlanAction,
  AdminUserPlanBadge,
} from '#/features/admin/components/AdminUserPlanCell';
import {
  ADMIN_SET_USER_PLAN_MUTATION,
  adminUsersQueryOptions,
  type AdminSetUserPlanResponse,
  type AdminUserPlan,
} from '#/features/admin/graphql/adminQueries';
import { gqlClient } from '#/graphql/client';
import { useLocale } from '#/lib/i18n';

function formatCreatedAt(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function AdminUsersPage() {
  const { t, locale } = useLocale();
  const queryClient = useQueryClient();
  const {
    data,
    isLoading,
    isError,
    isFetchNextPageError,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteQuery(adminUsersQueryOptions);

  const planMutation = useMutation({
    mutationFn: async ({ userId, plan }: { userId: string; plan: AdminUserPlan }) =>
      (await gqlClient.request(ADMIN_SET_USER_PLAN_MUTATION, {
        userId,
        plan,
      })) as AdminSetUserPlanResponse,
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: adminUsersQueryOptions.queryKey });
    },
  });

  const users = data?.pages.flatMap((page) => page.adminUsers.items) ?? [];
  const totalCount = data?.pages[0]?.adminUsers.totalCount ?? 0;
  const updatingUserId = planMutation.isPending ? planMutation.variables?.userId : null;

  function handleChangePlan(userId: string, plan: AdminUserPlan) {
    planMutation.mutate({ userId, plan });
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheckIcon size={20} className="text-blue-600 dark:text-blue-400" />
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
              {t('admin.usersTitle')}
            </h1>
          </div>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            {t('admin.usersSubtitle')}
          </p>
        </div>
        {!isLoading && !(isError && users.length === 0) && (
          <span
            data-testid="admin-users-count"
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-medium text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
          >
            <UsersIcon size={14} />
            {t('admin.totalUsers', { count: totalCount })}
          </span>
        )}
      </div>

      {planMutation.isError && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
        >
          <span>{t('admin.planUpdateError')}</span>
          <button
            type="button"
            onClick={() => planMutation.reset()}
            className="text-xs font-medium underline hover:no-underline"
          >
            {t('common.close')}
          </button>
        </div>
      )}

      {isLoading ? (
        <div
          data-testid="admin-users-loading"
          className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-800"
        >
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-10 animate-pulse rounded-lg bg-stone-100 dark:bg-stone-700/60"
            />
          ))}
        </div>
      ) : isError && users.length === 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/50 dark:bg-red-950/30"
        >
          <p className="text-sm text-red-700 dark:text-red-300">{t('admin.usersLoadError')}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-red-700"
          >
            {t('common.tryAgain')}
          </button>
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-10 text-center dark:border-stone-700 dark:bg-stone-800">
          <p className="text-sm text-stone-500 dark:text-stone-400">{t('admin.usersEmpty')}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs dark:border-stone-700 dark:bg-stone-800">
          {/* Desktop / tablet table */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="min-w-full divide-y divide-stone-200 text-left text-sm dark:divide-stone-700">
              <thead className="bg-stone-50 text-xs font-medium tracking-wider text-stone-500 uppercase dark:bg-stone-900/40 dark:text-stone-400">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.columnName')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.columnEmail')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.columnPlan')}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t('admin.columnCreated')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    {t('admin.columnActions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-stone-700">
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="transition-colors hover:bg-stone-50/70 dark:hover:bg-stone-700/30"
                  >
                    <td className="px-4 py-3 font-medium text-stone-900 dark:text-stone-100">
                      {user.name?.trim() || (
                        <span className="font-normal text-stone-400 dark:text-stone-500">
                          {t('admin.unnamedUser')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-700 dark:text-stone-300">{user.email}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <AdminUserPlanBadge user={user} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-stone-500 dark:text-stone-400">
                      {formatCreatedAt(user.createdAt, locale)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <AdminUserPlanAction
                        user={user}
                        isUpdating={updatingUserId === user.id}
                        disabled={planMutation.isPending}
                        onChangePlan={handleChangePlan}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Narrow / mobile stacked list */}
          <ul className="divide-y divide-stone-200 sm:hidden dark:divide-stone-700">
            {users.map((user) => (
              <li key={user.id} className="space-y-2 px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-stone-900 dark:text-stone-100">
                      {user.name?.trim() || (
                        <span className="font-normal text-stone-400 dark:text-stone-500">
                          {t('admin.unnamedUser')}
                        </span>
                      )}
                    </div>
                    <div className="truncate text-sm text-stone-700 dark:text-stone-300">
                      {user.email}
                    </div>
                  </div>
                  <AdminUserPlanBadge user={user} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs text-stone-500 dark:text-stone-400">
                    {formatCreatedAt(user.createdAt, locale)}
                  </div>
                  <AdminUserPlanAction
                    user={user}
                    isUpdating={updatingUserId === user.id}
                    disabled={planMutation.isPending}
                    onChangePlan={handleChangePlan}
                  />
                </div>
              </li>
            ))}
          </ul>

          {(hasNextPage || isFetchNextPageError) && (
            <div className="border-t border-stone-200 bg-stone-50/60 px-4 py-3 text-center dark:border-stone-700 dark:bg-stone-900/30">
              {isFetchNextPageError && (
                <p role="alert" className="mb-2 text-xs text-red-600 dark:text-red-400">
                  {t('admin.usersLoadError')}
                </p>
              )}
              <button
                type="button"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
                className="rounded-lg border border-stone-300 bg-white px-4 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-50 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
              >
                {isFetchingNextPage
                  ? t('common.loading')
                  : isFetchNextPageError
                    ? t('common.tryAgain')
                    : t('admin.loadMore')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
