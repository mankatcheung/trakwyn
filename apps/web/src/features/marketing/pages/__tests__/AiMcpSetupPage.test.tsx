import { describe, expect, it, vi } from 'vitest';
import en from '#/i18n/en.json';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to, className }: { children: ReactNode; to: string; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('#/graphql/client', () => ({ hasSessionCookie: () => false }));
vi.mock('#/lib/theme', () => ({ useTheme: () => ({ theme: 'light', setTheme: vi.fn() }) }));

vi.mock('#/lib/i18n', () => ({
  LOCALE_OPTIONS: [{ value: 'en', label: 'English' }],
  useLocale: () => ({
    locale: 'en',
    setLocale: vi.fn(),
    t: (key: string) => (en as Record<string, string>)[key] ?? key,
  }),
}));

import { AiMcpSetupPage } from '#/features/marketing/pages/AiMcpSetupPage';
import {
  CLAUDE_CODE_OAUTH_COMMAND,
  GEMINI_CLI_AUTH_COMMAND,
  GEMINI_CLI_CONFIG,
  MCP_ENDPOINT,
  TOKEN_CURL_EXAMPLE,
} from '#/features/marketing/lib/mcpSnippets';

describe('AiMcpSetupPage', () => {
  it('renders the headline and both part headings', () => {
    render(<AiMcpSetupPage />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Connect your own AI key and an MCP client',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Part 1 — Bring your own AI key' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Part 2 — Connect an MCP client' }),
    ).toBeInTheDocument();
  });

  it('marks Guides as the current header section (JEF-678)', () => {
    render(<AiMcpSetupPage />);

    const guides = within(screen.getByRole('banner')).getByRole('link', { name: 'Guides' });
    expect(guides.className).toContain('underline');
  });

  it('leads with OAuth as the recommended way to connect a client', () => {
    render(<AiMcpSetupPage />);

    expect(screen.getByRole('heading', { name: 'Connect with OAuth' })).toBeInTheDocument();
    expect(screen.getByText('Recommended')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Advanced: connect with an API token' }),
    ).toBeInTheDocument();
  });

  it('switches the provider note when a different tab is selected', () => {
    render(<AiMcpSetupPage />);

    expect(screen.getByText(/openrouter\.ai\/keys/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Anthropic' }));
    expect(screen.getByText(/console\.anthropic\.com/)).toBeInTheDocument();
  });

  it('has a #skills section that the contents list links to, with a zip for every skill (JEF-733)', () => {
    const { container } = render(<AiMcpSetupPage />);

    const section = container.querySelector('#skills');
    expect(section).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Skills to download' })).toHaveAttribute(
      'href',
      '#skills',
    );
    const downloads = within(section as HTMLElement).getAllByRole('link', { name: /^Download / });
    expect(downloads.map((link) => link.getAttribute('href'))).toEqual([
      '/skills/weekly-job-search-review.zip',
      '/skills/interview-prep-brief.zip',
      '/skills/log-job-from-posting.zip',
    ]);
  });

  it('shows the same connection snippets as the landing page', () => {
    render(<AiMcpSetupPage />);

    // Exact text: the default matcher collapses the line breaks in the curl example.
    const exact = { normalizer: (text: string) => text };
    expect(screen.getByText(CLAUDE_CODE_OAUTH_COMMAND, exact)).toBeInTheDocument();
    expect(screen.getByText(TOKEN_CURL_EXAMPLE, exact)).toBeInTheDocument();
  });

  it('guides the Claude app, ChatGPT app and Gemini, each linked from the contents list (JEF-756)', () => {
    const { container } = render(<AiMcpSetupPage />);

    const guides = [
      ['Claude app', '#claude-app', /^Claude app/],
      ['ChatGPT app', '#chatgpt-app', /^ChatGPT app/],
      ['Gemini', '#gemini', /^Gemini/],
    ] as const;
    for (const [tocName, anchor, headingName] of guides) {
      expect(screen.getByRole('link', { name: tocName })).toHaveAttribute('href', anchor);
      const section = container.querySelector(anchor) as HTMLElement;
      expect(section).not.toBeNull();
      expect(within(section).getByRole('heading', { name: headingName })).toBeInTheDocument();
    }
  });

  it('puts the MCP endpoint in the Claude and ChatGPT steps, and the config in the Gemini one (JEF-756)', () => {
    const { container } = render(<AiMcpSetupPage />);

    for (const anchor of ['#claude-app', '#chatgpt-app']) {
      const section = container.querySelector(anchor) as HTMLElement;
      expect(within(section).getByText(MCP_ENDPOINT)).toBeInTheDocument();
    }
    const gemini = container.querySelector('#gemini') as HTMLElement;
    const exact = { normalizer: (text: string) => text };
    expect(within(gemini).getByText(GEMINI_CLI_CONFIG, exact)).toBeInTheDocument();
    expect(within(gemini).getByText(GEMINI_CLI_AUTH_COMMAND)).toBeInTheDocument();
    expect(GEMINI_CLI_CONFIG).toContain(`"httpUrl": "${MCP_ENDPOINT}"`);
  });

  it('links back to Settings for existing users', () => {
    render(<AiMcpSetupPage />);

    expect(screen.getByRole('link', { name: 'Go to Settings → AI' })).toHaveAttribute(
      'href',
      '/settings/ai',
    );
    expect(screen.getByRole('link', { name: 'Go to Settings → Integrations' })).toHaveAttribute(
      'href',
      '/settings/integrations',
    );
  });
});
