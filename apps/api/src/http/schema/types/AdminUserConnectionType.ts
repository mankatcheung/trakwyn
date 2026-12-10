import { builder } from '#src/http/schema/builder.js';
import { AdminUserRef } from '#src/http/schema/types/AdminUserType.js';
import type { ListAdminUsersOutput } from '#src/use-cases/admin/ListAdminUsersUseCase.js';

export const AdminUserConnectionRef =
  builder.objectRef<ListAdminUsersOutput>('AdminUserConnection');
AdminUserConnectionRef.implement({
  fields: (t) => ({
    items: t.expose('items', { type: [AdminUserRef] }),
    nextCursor: t.exposeString('nextCursor', { nullable: true }),
    hasNextPage: t.exposeBoolean('hasNextPage'),
    totalCount: t.exposeInt('totalCount'),
  }),
});
