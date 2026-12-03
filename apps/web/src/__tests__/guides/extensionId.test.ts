import { describe, expect, it } from 'vitest';
import { extensionIdFrom } from '../../../e2e/guides/extensionId';
import { withHostAccess } from '../../../e2e/guides/hostAccess';

describe('extensionIdFrom', () => {
  it('reads the id from the background worker URL', () => {
    expect(
      extensionIdFrom('chrome-extension://pnpgngnojencbggokjhpfhmliijakmhe/background.js'),
    ).toBe('pnpgngnojencbggokjhpfhmliijakmhe');
  });

  it("refuses a worker that is not an extension's", () => {
    expect(() => extensionIdFrom('http://localhost:3000/sw.js')).toThrow(/not an extension/i);
  });
});

describe('withHostAccess', () => {
  it('adds the posting host without changing the manifest it was given', () => {
    const manifest = { name: 'x', host_permissions: ['https://a.example/*'] };

    expect(withHostAccess(manifest, 'https://jobs.lever.co/*').host_permissions).toEqual([
      'https://a.example/*',
      'https://jobs.lever.co/*',
    ]);
    expect(manifest.host_permissions).toEqual(['https://a.example/*']);
  });

  it('starts the list for a manifest that has none', () => {
    expect(withHostAccess({ name: 'x' }, 'https://jobs.lever.co/*')).toEqual({
      name: 'x',
      host_permissions: ['https://jobs.lever.co/*'],
    });
  });
});
