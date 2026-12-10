import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { listingSection } from './support/listingSection';

/**
 * Holds both store listings (`store/listing.md` and `store/firefox-listing.md`)
 * to the JEF-726 metadata rules:
 * - Target keyword ("job application tracker") in title/summary and the first
 *   two lines of the description.
 * - None of the job-board names listed in `#### Content script hosts` appear in
 *   the title, summary or description (JEF-418 keyword-spam rejection).
 */

const STORE_DIR = join(import.meta.dirname, '..', '..', 'store');
const chromeListing = readFileSync(join(STORE_DIR, 'listing.md'), 'utf8');
const firefoxListing = readFileSync(join(STORE_DIR, 'firefox-listing.md'), 'utf8');

function extractJobBoardNames(justification: string): string[] {
  const hostPattern = /`https:\/\/([^/`]+)\//g;
  const names = new Set<string>();

  for (const match of justification.matchAll(hostPattern)) {
    const labels = match[1].split('.');
    const board = labels.at(-2);
    if (board && board !== '*') {
      names.add(board.toLowerCase());
    }
  }

  return [...names];
}

const justifiedBoards = extractJobBoardNames(
  listingSection(chromeListing, '#### Content script hosts'),
);

const listings = [
  {
    store: 'Chrome Web Store',
    title: listingSection(chromeListing, '### Title'),
    summary: listingSection(chromeListing, '### Short description'),
    description: listingSection(chromeListing, '### Full description'),
  },
  {
    store: 'Firefox Add-ons',
    title: listingSection(firefoxListing, '### Name'),
    summary: listingSection(firefoxListing, '### Summary'),
    description: listingSection(firefoxListing, '### Description'),
  },
] as const;

describe('store listing metadata (JEF-726)', () => {
  it('extracts the job-board names from the permission justification', () => {
    expect(justifiedBoards.length).toBeGreaterThan(0);
    expect(justifiedBoards).toEqual(
      expect.arrayContaining(['linkedin', 'indeed', 'glassdoor', 'greenhouse', 'lever', 'workday']),
    );
  });

  describe.each(listings)('$store', ({ title, summary, description }) => {
    it('contains "job application tracker" in title or summary and within the first two lines of the description', () => {
      const target = /job application tracker/i;
      const firstTwoLines = description.split('\n').slice(0, 2).join('\n');

      expect(`${title}\n${summary}`).toMatch(target);
      expect(firstTwoLines).toMatch(target);
    });

    it('contains none of the job-board names from the permission justifications in metadata', () => {
      const metadata = `${title}\n${summary}\n${description}`;

      for (const board of justifiedBoards) {
        expect(metadata, `metadata must not mention "${board}"`).not.toMatch(
          new RegExp(`\\b${board}\\b`, 'i'),
        );
      }
    });
  });
});
