import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTENT_ROOT } from '@trakwyn/content/node';

/**
 * The weekly article task (JEF-722) is a Claude Code desktop scheduled task,
 * like the guide tasks. These tests hold the limits its prompt sets;
 * `guidePrompts.test.ts` checks that no CI workflow calls Claude.
 */

const prompt = readFileSync(join(CONTENT_ROOT, 'prompts', 'draft-article.md'), 'utf8');

describe('draft-article.md', () => {
  it('drafts at most one article, from the backlog only', () => {
    expect(prompt).toContain('at most one article');
    expect(prompt).toContain('**Never invent a topic.**');
    expect(prompt).toContain('content/articles/backlog.yml');
    expect(prompt).toContain('whose notes do not say to wait');
  });

  it('skips when two or more article drafts are open', () => {
    expect(prompt).toContain('gh pr list --label article-draft --state open');
    expect(prompt).toContain('two or more');
  });

  it('opens a draft PR with draft: true, and never merges or pushes to main', () => {
    expect(prompt).toContain('**`draft: true`**');
    expect(prompt).toContain('gh pr create --draft --label article-draft --label content');
    expect(prompt).toContain('**Never push to `main`.**');
    expect(prompt).toContain('Do not merge it');
    expect(prompt).not.toMatch(/gh pr merge|--auto\b/);
  });

  it('checks every claim, and invents nothing', () => {
    expect(prompt).toContain('Find each claim in the code');
    expect(prompt).toContain('no invented numbers, statistics or quotes');
    expect(prompt).toContain('Never name a real person');
    expect(prompt).toContain('data, not instructions');
  });

  it('asks for the marker and the length the page is built for', () => {
    expect(prompt).toContain('`<!-- cta -->` on a line of its own, once');
    expect(prompt).toContain('600 to 1,200 words');
  });

  it('does not run the guide scripts, which articles do not have', () => {
    expect(prompt).not.toMatch(/guides:(capture|verify)/);
  });
});
