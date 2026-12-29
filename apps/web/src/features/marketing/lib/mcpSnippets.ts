/**
 * What a visitor copies to connect an MCP client to Trakwyn. One place, so the
 * landing page section (JEF-733) and `/ai-mcp-setup` cannot disagree.
 */

export const MCP_ENDPOINT = 'https://api.trakwyn.com/mcp';

export const CLAUDE_DESKTOP_CURSOR_CONFIG = `{
  "mcpServers": {
    "trakwyn": { "url": "${MCP_ENDPOINT}" }
  }
}`;

export const CLAUDE_CODE_OAUTH_COMMAND = `claude mcp add --transport http trakwyn ${MCP_ENDPOINT}`;

export const TOKEN_CURL_EXAMPLE = `curl -s ${MCP_ENDPOINT} \\
  -H "Authorization: Bearer trakwyn_your_token_here" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;

/** Gemini CLI reads remote servers from `~/.gemini/settings.json`; `httpUrl` is its streamable-HTTP key. */
export const GEMINI_CLI_CONFIG = `{
  "mcpServers": {
    "trakwyn": { "httpUrl": "${MCP_ENDPOINT}", "oauth": { "enabled": true } }
  }
}`;

export const GEMINI_CLI_AUTH_COMMAND = '/mcp auth trakwyn';
