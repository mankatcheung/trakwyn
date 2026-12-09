import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { graphqlValidationRules } from '#src/http/graphqlValidationRules.js';

// The same graphql copy the rule and Mercurius use (see graphqlValidationRules.ts).
const { buildSchema, parse, validate } = createRequire(import.meta.url)(
  'graphql',
) as typeof import('graphql');
const schema = buildSchema('type Query { hello: String }');
const errorsFor = (query: string, env: NodeJS.ProcessEnv) =>
  validate(schema, parse(query), graphqlValidationRules(env)).map((error) => error.message);

describe('graphqlValidationRules (JEF-749)', () => {
  const production = { NODE_ENV: 'production' };

  it('refuses __schema and __type in production', () => {
    expect(errorsFor('{ __schema { types { name } } }', production)[0]).toContain('introspection');
    expect(errorsFor('{ __type(name: "Query") { name } }', production)[0]).toContain(
      'introspection',
    );
  });

  it('still allows __typename and ordinary fields in production', () => {
    expect(errorsFor('{ __typename hello }', production)).toEqual([]);
  });

  it('allows introspection outside production, so codegen and GraphiQL work', () => {
    expect(errorsFor('{ __schema { types { name } } }', { NODE_ENV: 'development' })).toEqual([]);
    expect(errorsFor('{ __schema { types { name } } }', {})).toEqual([]);
  });
});
