import { describe, expect, it, vi } from 'vitest';
import { articleImageUrl, loadArticle, loadArticleList } from '#/lib/articles';

const LAUNCH = 'how-to-track-job-applications';

const FILE = (date: string, extra = '') => `---
title: T
description: D
date: ${date}
author: Trakwyn
tags: [a]
${extra}---

Hello.
`;
const PATH = (slug: string, file = 'index.md') => `../../../../content/articles/en/${slug}/${file}`;

/** The shape of a lazy `import.meta.glob`: a function per file that loads its text. */
const files = {
  [PATH('old')]: vi.fn(async () => FILE('2026-01-01')),
  [PATH('new')]: vi.fn(async () => FILE('2026-03-01')),
  [PATH('wip')]: vi.fn(async () => FILE('2026-02-01', 'draft: true\n')),
};

describe('loadArticle', () => {
  it('reads one article, and no other file', async () => {
    const article = await loadArticle('old', files, false);

    expect(article).toMatchObject({ slug: 'old', body: 'Hello.', frontmatter: { title: 'T' } });
    expect(files[PATH('new')]).not.toHaveBeenCalled();
  });

  it.each(['nope', '', '../old', 'constructor'])('has no article for "%s"', async (slug) => {
    expect(await loadArticle(slug, files, true)).toBeUndefined();
  });

  it('hides a draft unless asked', async () => {
    expect(await loadArticle('wip', files, false)).toBeUndefined();
    expect((await loadArticle('wip', files, true))?.slug).toBe('wip');
  });

  it('fails on a mistake instead of hiding the article', async () => {
    const broken = { [PATH('bad')]: async () => FILE('2026-01-01', 'subtitle: More\n') };
    await expect(loadArticle('bad', broken, false)).rejects.toThrow(/subtitle/);
  });
});

describe('loadArticleList', () => {
  it('lists newest first, without drafts or the text of any article', async () => {
    const list = await loadArticleList(files, false);

    expect(list.map((a) => a.slug)).toEqual(['new', 'old']);
    for (const article of list) expect(article).not.toHaveProperty('body');
  });

  it('includes drafts when asked', async () => {
    expect((await loadArticleList(files, true)).map((a) => a.slug)).toEqual(['new', 'wip', 'old']);
  });
});

describe('articleImageUrl', () => {
  const images = { [PATH('a', 'board.webp')]: '/assets/board-hash.webp' };

  it('finds an image in the article’s own folder', () => {
    expect(articleImageUrl('a', './board.webp', images)).toBe('/assets/board-hash.webp');
  });

  it('has no URL for a missing file or another article’s image', () => {
    expect(articleImageUrl('a', './gone.webp', images)).toBeUndefined();
    expect(articleImageUrl('b', './board.webp', images)).toBeUndefined();
  });
});

describe('the bundled articles', () => {
  it('include the launch article, by slug and in the list', async () => {
    const article = await loadArticle(LAUNCH);
    expect(article?.frontmatter.title).toBe('How to track job applications');
    expect((await loadArticleList()).map((a) => a.slug)).toContain(LAUNCH);
  });
});
