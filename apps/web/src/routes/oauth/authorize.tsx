import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { McpAuthorizePage } from '../../features/auth/pages/McpAuthorizePage';

// Never throws: a missing or malformed parameter becomes `undefined` and the
// page shows "This authorization request is invalid." A strict schema here made
// every incomplete link (a bookmark, a crawler, a client dropping a parameter)
// a route error. The page checks completeness with `mcpAuthorizeRequestSchema`.
const lenient = <T extends z.ZodType>(schema: T) => schema.optional().catch(undefined);

const searchSchema = z.object({
  client_id: lenient(z.string()),
  redirect_uri: lenient(z.string()),
  response_type: lenient(z.string()),
  scope: lenient(z.string()),
  code_challenge: lenient(z.string()),
  code_challenge_method: lenient(z.string()),
  state: lenient(z.string()),
});

export const Route = createFileRoute('/oauth/authorize')({
  validateSearch: searchSchema,
  ssr: false,
  component: McpAuthorizePage,
});
