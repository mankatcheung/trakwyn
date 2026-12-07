import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

/**
 * Agent skills a visitor can download (JEF-733): `content/skills/<slug>/SKILL.md`.
 * The file follows the Agent Skills format (`name` and `description` in the
 * frontmatter, instructions below). What Trakwyn adds sits under `metadata`,
 * which that format leaves free: the token scope the skill needs and the MCP
 * tools it calls.
 */

/** Skill slugs are folder names, and the `name` field must equal the folder. */
export const SKILL_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** `read` works with either kind of token; `full` needs a full-access token. */
export const SKILL_SCOPES = ['read', 'full'] as const;
export type SkillScope = (typeof SKILL_SCOPES)[number];

const TOOL_NAME = /^[a-z]+(?:_[a-z]+)+$/;
/** A tool name in code font, e.g. `list_applications`. */
const BACKTICKED_TOOL = /`([a-z]+(?:_[a-z]+)+)`/g;

export const skillFrontmatterSchema = z
  .strictObject({
    name: z.string().regex(SKILL_SLUG_PATTERN).max(64),
    description: z.string().min(1).max(1024),
    metadata: z.strictObject({
      scope: z.enum(SKILL_SCOPES),
      /** Space-separated MCP tool names: the Agent Skills metadata map holds strings only. */
      tools: z
        .string()
        .min(1)
        .transform((value) => value.split(/\s+/)),
    }),
  })
  .refine(({ metadata }) => metadata.tools.every((tool) => TOOL_NAME.test(tool)), {
    message: 'metadata.tools must be space-separated snake_case tool names',
    path: ['metadata', 'tools'],
  })
  .transform(({ name, description, metadata }) => ({
    name,
    description,
    scope: metadata.scope,
    tools: metadata.tools,
  }));

export type SkillFrontmatter = z.infer<typeof skillFrontmatterSchema>;

export interface ParsedSkill {
  frontmatter: SkillFrontmatter;
  body: string;
}

export interface Skill extends ParsedSkill {
  slug: string;
  /** The file exactly as written, which is what the download contains. */
  raw: string;
}

// Same block as a guide's; kept here so `index.ts` can re-export this file.
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** Splits the leading `---` block from the instructions and validates it. */
export function parseSkill(raw: string): ParsedSkill {
  const match = FRONTMATTER.exec(raw);
  if (!match) throw new Error('Skill has no --- frontmatter block');
  const frontmatter = skillFrontmatterSchema.parse(parseYaml(match[1]) ?? {});
  return { frontmatter, body: raw.slice(match[0].length).trim() };
}

/** Every tool the instructions name in code font, once each, in order. */
export function toolsNamedIn(body: string): string[] {
  return [...new Set([...body.matchAll(BACKTICKED_TOOL)].map((m) => m[1]))];
}
