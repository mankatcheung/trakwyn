#!/usr/bin/env tsx
/**
 * Operator command for admin roles (JEF-196): promote or demote an account.
 *
 * Usage:
 *   pnpm --filter @trakwyn/api admin set --email a@b.com --role admin
 *   pnpm --filter @trakwyn/api admin set --email a@b.com --role user
 *
 * Needs `DATABASE_URL`. Against production, point it at Neon's *direct* URL as
 * `db:migrate` does. Admin authorization reads the role uncached so revocations
 * take effect immediately; the cached `me` payload in the UI may lag up to five
 * minutes.
 */
import 'dotenv/config';
import { ENV } from '#src/infrastructure/config/constants.js';
import { createDb } from '#src/infrastructure/db/createDb.js';
import { parseAdminCommand } from '#src/infrastructure/cli/parseAdminCommand.js';
import { DrizzleUserRepository } from '#src/infrastructure/db/repositories/DrizzleUserRepository.js';
import { SetUserRoleUseCase } from '#src/use-cases/admin/SetUserRoleUseCase.js';

let command;
try {
  command = parseAdminCommand(process.argv.slice(2));
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

const databaseUrl = process.env[ENV.DATABASE_URL];
if (!databaseUrl) {
  console.error(`${ENV.DATABASE_URL} is required`);
  process.exit(1);
}

const { db, close } = await createDb(databaseUrl);
try {
  const userRepository = new DrizzleUserRepository({ db });
  const result = await new SetUserRoleUseCase({ userRepository }).execute({
    email: command.email,
    role: command.role,
  });
  console.log(`${result.email} now has role ${result.role}`);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  await close();
}
