import { infiniteQueryOptions } from '@tanstack/react-query';
import { graphql } from '#/graphql/generated';
import { gqlClient } from '#/graphql/client';

export const ADMIN_USERS_PAGE_SIZE = 25;

export const ADMIN_USERS_QUERY = graphql(`
  query AdminUsers($cursor: String, $limit: Int) {
    adminUsers(cursor: $cursor, limit: $limit) {
      items {
        id
        email
        name
        plan
        planSource
        planExpiresAt
        planRenewsAt
        createdAt
      }
      nextCursor
      hasNextPage
      totalCount
    }
  }
`);

export const ADMIN_SET_USER_PLAN_MUTATION = graphql(`
  mutation AdminSetUserPlan($userId: ID!, $plan: Plan!) {
    adminSetUserPlan(userId: $userId, plan: $plan) {
      id
      email
      name
      plan
      planSource
      planExpiresAt
      createdAt
    }
  }
`);

export type AdminUserPlan = 'free' | 'pro';
export type AdminUserPlanSource = 'subscription' | 'pass' | 'trial' | 'grant';

export interface AdminUserItem {
  id: string;
  email: string;
  name: string | null;
  plan: AdminUserPlan;
  planSource: AdminUserPlanSource | null;
  planExpiresAt: string | null;
  planRenewsAt: string | null;
  createdAt: string;
}

export interface AdminUsersPageResponse {
  adminUsers: {
    items: AdminUserItem[];
    nextCursor: string | null;
    hasNextPage: boolean;
    totalCount: number;
  };
}

export interface AdminSetUserPlanResponse {
  adminSetUserPlan: AdminUserItem;
}

export const adminUsersQueryOptions = infiniteQueryOptions({
  queryKey: ['admin', 'users'] as const,
  initialPageParam: undefined as string | undefined,
  queryFn: async ({ pageParam }) =>
    (await gqlClient.request(ADMIN_USERS_QUERY, {
      cursor: pageParam ?? null,
      limit: ADMIN_USERS_PAGE_SIZE,
    })) as AdminUsersPageResponse,
  getNextPageParam: (lastPage) =>
    lastPage.adminUsers.hasNextPage ? (lastPage.adminUsers.nextCursor ?? undefined) : undefined,
});
