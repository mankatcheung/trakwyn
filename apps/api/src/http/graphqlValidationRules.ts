import { createRequire } from 'node:module';
import type { ValidationRule } from 'graphql';
import { ENV, NODE_ENV } from '#src/infrastructure/config/constants.js';

/**
 * graphql ships a CJS build (`main`) and an ESM build (`module`). Mercurius
 * and Pothos `require` it, and the rule has to come from that same copy:
 * `getNamedType` unwraps with `instanceof`, so a rule from the other build
 * cannot see through the schema's `NonNull(__Schema)` and lets `__schema`
 * through while still catching the nullable `__type`. Node resolves an ESM
 * import to the CJS file anyway, but Vite (Vitest) picks `module`, so load it
 * the way Mercurius does and the behaviour is the same under every loader.
 */
const { NoSchemaIntrospectionCustomRule } = createRequire(import.meta.url)(
  'graphql',
) as typeof import('graphql');

/**
 * Extra GraphQL validation rules (JEF-749). Production refuses `__schema` and
 * `__type` queries: codegen, GraphiQL and the mobile integration tier run
 * against dev, and no client sends introspection at runtime. `__typename` is
 * not introspection and keeps working (the deploy smoke test sends it).
 */
export function graphqlValidationRules(env: NodeJS.ProcessEnv = process.env): ValidationRule[] {
  return env[ENV.NODE_ENV] === NODE_ENV.PRODUCTION ? [NoSchemaIntrospectionCustomRule] : [];
}
