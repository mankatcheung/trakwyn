import { describe, expect, it } from 'vitest';
import en from '#/i18n/en.json';
import { buildLandingStructuredData } from '#/lib/landingStructuredData';
import { buildLlmsTxt } from '#/lib/llmsTxt';
import { HIGH_PRICE, LOW_PRICE, PRICES, parseUsd } from '#/lib/siteFacts';

describe('parseUsd', () => {
  it('reads a dollar amount', () => {
    expect(parseUsd('$49')).toBe(49);
    expect(parseUsd('$0')).toBe(0);
  });

  it('rejects anything else', () => {
    expect(() => parseUsd('49 USD')).toThrow('Not a USD amount');
  });
});

describe('site facts', () => {
  it('spans the free plan to the 6-month pass', () => {
    expect(LOW_PRICE).toBe(0);
    expect(HIGH_PRICE).toBe(49);
    expect(PRICES.map((p) => p.price)).toContain('$12');
  });

  it('builds a graph of an application and an organization', () => {
    const data = buildLandingStructuredData('A description.');
    const nodes = data['@graph'] as { '@type': string; description?: string }[];
    expect(nodes.map((n) => n['@type'])).toEqual(['SoftwareApplication', 'Organization']);
    expect(nodes[0].description).toBe('A description.');
  });

  it('describes the app with the home meta description by default', () => {
    const nodes = buildLandingStructuredData()['@graph'] as { description?: string }[];
    expect(nodes[0].description).toBe(en['seo.home.description']);
  });
});

describe('buildLlmsTxt', () => {
  it('has a title, a summary and every price', () => {
    const text = buildLlmsTxt([]);
    expect(text).toMatch(/^# Trakwyn\n\n> Trakwyn is a free job application tracker/);
    for (const p of PRICES) expect(text).toContain(p.price);
  });

  it('names the plans, says the paid options are Pro, and what each plan includes', () => {
    const text = buildLlmsTxt([]);
    expect(text).toContain(
      '- Free ($0): Track your search and try the AI tools. Up to 50 applications',
    );
    expect(text).toMatch(
      /- Pro: .*2 GB of storage.*Ways to buy Pro:\n {2}- Monthly subscription: \$12/,
    );
    expect(text).toContain('Bring your own API key on any plan');
  });
});
