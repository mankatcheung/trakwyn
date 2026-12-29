import type { ReactNode } from 'react';
import { CodeBlock } from '#/features/marketing/components/CodeBlock';
import {
  GEMINI_CLI_AUTH_COMMAND,
  GEMINI_CLI_CONFIG,
  MCP_ENDPOINT,
} from '#/features/marketing/lib/mcpSnippets';
import { useLocale } from '#/lib/i18n';

function ClientGuide({
  id,
  title,
  intro,
  steps,
  note,
  children,
}: {
  id: string;
  title: string;
  intro?: string;
  steps: string[];
  note?: string;
  children?: ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-24">
      <h4 className="text-sm font-medium text-stone-700 dark:text-stone-300">{title}</h4>
      {intro && <p className="mt-2 text-sm/relaxed text-stone-700 dark:text-stone-300">{intro}</p>}
      <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5 text-sm/relaxed text-stone-700 dark:text-stone-300">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {children}
      {note && <p className="mt-2 text-xs/relaxed text-stone-600 dark:text-stone-400">{note}</p>}
    </div>
  );
}

/**
 * Step-by-step MCP setup for the chat apps (JEF-756): the Claude app, the
 * ChatGPT app and Gemini. Claude Code and Claude Desktop / Cursor keep their
 * snippets on the page itself.
 */
export function McpClientGuides() {
  const { t } = useLocale();
  const keys = (prefix: string, count: number) =>
    Array.from({ length: count }, (_, i) => t(`guides.aiMcpSetup.${prefix}${i + 1}`));

  return (
    <div className="mt-8 flex flex-col gap-8">
      <ClientGuide
        id="claude-app"
        title={t('guides.aiMcpSetup.claudeAppTitle')}
        steps={keys('claudeAppStep', 5)}
        note={t('guides.aiMcpSetup.claudeAppNote')}
      >
        <code className="mt-3 block rounded-lg bg-stone-100 px-3 py-2 text-sm break-all text-stone-900 dark:bg-stone-800 dark:text-stone-100">
          {MCP_ENDPOINT}
        </code>
      </ClientGuide>

      <ClientGuide
        id="chatgpt-app"
        title={t('guides.aiMcpSetup.chatgptTitle')}
        steps={keys('chatgptStep', 5)}
        note={t('guides.aiMcpSetup.chatgptNote')}
      >
        <code className="mt-3 block rounded-lg bg-stone-100 px-3 py-2 text-sm break-all text-stone-900 dark:bg-stone-800 dark:text-stone-100">
          {MCP_ENDPOINT}
        </code>
      </ClientGuide>

      <ClientGuide
        id="gemini"
        title={t('guides.aiMcpSetup.geminiTitle')}
        intro={t('guides.aiMcpSetup.geminiIntro')}
        steps={keys('geminiStep', 3)}
        note={t('guides.aiMcpSetup.geminiNote')}
      >
        <div className="mt-3 flex flex-col gap-2">
          <CodeBlock>{GEMINI_CLI_CONFIG}</CodeBlock>
          <CodeBlock>{GEMINI_CLI_AUTH_COMMAND}</CodeBlock>
        </div>
      </ClientGuide>
    </div>
  );
}
