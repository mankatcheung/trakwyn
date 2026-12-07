import { useState, type KeyboardEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Check, Copy, Plug } from 'lucide-react';
import { CodeBlock } from '#/features/marketing/components/CodeBlock';
import { SkillCards } from '#/features/marketing/components/SkillCards';
import {
  CLAUDE_CODE_OAUTH_COMMAND,
  CLAUDE_DESKTOP_CURSOR_CONFIG,
  MCP_ENDPOINT,
} from '#/features/marketing/lib/mcpSnippets';
import { useLocale } from '#/lib/i18n';

type ClientId = 'claudeCode' | 'desktop' | 'other';

const CLIENTS: Array<{
  id: ClientId;
  labelKey: string;
  noteKey: string;
  snippet: string;
}> = [
  {
    id: 'claudeCode',
    labelKey: 'landing.mcp.tabClaudeCode',
    noteKey: 'landing.mcp.noteClaudeCode',
    snippet: CLAUDE_CODE_OAUTH_COMMAND,
  },
  {
    id: 'desktop',
    labelKey: 'landing.mcp.tabDesktop',
    noteKey: 'landing.mcp.noteDesktop',
    snippet: CLAUDE_DESKTOP_CURSOR_CONFIG,
  },
  {
    id: 'other',
    labelKey: 'landing.mcp.tabOther',
    noteKey: 'landing.mcp.noteOther',
    snippet: MCP_ENDPOINT,
  },
];

const tabDomId = (id: ClientId): string => `mcp-tab-${id}`;

/** The tab a key moves to (ARIA tabs pattern: arrows wrap, Home and End jump), if it moves. */
function tabAfterKey(key: string, from: number): number | undefined {
  const last = CLIENTS.length - 1;
  if (key === 'ArrowRight') return from === last ? 0 : from + 1;
  if (key === 'ArrowLeft') return from === 0 ? last : from - 1;
  if (key === 'Home') return 0;
  if (key === 'End') return last;
  return undefined;
}

/** How long "Copied" stays on the button. */
const COPIED_MS = 2000;

/**
 * Landing-page section for people who use their own AI agent (JEF-733): how to
 * connect it over MCP, and agent skills to download. The details (OAuth, API
 * tokens, revoking) stay on `/ai-mcp-setup`, which this links to.
 *
 * @category Marketing
 */
export function McpSection() {
  const { t } = useLocale();
  const [selected, setSelected] = useState<ClientId>('claudeCode');
  const [copied, setCopied] = useState(false);
  const active = CLIENTS.find((client) => client.id === selected) ?? CLIENTS[0];

  function select(id: ClientId) {
    setSelected(id);
    setCopied(false);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const from = CLIENTS.findIndex((client) => client.id === selected);
    const to = tabAfterKey(event.key, from);
    if (to === undefined) return;
    event.preventDefault();
    select(CLIENTS[to].id);
    document.getElementById(tabDomId(CLIENTS[to].id))?.focus();
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(active.snippet);
    } catch {
      // Clipboard access can be refused (an insecure page, a denied permission).
      // The snippet stays selectable, so the visitor can still copy it by hand.
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), COPIED_MS);
  }

  return (
    <section
      id="ai-agent"
      aria-labelledby="mcp-heading"
      className="scroll-mt-16 bg-stone-100 py-18 sm:py-24 dark:bg-stone-800/30"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/30">
              <Plug className="size-5 text-stone-500 dark:text-stone-400" />
            </span>
            <span className="text-sm font-medium text-stone-700 dark:text-stone-300">
              {t('landing.mcp.eyebrow')}
            </span>
          </div>
          <h2
            id="mcp-heading"
            className="mt-5 text-3xl font-medium tracking-tight text-stone-900 sm:text-4xl dark:text-stone-100"
          >
            {t('landing.mcp.title')}
          </h2>
          <p className="mt-4 text-lg/8 text-stone-600 dark:text-stone-400">
            {t('landing.mcp.description')}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="min-w-0">
            <h3 className="text-lg font-medium text-stone-900 dark:text-stone-100">
              {t('landing.mcp.connectTitle')}
            </h3>
            <div
              role="tablist"
              aria-label={t('landing.mcp.connectTitle')}
              onKeyDown={onTabKeyDown}
              className="mt-4 flex flex-wrap gap-1 border-b border-stone-200 dark:border-stone-700"
            >
              {CLIENTS.map((client) => {
                const isActive = client.id === selected;
                return (
                  <button
                    key={client.id}
                    type="button"
                    role="tab"
                    id={tabDomId(client.id)}
                    aria-selected={isActive}
                    aria-controls="mcp-tabpanel"
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => select(client.id)}
                    className={
                      isActive
                        ? 'border-b-2 border-blue-800 px-3.5 py-2.5 text-sm font-medium text-stone-900 dark:text-stone-100'
                        : 'px-3.5 py-2.5 text-sm text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                    }
                  >
                    {t(client.labelKey)}
                  </button>
                );
              })}
            </div>
            <div
              role="tabpanel"
              id="mcp-tabpanel"
              aria-labelledby={tabDomId(active.id)}
              className="mt-4"
            >
              <CodeBlock>{active.snippet}</CodeBlock>
              <div className="mt-3 flex items-start justify-between gap-4">
                <p className="text-sm text-stone-600 dark:text-stone-400">{t(active.noteKey)}</p>
                <button
                  type="button"
                  onClick={copySnippet}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-600 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  {copied ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : (
                    <Copy className="size-4" aria-hidden="true" />
                  )}
                  <span aria-live="polite">
                    {copied ? t('landing.mcp.copied') : t('common.copy')}
                  </span>
                </button>
              </div>
            </div>
            <Link
              to="/ai-mcp-setup"
              className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-blue-800 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
            >
              {t('landing.mcp.setupLink')}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="min-w-0">
            <h3 className="text-lg font-medium text-stone-900 dark:text-stone-100">
              {t('landing.mcp.skillsTitle')}
            </h3>
            <p className="mt-2 mb-4 text-sm/relaxed text-stone-600 dark:text-stone-400">
              {t('landing.mcp.skillsDescription')}
            </p>
            <SkillCards />
          </div>
        </div>
      </div>
    </section>
  );
}
