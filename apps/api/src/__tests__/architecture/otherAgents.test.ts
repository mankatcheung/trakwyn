import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Codex and Gemini CLI work on this repo too. Claude Code reads `CLAUDE.md`
 * and `.claude/skills/`; the others read `AGENTS.md`, `.gemini/settings.json`
 * and `.agents/skills/`. The skills are written once, in `.claude/skills/`,
 * and linked from `.agents/skills/`, so a skill added on one side and not the
 * other is what this test catches.
 */

const REPO_ROOT = join(process.cwd(), '..', '..');
const CLAUDE_SKILLS = join(REPO_ROOT, '.claude', 'skills');
const SHARED_SKILLS = join(REPO_ROOT, '.agents', 'skills');

const claudeSkills = (): string[] =>
  readdirSync(CLAUDE_SKILLS).filter((name) => existsSync(join(CLAUDE_SKILLS, name, 'SKILL.md')));

describe('skills shared with other agents', () => {
  it('finds the Claude skills', () => {
    // A wrong working directory would find nothing and pass everything below.
    expect(claudeSkills().length).toBeGreaterThan(0);
  });

  it('links every Claude skill from .agents/skills/', () => {
    const unlinked = claudeSkills().filter((name) => {
      const link = join(SHARED_SKILLS, name);
      if (!existsSync(link) || !lstatSync(link).isSymbolicLink()) return true;
      return realpathSync(link) !== realpathSync(join(CLAUDE_SKILLS, name));
    });

    expect(unlinked).toEqual([]);
  });

  it('un-ignores each link, so it is committed', () => {
    const gitignore = readFileSync(join(REPO_ROOT, '.gitignore'), 'utf8').split('\n');
    const ignored = claudeSkills().filter((name) => !gitignore.includes(`!.agents/skills/${name}`));

    expect(ignored).toEqual([]);
  });
});

describe('Gemini CLI context files', () => {
  it('loads AGENTS.md and every CLAUDE.md', () => {
    const settings = JSON.parse(
      readFileSync(join(REPO_ROOT, '.gemini', 'settings.json'), 'utf8'),
    ) as { context?: { fileName?: string | string[] } };
    const names = [settings.context?.fileName ?? []].flat();

    expect(names).toEqual(expect.arrayContaining(['AGENTS.md', 'CLAUDE.md']));
  });
});
