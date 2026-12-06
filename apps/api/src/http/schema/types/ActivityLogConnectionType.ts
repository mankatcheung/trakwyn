import { builder } from '#src/http/schema/builder.js';
import { ActivityLogRef } from '#src/http/schema/types/ActivityLogType.js';
import type { ActivityLogConnectionDTO } from '#src/interface-adapters/mappers/ActivityLogMapper.js';

export const ActivityLogConnectionRef =
  builder.objectRef<ActivityLogConnectionDTO>('ActivityLogConnection');
ActivityLogConnectionRef.implement({
  fields: (t) => ({
    items: t.expose('items', { type: [ActivityLogRef] }),
    nextCursor: t.exposeString('nextCursor', { nullable: true }),
    hasNextPage: t.exposeBoolean('hasNextPage'),
  }),
});
