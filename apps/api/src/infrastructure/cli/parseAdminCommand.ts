import { parseArgs } from 'node:util';
import { isUserRole, type UserRole } from '#src/domain/user/UserRole.js';

export const ADMIN_USAGE = [
  'Usage:',
  '  pnpm --filter @trakwyn/api admin set --email <email> --role <admin|user>',
].join('\n');

export type AdminCommand = { kind: 'set'; email: string; role: UserRole };

function fail(message: string): never {
  throw new Error(`${message}\n\n${ADMIN_USAGE}`);
}

/**
 * Reads the operator's `admin` command line (`set`). Throws an `Error` whose
 * message includes the usage text, which the entrypoint prints.
 */
export function parseAdminCommand(argv: string[]): AdminCommand {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      email: { type: 'string' },
      role: { type: 'string' },
    },
  });

  const [command, ...extra] = positionals;
  if (extra.length > 0) fail(`Unexpected argument "${extra[0]}"`);

  if (command === 'set') {
    if (!values.email) fail('set needs --email');
    if (!values.role) fail('set needs --role');
    if (!isUserRole(values.role)) fail('--role must be admin or user');
    return { kind: 'set', email: values.email, role: values.role };
  }

  if (command === undefined) fail('Missing command');
  return fail(`Unknown command "${command}"`);
}
