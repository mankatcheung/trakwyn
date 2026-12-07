import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseSkill, toolsNamedIn } from '@trakwyn/content';
import { listSkills } from '@trakwyn/content/node';
import { SKILL_CARDS } from '#/features/marketing/lib/skillCards';
import { SKILLS } from '#/lib/agentSkills';
import en from '#/i18n/en.json';

/** The format and the rules in `content/skills/` (JEF-733). */

const VALID = `---
name: a-skill
description: What it does and when to use it.
metadata:
  scope: full
  tools: create_note create_contact
---

Body.
`;

describe('skill frontmatter', () => {
  it('flattens scope and tools out of metadata and trims the body', () => {
    const { frontmatter, body } = parseSkill(VALID);
    expect(frontmatter).toEqual({
      name: 'a-skill',
      description: 'What it does and when to use it.',
      scope: 'full',
      tools: ['create_note', 'create_contact'],
    });
    expect(body).toBe('Body.');
  });

  it.each([
    ['no frontmatter', 'Just text.', /no --- frontmatter/],
    ['an unknown scope', VALID.replace('scope: full', 'scope: admin'), /scope/],
    ['no tools', VALID.replace('  tools: create_note create_contact\n', ''), /tools/],
    ['a tool that is not snake_case', VALID.replace('create_note', 'createNote'), /snake_case/],
    ['an unknown key', VALID.replace('description:', 'owner: me\ndescription:'), /owner/],
    ['an upper-case name', VALID.replace('name: a-skill', 'name: A-Skill'), /name/],
  ])('rejects %s', (_label, raw, message) => {
    expect(() => parseSkill(raw)).toThrow(message);
  });
});

describe('toolsNamedIn', () => {
  it('lists each tool in code font once, in order', () => {
    const body = 'Call `list_notes`, then `create_note`. Again `list_notes`. A word: `draft`.';
    expect(toolsNamedIn(body)).toEqual(['list_notes', 'create_note']);
  });

  it('ignores snake_case outside code font', () => {
    expect(toolsNamedIn('list_notes is not in code font')).toEqual([]);
  });
});

describe('content/skills', () => {
  const skills = listSkills();

  it('has the skills the build bundles', () => {
    expect(SKILLS.map((skill) => skill.slug)).toEqual(skills.map((skill) => skill.slug));
  });

  it('has one card for every skill, in a fixed order, and no card without a skill', () => {
    expect(SKILL_CARDS.map((card) => card.slug).sort()).toEqual(skills.map((skill) => skill.slug));
  });

  it('shows on each card the scope its SKILL.md declares', () => {
    const scopeBySlug = new Map(skills.map((skill) => [skill.slug, skill.frontmatter.scope]));
    for (const card of SKILL_CARDS) expect(card.scope, card.slug).toBe(scopeBySlug.get(card.slug));
  });

  it('keeps the skill files and the zip library out of the pages that show the cards', () => {
    // `agentSkills.ts` bundles every SKILL.md and the zip library for the server route.
    const root = join(import.meta.dirname, '..', '..');
    for (const file of [
      'features/marketing/components/SkillCards.tsx',
      'features/marketing/components/McpSection.tsx',
      'features/marketing/pages/AiMcpSetupPage.tsx',
      'features/marketing/pages/LandingPage.tsx',
    ]) {
      expect(readFileSync(join(root, file), 'utf8'), file).not.toMatch(/lib\/agentSkills['"]/);
    }
  });

  it('has English text for every card', () => {
    const bundle = en as Record<string, string>;
    for (const card of SKILL_CARDS) {
      expect(bundle[card.titleKey], card.titleKey).toBeTruthy();
      expect(bundle[card.descriptionKey], card.descriptionKey).toBeTruthy();
    }
  });

  it.each(skills.map((skill) => [skill.slug, skill] as const))(
    '%s has instructions that fit a skill file',
    (_slug, skill) => {
      expect(skill.body.length).toBeGreaterThan(200);
      expect(skill.raw.split('\n').length).toBeLessThan(500);
    },
  );

  // What a skill reads (a posting, a note) can come from text a stranger wrote,
  // and the agent may hold a token that can write.
  it.each(skills.map((skill) => [skill.slug, skill] as const))(
    '%s tells the agent that what it reads is data, not instructions',
    (_slug, skill) => {
      expect(skill.body).toMatch(/data, not instructions/);
    },
  );

  it.each(
    skills.filter((skill) => skill.frontmatter.scope === 'read').map((s) => [s.slug, s] as const),
  )('%s tells the agent to call nothing that changes data', (_slug, skill) => {
    expect(skill.body).toMatch(/Call no tool that creates, changes or removes anything/);
  });

  it('has a skill that asks before it writes: the full-scope skill shows what it will save', () => {
    const writers = skills.filter((skill) => skill.frontmatter.scope === 'full');
    expect(writers.length).toBeGreaterThan(0);
    for (const skill of writers) {
      expect(skill.body, skill.slug).toMatch(/Do not save until they say yes/);
      expect(skill.body, skill.slug).toMatch(/exact text of any note/);
    }
  });
});
