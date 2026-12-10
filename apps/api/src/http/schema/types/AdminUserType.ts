import { builder } from '#src/http/schema/builder.js';
import type { AdminUserSummary } from '#src/use-cases/admin/ListAdminUsersUseCase.js';

export const AdminUserRef = builder.objectRef<AdminUserSummary>('AdminUser');
AdminUserRef.implement({
  fields: (t) => ({
    id: t.exposeID('id'),
    email: t.exposeString('email'),
    name: t.exposeString('name', { nullable: true }),
    createdAt: t.field({
      type: 'String',
      resolve: (user) => user.createdAt.toISOString(),
    }),
  }),
});
