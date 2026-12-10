import { builder } from '#src/http/schema/builder.js';
import { PlanEnum, PlanSourceEnum } from '#src/http/schema/types/enums/PlanEnums.js';
import type { AdminUserSummary } from '#src/use-cases/admin/ListAdminUsersUseCase.js';

export const AdminUserRef = builder.objectRef<AdminUserSummary>('AdminUser');
AdminUserRef.implement({
  fields: (t) => ({
    id: t.exposeID('id'),
    email: t.exposeString('email'),
    name: t.exposeString('name', { nullable: true }),
    plan: t.field({
      type: PlanEnum,
      resolve: (user) => user.plan,
    }),
    planSource: t.field({
      type: PlanSourceEnum,
      nullable: true,
      resolve: (user) => user.planSource,
    }),
    planExpiresAt: t.field({
      type: 'String',
      nullable: true,
      resolve: (user) => user.planExpiresAt?.toISOString() ?? null,
    }),
    planRenewsAt: t.field({
      type: 'String',
      nullable: true,
      resolve: (user) => user.planRenewsAt?.toISOString() ?? null,
    }),
    createdAt: t.field({
      type: 'String',
      resolve: (user) => user.createdAt.toISOString(),
    }),
  }),
});
