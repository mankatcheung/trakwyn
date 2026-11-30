import { z } from 'zod';

/**
 * A complete OAuth authorization request from an MCP client (PKCE, S256).
 * The route's own search schema never throws (see `routes/oauth/authorize.tsx`),
 * so the page checks the request against this one and shows "invalid" if not.
 */
export const mcpAuthorizeRequestSchema = z.object({
  client_id: z.string(),
  redirect_uri: z.string(),
  response_type: z.literal('code'),
  // Space-delimited (RFC 6749 s3.3): mcp-remote and Claude's connector send
  // "read full". The API resolves it and answers `invalid_scope` itself.
  scope: z.string(),
  code_challenge: z.string(),
  code_challenge_method: z.literal('S256'),
  state: z.string().optional(),
});

export type McpAuthorizeRequest = z.infer<typeof mcpAuthorizeRequestSchema>;
