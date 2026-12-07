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
});
