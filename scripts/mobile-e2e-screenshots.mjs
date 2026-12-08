// Copies what a `pnpm e2e:local --flow` run captured with takeScreenshot next to
// the flow file. Maestro writes them deep inside its --debug-output directory,
// in a takeScreenshot/ folder per flow, not to the working directory.
import { copyFileSync, existsSync, readdirSync } from 'node:fs';
import { basename, join, sep } from 'node:path';

const [debugDir, destination] = process.argv.slice(2);

const screenshots = existsSync(debugDir)
  ? readdirSync(debugDir, { recursive: true })
      .filter((path) => path.split(sep).includes('takeScreenshot') && path.endsWith('.png'))
      .sort()
  : [];

if (screenshots.length === 0) {
  console.error(`error: no takeScreenshot files under ${debugDir}`);
  process.exit(1);
}

for (const path of screenshots) {
  const target = join(destination, basename(path));
  copyFileSync(join(debugDir, path), target);
  console.log(`Screenshot: ${target}`);
}
