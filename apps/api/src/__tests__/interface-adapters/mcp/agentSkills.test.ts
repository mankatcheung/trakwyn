import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MCP_TOOLS } from '#src/interface-adapters/mcp/McpController.js';

/**
 * The downloadable agent skills (JEF-733, `content/skills/`) tell an agent which
 * Trakwyn MCP tools to call. They are text, so nothing else notices when a tool
 * is renamed or removed, or when a skill that promises to read starts to write.
 *
 * The files are read here directly, with two narrow patterns, rather than
 * through `@trakwyn/content`: the API does not depend on that package. The web
 * app's `skillContent.test.ts` holds the full frontmatter schema.
 */

const SKILLS_DIR = join(import.meta.dirname, ...Array(6).fill('..'), 'content', 'skills');

const ACCESS_BY_TOOL = new Map<string, string>(MCP_TOOLS.map((tool) => [tool.name, tool.access]));
const DESTRUCTIVE = new Set<string>(
  MCP_TOOLS.filter((tool) => 'destructive' in tool && tool.destructive).map((tool) => tool.name),
);

interface SkillFile {
  slug: string;
  scope: string | undefined;
  tools: string[];
  /** Tools the instructions name in code font. */
  named: string[];
}

function readSkill(slug: string): SkillFile {
  const raw = readFileSync(join(SKILLS_DIR, slug, 'SKILL.md'), 'utf8');
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw);
  if (!match) throw new Error(`${slug}: no frontmatter block`);
  const [, frontmatter, body] = match;
  return {
    slug,
    scope: /^ {2}scope: (\S+)\s*$/m.exec(frontmatter)?.[1],
    tools: /^ {2}tools: (.+)$/m.exec(frontmatter)?.[1].trim().split(/\s+/) ?? [],
    named: [...new Set([...body.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)].map((m) => m[1]))],
  };
}

const skills = readdirSync(SKILLS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => readSkill(entry.name))
  .sort((a, b) => a.slug.localeCompare(b.slug));

describe('agent skills', () => {
  it('ships the three launch skills', () => {
    expect(skills.map((skill) => skill.slug)).toEqual([
      'interview-prep-brief',
      'log-job-from-posting',
      'weekly-job-search-review',
    ]);
  });

  describe.each(skills.map((skill) => [skill.slug, skill] as const))('%s', (_slug, skill) => {
    it('declares a scope and at least one tool', () => {
      expect(['read', 'full']).toContain(skill.scope);
      expect(skill.tools.length).toBeGreaterThan(0);
    });

    it('declares only tools the MCP server exposes', () => {
      expect(skill.tools.filter((tool) => !ACCESS_BY_TOOL.has(tool))).toEqual([]);
    });

    it('names in its instructions exactly the tools it declares', () => {
      expect([...skill.named].sort()).toEqual([...skill.tools].sort());
    });

    it('needs a full-access token exactly when it calls a write tool', () => {
      const writes = skill.tools.filter((tool) => ACCESS_BY_TOOL.get(tool) === 'write');
      expect(skill.scope === 'full').toBe(writes.length > 0);
    });

    it('never calls a destructive tool', () => {
      expect(skill.tools.filter((tool) => DESTRUCTIVE.has(tool))).toEqual([]);
    });
  });
});
