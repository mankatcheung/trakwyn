import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { extractImages, GUIDE_SLUG_PATTERN, parseArticle } from '@trakwyn/content';
import { ARTICLES_DIR, CONTENT_ROOT, listArticles } from '@trakwyn/content/node';
import { CONTENT_IMAGE_HEIGHT, CONTENT_IMAGE_WIDTH } from '#/components/ContentMarkdown';

/** The article rules in content/README.md (JEF-722). */
const MAX_IMAGE_BYTES = 300 * 1024;

const VALID = `---
title: An article
description: What it covers.
date: 2026-01-02
author: Trakwyn
tags: [one]
---

Body text.
`;
const withField = (field: string) => VALID.replace('tags: [one]', `tags: [one]\n${field}`);
const withBody = (body: string) => VALID.replace('Body text.', body);

describe('article frontmatter', () => {
  it('parses frontmatter and returns the trimmed body', () => {
    expect(parseArticle(VALID)).toEqual({
      frontmatter: {
        title: 'An article',
        description: 'What it covers.',
        date: '2026-01-02',
        author: 'Trakwyn',
        tags: ['one'],
      },
      body: 'Body text.',
    });
  });

  it('accepts optional fields', () => {
    const { frontmatter } = parseArticle(
      withField('updated: 2026-02-03\nrelated: /features/tracking\ndraft: true'),
    );
    expect(frontmatter.updated).toBe('2026-02-03');
    expect(frontmatter.related).toBe('/features/tracking');
    expect(frontmatter.draft).toBe(true);
  });

  it('rejects a file with no frontmatter block', () => {
    expect(() => parseArticle('# Just a heading')).toThrow(/Article has no --- frontmatter/);
  });

  it.each([
    ['a missing title', VALID.replace('title: An article\n', '')],
    ['a missing author', VALID.replace('author: Trakwyn\n', '')],
    ['an empty tag list', VALID.replace('tags: [one]', 'tags: []')],
    ['a malformed date', VALID.replace('2026-01-02', 'January 2')],
    ['an unknown key', withField('subtitle: More')],
    ["a guide's feature key", withField('feature: /features/tracking')],
    ['a related page outside /features', withField('related: /pricing')],
  ])('rejects %s', (_label, raw) => {
    expect(() => parseArticle(raw)).toThrow();
  });
});

describe('the sign-up box marker', () => {
  it('may be used once', () => {
    expect(parseArticle(withBody('One.\n\n<!-- cta -->\n\nTwo.')).body).toContain('<!-- cta -->');
  });

  it('may not be used twice', () => {
    const twice = withBody('One.\n\n<!-- cta -->\n\nTwo.\n\n<!-- cta -->\n\nThree.');
    expect(() => parseArticle(twice)).toThrow(/more than one <!-- cta -->/);
  });

  it.each(['<!-- CTA -->', '<!--cta-->', '<!-- note to self -->'])(
    'rejects the comment %s, which the page would print',
    (comment) => {
      expect(() => parseArticle(withBody(`One.\n\n${comment}\n\nTwo.`))).toThrow(
        /comment that is not <!-- cta -->/,
      );
    },
  );
});

/** `vite.config.ts` lists the articles through this, so what it throws stops the build. */
describe('listArticles', () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'articles-'));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  function write(slug: string, raw: string) {
    const dir = join(root, 'articles', 'en', slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.md'), raw);
  }

  it('sorts newest first and leaves drafts out unless asked', () => {
    write('older', VALID);
    write('newer', VALID.replace('2026-01-02', '2026-03-04'));
    write('unfinished', withField('draft: true'));

    expect(listArticles({ root }).map((a) => a.slug)).toEqual(['newer', 'older']);
    expect(listArticles({ root, includeDrafts: true })).toHaveLength(3);
  });

  it.each([
    ['an unknown key', withField('subtitle: More'), /subtitle/],
    ['a second marker', withBody('<!-- cta -->\n\n<!-- cta -->'), /more than one/],
    ['an image with no file', withBody('![A board](./board.webp)'), /no file for image/],
  ])('stops on %s and names the file', (_label, raw, reason) => {
    write('has-a-mistake', raw);
    expect(() => listArticles({ root })).toThrow('articles/en/has-a-mistake/index.md: ');
    expect(() => listArticles({ root })).toThrow(reason);
  });

  it('stops on a mistake in a draft too', () => {
    write('unfinished', withField('draft: true\nsubtitle: More'));
    expect(() => listArticles({ root })).toThrow(/unfinished/);
  });

  it('stops on a folder name that is not a slug', () => {
    write('Not_a_slug', VALID);
    expect(() => listArticles({ root })).toThrow(/invalid slug/);
  });

  it('is empty when there is no articles folder', () => {
    expect(listArticles({ root })).toEqual([]);
  });
});

describe('content/articles', () => {
  const articles = listArticles({ includeDrafts: true });
  const files = readdirSync(ARTICLES_DIR, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
  const images = files.filter((file) => file.endsWith('.webp'));
  const name = (file: string) => relative(CONTENT_ROOT, file);

  it('has at least one published article, each under a valid slug', () => {
    expect(listArticles().length).toBeGreaterThan(0);
    for (const { slug } of articles) expect(slug).toMatch(GUIDE_SLUG_PATTERN);
  });

  it('holds only index.md and .webp images inside an article folder', () => {
    for (const file of files) expect(file, name(file)).toMatch(/\/(index\.md|[^/]+\.webp)$/);
  });

  it('keeps every image within 300 KB, at the size the page reserves', async () => {
    for (const file of images) {
      expect(statSync(file).size, name(file)).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
      const { width, height } = await sharp(file).metadata();
      expect([width, height], name(file)).toEqual([CONTENT_IMAGE_WIDTH, CONTENT_IMAGE_HEIGHT]);
    }
  });

  it('gives every image alt text and leaves none unused', () => {
    const shown = articles.flatMap(({ slug, body }) =>
      extractImages(body).map(({ alt, src }) => {
        expect(alt, `${slug}: ${src} alt text`).not.toBe('');
        expect(src, `${slug}: ${src}`).toMatch(/^\.\/[^/]+\.webp$/);
        return join(ARTICLES_DIR, slug, src);
      }),
    );
    expect(new Set(shown)).toEqual(new Set(images));
  });
});
