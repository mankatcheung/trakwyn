import { describe, expect, it } from 'vitest';
import { extensionIdFrom } from '../../../e2e/guides/extensionId';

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
