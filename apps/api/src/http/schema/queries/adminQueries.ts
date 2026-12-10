import { GraphQLError } from 'graphql';
import { builder } from '#src/http/schema/builder.js';
import { AdminUserConnectionRef } from '#src/http/schema/types/AdminUserConnectionType.js';
import { ERROR_CODES } from '#src/use-cases/errors/errorCodes.js';

builder.queryField('adminUsers', (t) =>
  t.field({
    type: AdminUserConnectionRef,
    args: {
      cursor: t.arg.string({ required: false }),
      limit: t.arg.int({ required: false }),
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
      return ctx.diScope.cradle.adminResolver.listUsers(ctx.user.sub, {
        cursor: args.cursor ?? undefined,
        limit: args.limit ?? undefined,
      });
    },
  }),
);
