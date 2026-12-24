import { describe, expect, it } from 'vitest';
import { articleBacklogEntrySchema, parseArticleBacklog } from '@trakwyn/content';
import { listArticleBacklog, listArticles } from '@trakwyn/content/node';

/** The topics the article drafting job reads (JEF-722, content/articles/backlog.yml). */

const VALID = `
- slug: follow-up-email
  title: How to write a follow-up email
  related: /features/tracking
  notes: One email, after two weeks.
- slug: compare-offers
  title: How to compare job offers
`;

describe('article backlog schema', () => {
  it('parses entries, with related and notes optional', () => {
    const entries = parseArticleBacklog(VALID);
    expect(entries.map((e) => e.slug)).toEqual(['follow-up-email', 'compare-offers']);
    expect(entries[1]).toEqual({ slug: 'compare-offers', title: 'How to compare job offers' });
  });

  it('accepts an empty file', () => {
    expect(parseArticleBacklog('')).toEqual([]);
  });

  it.each([
    ['a missing title', { slug: 'a-b' }],
    ['a bad slug', { slug: 'Not A Slug', title: 'x' }],
    ['a related page outside /features', { slug: 'a-b', title: 'x', related: '/pricing' }],
    ["a guide topic's feature key", { slug: 'a-b', title: 'x', feature: 'Offers' }],
    ['an empty notes string', { slug: 'a-b', title: 'x', notes: '' }],
  ])('rejects %s', (_name, entry) => {
    expect(articleBacklogEntrySchema.safeParse(entry).success).toBe(false);
  });

  it('rejects a repeated slug', () => {
    expect(() => parseArticleBacklog(`${VALID}- slug: compare-offers\n  title: Again\n`)).toThrow(
      /appears twice/,
    );
  });
});

describe('content/articles/backlog.yml', () => {
  const backlog = listArticleBacklog();

  // No minimum: publishing an article removes its topic, and only a person adds one.
  it('holds at most 15 valid topics', () => {
    expect(backlog.length).toBeLessThanOrEqual(15);
  });

  it('lists no topic that already has an article', () => {
    const existing = new Set(listArticles({ includeDrafts: true }).map((a) => a.slug));
    expect(backlog.filter((e) => existing.has(e.slug)).map((e) => e.slug)).toEqual([]);
  });
});
