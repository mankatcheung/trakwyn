import { GraphQLError } from 'graphql';
import { builder } from '#src/http/schema/builder.js';
import { ActivityLogRef } from '#src/http/schema/types/ActivityLogType.js';
import { ActivityLogConnectionRef } from '#src/http/schema/types/ActivityLogConnectionType.js';
import { ERROR_CODES } from '#src/use-cases/errors/errorCodes.js';

/** One page of an application's log, newest first (JEF-732). Clients read this. */
builder.queryField('activityLogsPage', (t) =>
  t.field({
    type: ActivityLogConnectionRef,
    args: {
      applicationId: t.arg.id({ required: true }),
      cursor: t.arg.string({ required: false }),
      limit: t.arg.int({ required: false }),
    },
    resolve: async (_root, args, ctx) => {
      if (!ctx.user)
        throw new GraphQLError('Unauthorized', { extensions: { code: ERROR_CODES.UNAUTHORIZED } });
      const { activityLogResolver } = ctx.diScope.cradle;
      return activityLogResolver.getActivityLogsPage(ctx.user.sub, String(args.applicationId), {
        cursor: args.cursor ?? undefined,
        limit: args.limit ?? undefined,
      });
    },
  }),
);

// The whole log in one response. Kept because a shipped mobile build still calls
// it and a store release cannot be rolled back: it goes once those versions are
// out of use (apps/api/CLAUDE.md, "Client compatibility"). New code reads
// `activityLogsPage`.
builder.queryField('activityLogs', (t) =>
  t.field({
    type: [ActivityLogRef],
    deprecationReason: 'Use activityLogsPage, which returns the log a page at a time.',
    args: {
      applicationId: t.arg.id({ required: true }),
    },
    resolve: async (_root, args, ctx) => {
      if (!ctx.user)
        throw new GraphQLError('Unauthorized', { extensions: { code: ERROR_CODES.UNAUTHORIZED } });
      const { activityLogResolver } = ctx.diScope.cradle;
      return activityLogResolver.getActivityLogs(ctx.user.sub, String(args.applicationId));
    },
  }),
);
