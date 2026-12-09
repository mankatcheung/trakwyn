import type { McpOAuthAuthorizationCode } from '#src/domain/mcpOAuth/McpOAuthAuthorizationCode.js';

export interface CreateMcpOAuthAuthorizationCodeData {
  id: string;
  codeHash: string;
  familyId: string;
  clientId: string;
  userId: string;
  redirectUri: string;
  scope: McpOAuthAuthorizationCode['scope'];
  codeChallenge: string;
  codeChallengeMethod: 'S256';
  expiresAt: Date;
}

export interface IMcpOAuthAuthorizationCodeRepository {
  create(data: CreateMcpOAuthAuthorizationCodeData): Promise<McpOAuthAuthorizationCode>;
  findByCodeHash(codeHash: string): Promise<McpOAuthAuthorizationCode | null>;
  consume(id: string, consumedAt: Date): Promise<boolean>;
  /**
   * Expires the user's unconsumed, unexpired codes at `now`, so none can be
   * exchanged afterwards. Expired rather than consumed: the exchange reads a
   * consumed code as a leaked one and revokes its grant (JEF-747).
   */
  expirePendingForUser(userId: string, now: Date): Promise<void>;
}
