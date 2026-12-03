// Prints how long each Maestro flow took, from the commands.json files that
// `maestro test --debug-output <dir>` writes. Used by mobile-e2e-local.sh.
//
//   node scripts/mobile-e2e-flow-times.mjs <debug output dir>

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const COMMANDS_FILE = 'commands.json';

function format(ms) {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
}

/** A flow runs from its first command's start to its last command's end. */
function readFlow(file) {
  const commands = JSON.parse(readFileSync(file, 'utf8')).map((entry) => entry.metadata);
  const timed = commands.filter((meta) => meta?.timestamp);
  if (timed.length === 0) return null;
  const start = Math.min(...timed.map((meta) => meta.timestamp));
  const end = Math.max(...timed.map((meta) => meta.timestamp + (meta.duration ?? 0)));
  // Only top-level commands decide: a retry's failed attempt is nested.
  const failed = timed.some((meta) => meta.status === 'FAILED' && !meta.depth);
  // A run that was cut off leaves its commands RUNNING, with no duration.
  const unfinished = timed.some((meta) => meta.status === 'RUNNING');
  const status = failed ? 'failed' : unfinished ? 'unfinished' : 'passed';
  return { name: basename(dirname(file)), start, duration: end - start, status };
}

const root = process.argv[2];
const files =
  root && existsSync(root)
    ? readdirSync(root, { recursive: true })
        .filter((path) => basename(path) === COMMANDS_FILE)
        .map((path) => join(root, path))
    : [];

const flows = [];
for (const file of files) {
  try {
    const flow = readFlow(file);
    if (flow) flows.push(flow);
  } catch (error) {
    console.error(`warning: could not read ${file}: ${error.message}`);
  }
}

if (flows.length === 0) console.log('  no flow timings were recorded');

for (const flow of flows.sort((a, b) => a.start - b.start)) {
  const time = flow.status === 'unfinished' ? '?' : format(flow.duration);
  console.log(`  ${time.padStart(7)}  ${flow.status}  ${flow.name}`);
}
