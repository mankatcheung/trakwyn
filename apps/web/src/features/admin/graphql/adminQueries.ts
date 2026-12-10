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
        createdAt
      }
      nextCursor
      hasNextPage
      totalCount
    }
  }
`);

export interface AdminUserItem {
  id: string;
  email: string;
  name: string | null;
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
