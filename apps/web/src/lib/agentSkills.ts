import { strToU8, zipSync } from 'fflate';
import { parseSkill, type Skill } from '@trakwyn/content';
import { SKILL_ZIP_SUFFIX } from '#/lib/agentSkillPaths';

/**
 * The agent skills a visitor can download (JEF-733): Markdown files under
 * `content/skills/<slug>/SKILL.md`, read at build time so they are bundled.
 * The zip is built per request from the same text, so a download can never
 * differ from the source. The build fails on invalid frontmatter or a `name`
 * that is not the folder.
 */

const MARKDOWN = import.meta.glob('../../../../content/skills/*/SKILL.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const SLUG_FROM_PATH = /skills\/([^/]+)\/SKILL\.md$/;

/** Pure so tests can feed it fixtures; the module-level call uses the glob. */
export function loadSkills(markdown: Record<string, string>): Skill[] {
  const skills = Object.entries(markdown).map(([path, raw]): Skill => {
    const slug = SLUG_FROM_PATH.exec(path)?.[1];
    if (!slug) throw new Error(`Not a skill path: ${path}`);
    let parsed;
    try {
      parsed = parseSkill(raw);
    } catch (error) {
      throw new Error(`skills/${slug}/SKILL.md: ${(error as Error).message}`, { cause: error });
    }
    if (parsed.frontmatter.name !== slug) {
      throw new Error(
        `skills/${slug}/SKILL.md: name "${parsed.frontmatter.name}" is not "${slug}"`,
      );
    }
    return { slug, raw, ...parsed };
  });
  return skills.sort((a, b) => a.slug.localeCompare(b.slug));
}

export const SKILLS: Skill[] = loadSkills(MARKDOWN);

export function getSkill(slug: string): Skill | undefined {
  return SKILLS.find((skill) => skill.slug === slug);
}

/** Fixed, so the same skill always gives the same bytes (and a cacheable file). */
const ZIP_MTIME = new Date('2026-01-01T00:00:00Z');

/** The folder an agent unzips into its skills directory: `<slug>/SKILL.md`. */
export function buildSkillZip(skill: Skill): Uint8Array {
  return zipSync({ [`${skill.slug}/SKILL.md`]: [strToU8(skill.raw), { mtime: ZIP_MTIME }] });
}

/** The response for `/skills/<slug>.zip`: the zip, or 404 for anything else. */
export function skillZipResponse(file: string): Response {
  const skill = file.endsWith(SKILL_ZIP_SUFFIX)
    ? getSkill(file.slice(0, -SKILL_ZIP_SUFFIX.length))
    : undefined;
  if (!skill) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(buildSkillZip(skill)), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${skill.slug}${SKILL_ZIP_SUFFIX}"`,
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
