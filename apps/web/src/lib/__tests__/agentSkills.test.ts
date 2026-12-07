import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { buildSkillZip, getSkill, loadSkills, skillZipResponse, SKILLS } from '#/lib/agentSkills';
import { skillZipPath } from '#/lib/agentSkillPaths';

const VALID = `---
name: sample-skill
description: Does a sample thing.
metadata:
  scope: read
  tools: list_applications get_analytics
---

# Sample

Call \`list_applications\`.
`;

const PATH = '../../../../content/skills/sample-skill/SKILL.md';

describe('loadSkills', () => {
  it('parses a skill and keeps the file as written', () => {
    const [skill] = loadSkills({ [PATH]: VALID });
    expect(skill.slug).toBe('sample-skill');
    expect(skill.raw).toBe(VALID);
    expect(skill.frontmatter).toEqual({
      name: 'sample-skill',
      description: 'Does a sample thing.',
      scope: 'read',
      tools: ['list_applications', 'get_analytics'],
    });
  });

  it('sorts by slug', () => {
    const other = VALID.replaceAll('sample-skill', 'a-skill');
    const slugs = loadSkills({
      [PATH]: VALID,
      '../../../../content/skills/a-skill/SKILL.md': other,
    }).map((skill) => skill.slug);
    expect(slugs).toEqual(['a-skill', 'sample-skill']);
  });

  it('rejects a name that is not the folder name', () => {
    expect(() =>
      loadSkills({ [PATH]: VALID.replace('name: sample-skill', 'name: other') }),
    ).toThrow(/name "other" is not "sample-skill"/);
  });

  it('rejects a skill with no scope', () => {
    const noScope = VALID.replace('  scope: read\n', '');
    expect(() => loadSkills({ [PATH]: noScope })).toThrow(/sample-skill\/SKILL\.md/);
  });

  it('rejects a path that is not a skill', () => {
    expect(() => loadSkills({ 'content/skills/README.md': VALID })).toThrow(/Not a skill path/);
  });
});

describe('the bundled skills', () => {
  it('has at least one skill', () => {
    expect(SKILLS.length).toBeGreaterThan(0);
  });

  it('finds a skill by slug and not an unknown one', () => {
    const [first] = SKILLS;
    expect(getSkill(first.slug)).toBe(first);
    expect(getSkill('nope')).toBeUndefined();
  });
});

describe('buildSkillZip', () => {
  const [skill] = loadSkills({ [PATH]: VALID });

  it('puts SKILL.md in a folder named for the skill', () => {
    const files = unzipSync(buildSkillZip(skill));
    expect(Object.keys(files)).toEqual(['sample-skill/SKILL.md']);
    expect(strFromU8(files['sample-skill/SKILL.md'])).toBe(VALID);
  });

  it('gives the same bytes every time', () => {
    expect(buildSkillZip(skill)).toEqual(buildSkillZip(skill));
  });
});

describe('skillZipResponse', () => {
  const [{ slug }] = SKILLS;

  it('links a skill to its zip', () => {
    expect(skillZipPath(slug)).toBe(`/skills/${slug}.zip`);
  });

  it('serves a known skill as a zip download', async () => {
    const response = skillZipResponse(`${slug}.zip`);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/zip');
    expect(response.headers.get('Content-Disposition')).toBe(`attachment; filename="${slug}.zip"`);
    const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
    expect(Object.keys(files)).toEqual([`${slug}/SKILL.md`]);
  });

  it('serves a zip for every skill, holding exactly its SKILL.md', async () => {
    for (const skill of SKILLS) {
      const response = skillZipResponse(skillZipPath(skill.slug).replace('/skills/', ''));
      expect(response.status, skill.slug).toBe(200);
      const files = unzipSync(new Uint8Array(await response.arrayBuffer()));
      expect(Object.keys(files), skill.slug).toEqual([`${skill.slug}/SKILL.md`]);
      expect(strFromU8(files[`${skill.slug}/SKILL.md`]), skill.slug).toBe(skill.raw);
    }
  });

  it.each([
    ['an unknown skill', 'nope.zip'],
    ['a name without .zip', SKILLS[0].slug],
    ['a path outside the skills', '../package.json.zip'],
    ['an empty name', '.zip'],
  ])('answers 404 for %s', (_label, file) => {
    expect(skillZipResponse(file).status).toBe(404);
  });
});
