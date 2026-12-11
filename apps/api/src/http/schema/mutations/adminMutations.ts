import { GraphQLError } from 'graphql';
import { builder } from '#src/http/schema/builder.js';
import { AdminUserRef } from '#src/http/schema/types/AdminUserType.js';
import { PlanEnum } from '#src/http/schema/types/enums/PlanEnums.js';
import { ERROR_CODES } from '#src/use-cases/errors/errorCodes.js';

builder.mutationField('adminSetUserPlan', (t) =>
  t.field({
    type: AdminUserRef,
    description:
      'Grants Pro or reverts a non-paid Pro user to Free from the admin portal (JEF-753). Refuses accounts with an active paid subscription or pass.',
    args: {
      userId: t.arg.id({ required: true }),
      plan: t.arg({ type: PlanEnum, required: true }),
    },
    resolve: async (_root, args, ctx) => {
      if (!ctx.user) {
        throw new GraphQLError('Unauthorized', { extensions: { code: ERROR_CODES.UNAUTHORIZED } });
      }
      // API tokens (MCP/CLI) carry no session id; admin portal requires a user session.
      if (!ctx.user.sid) {
        throw new GraphQLError('Admin access required', {
          extensions: { code: ERROR_CODES.FORBIDDEN },
        });
      }
      return ctx.diScope.cradle.adminResolver.setUserPlan(
        ctx.user.sub,
        String(args.userId),
        args.plan,
      );
    },
  }),
);
