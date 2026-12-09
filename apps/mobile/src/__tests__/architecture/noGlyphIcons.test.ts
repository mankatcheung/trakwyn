import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * No emoji or typed symbol is used as an icon (JEF-742).
 *
 * Icons come from one set, lucide, drawn at one size and stroke through
 * `src/components/Icon.tsx`. A glyph typed into a `<Text>` (a check mark, an
 * arrow, a chevron, a star, an emoji) ignores that set, renders in whatever the
 * platform font draws, and differs between iOS and Android. This is a source
 * scan like `textInputColor.test.ts`: it fails when a `.tsx` file under `src/`
 * or `app/` contains one of the symbols below, or an emoji.
 *
 * Out of scope on purpose: prose bullets (`•` in a list of text), the `→` in
 * status-change sentences and arrows inside translated strings (those live in
 * JSON, not `.tsx`). A symbol that is real content, not an icon, goes in
 * EXEMPT with its reason.
 */

const PACKAGE_ROOT = resolve(__dirname, '../../..');
const SOURCE_ROOTS = ['src', 'app'];

/** The typed-symbol icons the app used to render as text. */
const SYMBOL_GLYPHS = '✓✔✕✖✗✘↑↓←→‹›⌄▸▾▴▲▼★☆⚠✨❝≡';
/** Emoji, including the variation selector and keycap forms. */
const EMOJI = /\p{Extended_Pictographic}|️|⃣/u;

/** `path` → reason. Each entry is a glyph that is content, not an icon. */
const EXEMPT: Record<string, string> = {
  'src/features/applications/screens/ActivityScreen.tsx':
    'the → in "status A → status B" is prose (JEF-742 scope)',
};

/** The sparkle is not allowed on AI labels either (JEF-742, as web in JEF-693). */
const BANNED_IDENTIFIERS = [/\bSparklesIcon\b/, /\bSparkles\b/];

function walk(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__' && entry.name !== 'node_modules') found.push(...walk(path));
    } else if (entry.name.endsWith('.tsx')) {
      found.push(path);
    }
  }
  return found;
}

function findProblems(file: string, source: string): string[] {
  const problems: string[] = [];
  source.split('\n').forEach((line, index) => {
    const code = line.replace(/^\s*(\/\/|\*|\/\*).*$/, '');
    const hit = [...code].find((ch) => SYMBOL_GLYPHS.includes(ch) || EMOJI.test(ch));
    if (hit) problems.push(`${file}:${index + 1} renders "${hit}" as text`);
    for (const banned of BANNED_IDENTIFIERS) {
      if (banned.test(code)) problems.push(`${file}:${index + 1} uses a sparkle icon`);
    }
  });
  return problems;
}

describe('no emoji or typed symbols as icons (JEF-742)', () => {
  it('renders every icon through the lucide set', () => {
    const problems = SOURCE_ROOTS.flatMap((root) => walk(join(PACKAGE_ROOT, root)))
      .map((path) => ({ path, rel: relative(PACKAGE_ROOT, path) }))
      .filter(({ rel }) => !(rel in EXEMPT))
      .flatMap(({ path, rel }) => findProblems(rel, readFileSync(path, 'utf8')));

    expect(problems).toEqual([]);
  });

  it('catches a typed symbol, an emoji and a sparkle', () => {
    expect(findProblems('x.tsx', "<Text>{'✓'}</Text>")).toHaveLength(1);
    expect(findProblems('x.tsx', '<Text>📅</Text>')).toHaveLength(1);
    expect(findProblems('x.tsx', "import { Sparkles } from 'lucide-react-native';")).toHaveLength(
      1,
    );
    expect(findProblems('x.tsx', '<Text>Saved</Text>')).toEqual([]);
  });

  it('keeps every exemption pointing at a file that still has a symbol', () => {
    for (const rel of Object.keys(EXEMPT)) {
      const source = readFileSync(join(PACKAGE_ROOT, rel), 'utf8');
      expect(findProblems(rel, source).length).toBeGreaterThan(0);
    }
  });
});
