import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MCP_TOOLS } from '#src/interface-adapters/llm/toolCatalogue.js';

/**
 * Keeps the root `README.md` honest as the monorepo evolves (JEF-754).
 *
 * `README.md` previously drifted across database migrations (still instructing
 * `file:…/local.db` SQLite after Postgres/PGlite), workspace additions
 * (`apps/mobile`, `packages/ui`), release-please `version.txt` changes, and
 * five MCP mock-interview tools added to `TOOL_CATALOGUE`.
 *
 * Checked here alongside the other repo-wide invariants (`claudeMdSize`,
 * `releaseVersioning`, `aiDataHandling`).
 */

const REPO_ROOT = join(process.cwd(), '..', '..');
const README_PATH = join(REPO_ROOT, 'README.md');
const readme = readFileSync(README_PATH, 'utf8');

/** Strips fenced code blocks so example commands/snippets are not parsed as links or headings. */
function stripCodeFences(markdown: string): string {
  return markdown.replace(/^```[\s\S]*?^```/gm, '');
}

/**
 * Matches GitHub's `github-slugger` rules for `#`–`######` headings:
 * strips inline code backticks and non-word/space/hyphen punctuation, converts
 * each space 1-for-1 into `-` (preserving `--` where punctuation sat between
 * spaces), and appends `-1`, `-2`, … to duplicate slugs.
 */
function headingSlugs(markdown: string): Set<string> {
  const slugs = new Set<string>();
  const occurrences = new Map<string, number>();

  for (const match of stripCodeFences(markdown).matchAll(/^#{1,6}\s+(.+)$/gm)) {
    const base = match[1]
      .trim()
      .toLowerCase()
      .replace(/`([^`]*)`/g, '$1')
      .replace(/[^\w -]/g, '')
      .replace(/ /g, '-');

    const seen = occurrences.get(base) ?? 0;
    occurrences.set(base, seen + 1);
    slugs.add(seen === 0 ? base : `${base}-${seen}`);
  }
  return slugs;
}

/**
 * Extracts Markdown image targets (`![alt](src)`) and link targets (`[text](href)`),
 * stripping inner image spans first so badge links (`[![alt](img)](href)`) yield
 * both `img` and the outer `href`.
 */
function markdownLinkTargets(prose: string): string[] {
  const targets: string[] = [];
  const imageRe = /!\[[^[\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

  for (const match of prose.matchAll(imageRe)) {
    targets.push(match[1]);
  }

  const withoutImages = prose.replace(imageRe, 'img');
  for (const match of withoutImages.matchAll(/\[[^[\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    targets.push(match[1]);
  }
  return targets;
}

/** Extracts `<details>` block whose `<summary>` matches `summaryPattern`. */
function detailsBlock(markdown: string, summaryPattern: RegExp): string {
  for (const match of markdown.matchAll(
    /<details>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g,
  )) {
    if (summaryPattern.test(match[1])) return `${match[1]}\n${match[2]}`;
  }
  throw new Error(`README.md has no <details> block whose <summary> matches ${summaryPattern}`);
}

/** Extracts the backtick-wrapped tool names from the first column of a Markdown table. */
function tableToolNames(section: string): string[] {
  return [...section.matchAll(/^\|\s*`([a-z0-9_]+)`\s*\|/gm)].map((m) => m[1]);
}

/** Immediate child directories under `dir` (ignoring dotfiles). */
function childDirs(relDir: string): string[] {
  const abs = join(REPO_ROOT, relDir);
  return readdirSync(abs)
    .filter((name) => !name.startsWith('.') && statSync(join(abs, name)).isDirectory())
    .map((name) => `${relDir}/${name}`)
    .sort();
}

describe('Root README.md parity (JEF-754)', () => {
  it('documents every workspace under apps/* and packages/*', () => {
    const workspaces = [...childDirs('apps'), ...childDirs('packages')];
    const missing = workspaces.filter((ws) => !readme.includes(ws));
    expect(
      missing,
      `Every workspace in apps/* and packages/* must be mentioned in README.md; missing: ${missing.join(', ')}`,
    ).toEqual([]);
  });

  it('slugifies punctuation-spaced and duplicate headings the way GitHub does', () => {
    const sample = [
      '### Application Pipeline & Views',
      '### Grounded AI — Hosted & Bring-Your-Own-Key',
      '## Notes',
      '## Notes',
    ].join('\n');
    expect([...headingSlugs(sample)]).toEqual([
      'application-pipeline--views',
      'grounded-ai--hosted--bring-your-own-key',
      'notes',
      'notes-1',
    ]);
  });

  it('resolves every relative Markdown link, HTML href/src/srcset path, and heading anchor', () => {
    const prose = stripCodeFences(readme);
    const readmeSlugs = headingSlugs(readme);
    const targets = markdownLinkTargets(prose);

    for (const match of prose.matchAll(/\b(?:href|src|srcset)="([^"]+)"/g)) {
      for (const candidate of match[1].split(',')) {
        const url = candidate.trim().split(/\s+/)[0];
        if (url) targets.push(url);
      }
    }

    expect(targets).toContain('./LICENSE');

    for (const target of targets) {
      if (/^(?:https?:|mailto:)/.test(target)) continue;

      if (target.startsWith('#')) {
        const anchor = target.slice(1);
        expect(
          readmeSlugs.has(anchor),
          `README.md anchor "${target}" does not match any heading slug (${[...readmeSlugs].join(', ')})`,
        ).toBe(true);
        continue;
      }

      const [rawPath, anchor] = target.split('#');
      const cleanPath = rawPath.replace(/^\.\//, '');
      const resolvedPath = join(REPO_ROOT, cleanPath);
      expect(
        existsSync(resolvedPath),
        `README.md references "${target}", which does not exist at ${cleanPath}`,
      ).toBe(true);

      if (anchor) {
        const mdPath =
          cleanPath === ''
            ? README_PATH
            : statSync(resolvedPath).isDirectory()
              ? join(resolvedPath, 'README.md')
              : cleanPath.endsWith('.md')
                ? resolvedPath
                : null;

        if (mdPath && existsSync(mdPath)) {
          const targetSlugs =
            mdPath === README_PATH ? readmeSlugs : headingSlugs(readFileSync(mdPath, 'utf8'));
          expect(
            targetSlugs.has(anchor),
            `README.md anchor "#${anchor}" in "${target}" does not match any heading in ${cleanPath || 'README.md'}`,
          ).toBe(true);
        }
      }
    }
  });

  it('keeps the collapsible MCP read and write tool tables in exact sync with MCP_TOOLS', () => {
    const expectedRead = MCP_TOOLS.filter((t) => t.access === 'read').map((t) => t.name);
    const expectedWrite = MCP_TOOLS.filter((t) => t.access === 'write').map((t) => t.name);

    const readDetails = detailsBlock(readme, /Read-only tools/i);
    const writeDetails = detailsBlock(readme, /Write tools/i);

    const actualRead = tableToolNames(readDetails);
    const actualWrite = tableToolNames(writeDetails);

    expect(
      actualRead,
      'Read-only MCP tool table in README.md must match MCP_TOOLS read entries',
    ).toEqual(expectedRead);
    expect(
      actualWrite,
      'Write MCP tool table in README.md must match MCP_TOOLS write entries',
    ).toEqual(expectedWrite);

    expect(readDetails).toContain(`(${expectedRead.length} tools`);
    expect(writeDetails).toContain(`(${expectedWrite.length} tools`);
  });

  it('reflects PGlite/Postgres local setup and version.txt server releases', () => {
    expect(readme).toContain('pglite:./.pglite');
    expect(readme).not.toMatch(/DATABASE_URL[^\n]*file:/i);
    expect(readme).not.toContain('local.db');
    expect(readme).toContain('version.txt');
  });
});
