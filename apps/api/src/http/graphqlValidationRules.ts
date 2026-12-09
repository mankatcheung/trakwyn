import { NoSchemaIntrospectionCustomRule, type ValidationRule } from 'graphql';
import { ENV, NODE_ENV } from '#src/infrastructure/config/constants.js';

/**
 * Extra GraphQL validation rules (JEF-749). Production refuses `__schema` and
 * `__type` queries: codegen, GraphiQL and the mobile integration tier run
 * against dev, and no client sends introspection at runtime. `__typename` is
 * not introspection and keeps working (the deploy smoke test sends it).
 */
export function graphqlValidationRules(env: NodeJS.ProcessEnv = process.env): ValidationRule[] {
  return env[ENV.NODE_ENV] === NODE_ENV.PRODUCTION ? [NoSchemaIntrospectionCustomRule] : [];
}
