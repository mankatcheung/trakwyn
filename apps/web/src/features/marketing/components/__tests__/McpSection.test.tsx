import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import en from '#/i18n/en.json';
import {
  CLAUDE_CODE_OAUTH_COMMAND,
  CLAUDE_DESKTOP_CURSOR_CONFIG,
  MCP_ENDPOINT,
} from '#/features/marketing/lib/mcpSnippets';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to, className }: { children: ReactNode; to: string; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));
vi.mock('#/lib/i18n', () => ({
  useLocale: () => ({
    // Resolve against the real English bundle so assertions on rendered copy
    // keep working as keys are added (falls back to the key itself).
    t: (key: string, values?: Record<string, string>) =>
      Object.entries(values ?? {}).reduce(
        (text, [name, value]) => text.replace(`{{${name}}}`, value),
        (en as Record<string, string>)[key] ?? key,
      ),
  }),
}));

import { McpSection } from '#/features/marketing/components/McpSection';

/** The text of the code block in the open tab. */
const snippet = (): string | null | undefined =>
  screen.getByRole('tabpanel').querySelector('pre')?.textContent;

describe('McpSection (JEF-733)', () => {
  it('labels the section with its heading', () => {
    render(<McpSection />);

    expect(
      screen.getByRole('region', { name: 'Bring your AI agent to your job search' }),
    ).toBeInTheDocument();
  });

  it('opens on the Claude Code command', () => {
    render(<McpSection />);

    expect(screen.getByRole('tab', { name: 'Claude Code' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(snippet()).toBe(CLAUDE_CODE_OAUTH_COMMAND);
  });

  it('shows the config for Claude Desktop / Cursor and the bare URL for any other client', async () => {
    const user = userEvent.setup();
    render(<McpSection />);

    await user.click(screen.getByRole('tab', { name: 'Claude Desktop / Cursor' }));
    expect(snippet()).toBe(CLAUDE_DESKTOP_CURSOR_CONFIG);
    expect(screen.getByRole('tab', { name: 'Claude Code' })).toHaveAttribute(
      'aria-selected',
      'false',
    );

    await user.click(screen.getByRole('tab', { name: 'Other' }));
    expect(snippet()).toBe(MCP_ENDPOINT);
  });

  it('points each tab panel at the tab that controls it', async () => {
    const user = userEvent.setup();
    render(<McpSection />);

    await user.click(screen.getByRole('tab', { name: 'Other' }));

    const tab = screen.getByRole('tab', { name: 'Other' });
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', tab.id);
    expect(tab).toHaveAttribute('aria-controls', screen.getByRole('tabpanel').id);
  });

  it('keeps only the selected tab in the tab order', async () => {
    const user = userEvent.setup();
    render(<McpSection />);

    const tabIndexes = () => screen.getAllByRole('tab').map((tab) => tab.getAttribute('tabindex'));
    expect(tabIndexes()).toEqual(['0', '-1', '-1']);

    await user.click(screen.getByRole('tab', { name: 'Other' }));
    expect(tabIndexes()).toEqual(['-1', '-1', '0']);
  });

  it('moves between tabs with the arrow, Home and End keys, and focuses the new tab', async () => {
    const user = userEvent.setup();
    render(<McpSection />);

    const selected = () => screen.getByRole('tab', { selected: true }).textContent;
    screen.getByRole('tab', { name: 'Claude Code' }).focus();

    await user.keyboard('{ArrowRight}');
    expect(selected()).toBe('Claude Desktop / Cursor');
    expect(screen.getByRole('tab', { name: 'Claude Desktop / Cursor' })).toHaveFocus();

    await user.keyboard('{End}');
    expect(selected()).toBe('Other');

    await user.keyboard('{ArrowRight}');
    expect(selected()).toBe('Claude Code');

    await user.keyboard('{ArrowLeft}');
    expect(selected()).toBe('Other');

    await user.keyboard('{Home}');
    expect(selected()).toBe('Claude Code');
    expect(screen.getByRole('tab', { name: 'Claude Code' })).toHaveFocus();
  });

  it('ignores keys that are not tab navigation', async () => {
    const user = userEvent.setup();
    render(<McpSection />);

    screen.getByRole('tab', { name: 'Claude Code' }).focus();
    await user.keyboard('a');

    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Claude Code');
  });

  it('copies the snippet of the open tab and says so', async () => {
    const user = userEvent.setup();
    render(<McpSection />);

    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await navigator.clipboard.readText()).toBe(CLAUDE_CODE_OAUTH_COMMAND);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();

    // Switching tab copies that tab's snippet, and the label goes back.
    await user.click(screen.getByRole('tab', { name: 'Claude Desktop / Cursor' }));
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await navigator.clipboard.readText()).toBe(CLAUDE_DESKTOP_CURSOR_CONFIG);
  });

  it('leaves the label alone when the browser refuses the clipboard', async () => {
    const user = userEvent.setup();
    render(<McpSection />);
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'));

    await user.click(screen.getByRole('button', { name: 'Copy' }));

    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copied' })).not.toBeInTheDocument();
  });

  it('links to the full setup guide', () => {
    render(<McpSection />);

    expect(screen.getByRole('link', { name: /Full setup guide/ })).toHaveAttribute(
      'href',
      '/ai-mcp-setup',
    );
  });

  it('offers each skill as a zip download', () => {
    render(<McpSection />);

    const links = screen.getAllByRole('link', { name: /^Download / });
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Download Weekly job-search review', '/skills/weekly-job-search-review.zip'],
      ['Download Interview prep brief', '/skills/interview-prep-brief.zip'],
      ['Download Log a job from a posting', '/skills/log-job-from-posting.zip'],
    ]);
    // Each link is told apart by what it downloads, not only by its visible word.
    expect(new Set(links.map((link) => link.textContent)).size).toBe(links.length);
    for (const link of links) expect(link).toHaveAttribute('download');
  });

  it('says which token each skill needs', () => {
    render(<McpSection />);

    const cards = screen.getAllByRole('listitem');
    const scopeOf = (title: string): string | undefined =>
      cards
        .find((card) => within(card).queryByRole('heading', { name: title }))
        ?.querySelector('span')?.textContent;
    expect(scopeOf('Weekly job-search review')).toBe('Read-only token');
    expect(scopeOf('Interview prep brief')).toBe('Read-only token');
    expect(scopeOf('Log a job from a posting')).toBe('Full-access token');
  });
});
