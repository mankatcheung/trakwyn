import { describe, expect, it } from 'vitest';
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
});

describe('buildLlmsTxt', () => {
  it('has a title, a summary and every price', () => {
    const text = buildLlmsTxt([]);
    expect(text).toMatch(/^# Trakwyn\n\n> Trakwyn is a free job application tracker/);
    for (const p of PRICES) expect(text).toContain(`- ${p.name}: ${p.price}`);
  });
});
