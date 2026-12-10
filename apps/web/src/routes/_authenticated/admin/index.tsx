import { createFileRoute } from '@tanstack/react-router';
import { adminUsersQueryOptions } from '../../../features/admin/graphql/adminQueries';
import { AdminUsersPage } from '../../../features/admin/pages/AdminUsersPage';

export const Route = createFileRoute('/_authenticated/admin/')({
  loader: async ({ context: { queryClient } }) => {
    try {
      await queryClient.infiniteQuery({ ...adminUsersQueryOptions, staleTime: 'static' });
    } catch {
      // Let AdminUsersPage render the in-shell error state with retry.
    }
  },
  component: AdminUsersPage,
});
