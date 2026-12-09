import type { FastifyInstance } from 'fastify';
import { fastifyAwilixPlugin } from '@fastify/awilix';
import mercurius from 'mercurius';
import { graphqlValidationRules } from '#src/http/graphqlValidationRules.js';
import cookie from '@fastify/cookie';
import { asValue } from 'awilix';

import corsPlugin from '#src/http/adapters/fastify/corsPlugin.js';
import originGuard from '#src/http/adapters/fastify/originGuard.js';
import { registerRoutes } from '#src/http/adapters/fastify/registerRoutes.js';
import { toHttpRequest } from '#src/http/adapters/fastify/toHttpRequest.js';
import { toHttpResponse } from '#src/http/adapters/fastify/toHttpResponse.js';
import { buildGraphQLContext } from '#src/http/adapters/fastify/buildGraphQLContext.js';
import { ipRateLimit } from '#src/http/adapters/fastify/ipRateLimit.js';
import { diScopeOf } from '#src/http/adapters/fastify/diScope.js';
import { remindersRoutes } from '#src/http/routes/reminders.routes.js';
import { pushNotificationsRoutes } from '#src/http/routes/pushNotifications.routes.js';
import { digestRoutes } from '#src/http/routes/digest.routes.js';
import { registerBillingWebhookRoute } from '#src/http/routes/billing.routes.js';
import { trashPurgeRoutes } from '#src/http/routes/trashPurge.routes.js';
import { accountPurgeRoutes } from '#src/http/routes/accountPurge.routes.js';
import { healthRoutes } from '#src/http/routes/health.routes.js';
import { readyRoutes } from '#src/http/routes/ready.routes.js';
import { mcpRoutes } from '#src/http/routes/mcp.routes.js';
import { handleChatStream } from '#src/http/routes/chatStream.routes.js';
import { registerCvImportRoute } from '#src/http/routes/cvImport.routes.js';
import { storageAccessFor } from '#src/use-cases/shared/storageAccess.js';
import { handleDocumentFile } from '#src/http/routes/documentFile.routes.js';
import { oauthRoutes } from '#src/http/routes/oauth.routes.js';
import { fakeOAuthConsentRoutes } from '#src/http/routes/fakeOAuthConsent.routes.js';
import { fakeLlmCompletionsRoutes } from '#src/http/routes/fakeLlmCompletions.routes.js';
import { mcpOAuthMetadataRoutes } from '#src/http/routes/mcpOAuth.routes.js';
import { buildContainer } from '#src/http/container.js';
import { schema } from '#src/http/schema/index.js';
import { formatError } from '#src/http/errors/formatError.js';
import {
  formatValidationFailure,
  isValidationFailure,
} from '#src/http/errors/formatValidationFailure.js';
import { otelMetrics } from '#src/infrastructure/observability/metrics.js';
import { LocalStorageProvider } from '#src/infrastructure/storage/LocalStorageProvider.js';
import { PinoLogger } from '#src/infrastructure/observability/PinoLogger.js';
import { setRootLogger } from '#src/infrastructure/observability/rootLogger.js';
import {
  describeGraphQLOperation,
  formatGraphQLOperation,
} from '#src/infrastructure/observability/graphqlOperation.js';
import { recordGraphQLOperation } from '#src/infrastructure/observability/graphqlOperationSpanName.js';
import {
  INBOUND_TRACEPARENT_MESSAGE,
  inboundTraceparentFields,
  isInboundTraceparentLoggingEnabled,
} from '#src/infrastructure/observability/inboundTraceparent.js';
import {
  fastifyOtelInstrumentation,
  flushObservability,
  isObservabilityEnabled,
} from '#src/infrastructure/observability/tracing.js';
import {
  ENV,
  LLM_PROVIDER_MODE,
  NODE_ENV,
  OAUTH_PROVIDER_MODE,
  STORAGE_PROVIDER,
} from '#src/infrastructure/config/constants.js';
import { CHAT_STREAM, ROUTES } from '#src/http/constants.js';
import type { GraphQLContext } from '#src/http/context.js';
import type { IHttpRequest } from '#src/http/ports/IHttpRequest.js';

/**
 * The `operationName` a GraphQL request selected, if it named one: from the
 * query string on GET, the JSON body on POST. A batched (array) body names
 * none, so the document's only operation is used, if it has one.
 */
function operationNameOf(request: IHttpRequest): string | undefined {
  const source = request.method === 'GET' ? request.query : request.body;
  const name = (source as { operationName?: unknown } | null)?.operationName;
  return typeof name === 'string' ? name : undefined;
}

/**
 * Fully configures an already-constructed Fastify instance (cors/cookie/
 * awilix/mercurius, all routes) without binding a port, and returns it.
 * Split out from `index.ts` so integration tests can get a real, fully-wired
 * app via `.inject()` without starting a real server — `index.ts` is reduced
 * to constructing the instance and calling this, then `.listen(...)`.
 *
 * Takes the instance as a parameter rather than constructing it here so
 * `index.ts` stays the single owner of process-level concerns (logger
 * destination, `listen()`, signal handling) while this function stays a pure
 * "wire everything onto this instance" step that tests can call directly.
 */
export async function buildApp(fastify: FastifyInstance): Promise<FastifyInstance> {
  if (isObservabilityEnabled) {
    await fastify.register(fastifyOtelInstrumentation.plugin());

    // Cloud Run's request-based billing throttles CPU as soon as no request
    // is in flight, well before the OTel SDK's batch-export timers would
    // fire, so telemetry could sit unexported until the next request — or be
    // lost when the instance scales to zero. Force-flush after every response
    // while the request still holds CPU. Runs after @fastify/otel's per-route
    // hooks have ended the request span (they're onSend-hook based), so the
    // flush captures complete spans.
    fastify.addHook('onResponse', () => flushObservability());

    // JEF-353, temporary. The SDK samples ParentBased, so an inbound
    // traceparent's sampled flag decides whether a trace is recorded at all,
    // and Cloud Run's front end injects one. A trace dropped that way leaves
    // nothing behind, so the only way to know how many we lose is to log what
    // arrives. `warn`, not `info`: production pino runs at `warn`
    // (`index.ts`), and this hook logs through Fastify's logger directly
    // rather than through `PinoLogger`'s pinned `info` child.
    if (isInboundTraceparentLoggingEnabled()) {
      fastify.addHook('onRequest', (request, _reply, done) => {
        request.log.warn(inboundTraceparentFields(request.headers), INBOUND_TRACEPARENT_MESSAGE);
        done();
      });
    }
  }

  await fastify.register(corsPlugin);
  await fastify.register(cookie);
  await fastify.register(originGuard);
  if (process.env[ENV.STORAGE_PROVIDER] === STORAGE_PROVIDER.LOCAL) {
    fastify.addContentTypeParser(
      ['application/octet-stream', 'text/plain', 'application/pdf'],
      { parseAs: 'buffer' },
      (_request, body, done) => done(null, body),
    );
  }
  fastify.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (_request, body, done) => {
      done(null, Object.fromEntries(new URLSearchParams(String(body))));
    },
  );

  const container = buildContainer();
  // Shared with the errorFormatter below, not constructed twice — same
  // fastify.log instance either way, so a second PinoLogger would just be
  // redundant, not meaningfully different.
  const logger = new PinoLogger(fastify.log);
  container.register({ logger: asValue(logger) });
  // The same logger for the infrastructure singletons built before this
  // container existed — the Postgres pool, the cache, the session
  // blocklist. See rootLogger.ts (JEF-351).
  setRootLogger(logger);

  await fastify.register(fastifyAwilixPlugin, {
    container,
    disposeOnClose: true,
    disposeOnResponse: true,
  });

  // Resolved once at boot so the adapter choice is logged; queued AI events are
  // flushed when the server closes (JEF-566).
  const { aiAnalytics } = container.cradle;
  fastify.addHook('onClose', async () => aiAnalytics.shutdown());

  if (process.env[ENV.STORAGE_PROVIDER] === STORAGE_PROVIDER.LOCAL) {
    fastify.put<{ Params: { '*': string }; Body: Buffer }>(
      '/uploads/_upload/*',
      async (request, reply) => {
        const storageKey = decodeURIComponent(request.params['*']);
        if (
          !/^users\/[^/]+\/applications\/[^/]+\/[^/]+$/.test(storageKey) ||
          storageKey.includes('..')
        ) {
          return reply.code(400).send({ error: 'Invalid storage key' });
        }

        await container.cradle.storageProvider.putObject(
          storageKey,
          request.body,
          request.headers['content-type']?.split(';', 1)[0] ?? 'application/octet-stream',
        );
        return reply.code(204).send();
      },
    );

    // Serves the URLs LocalStorageProvider.getSignedUrl hands out, which are
    // avatars only (JEF-51): they are meant to be seen by other users, like
    // the public Blob store's. Unauthenticated, like the upload route above.
    // A document is not served here, it is read through ROUTES.DOCUMENT_FILE
    // behind a signed link, the same as in production.
    fastify.get<{ Params: { '*': string } }>('/uploads/*', async (request, reply) => {
      const { storageProvider } = container.cradle;
      // Fastify has already percent-decoded the wildcard, so an encoded
      // `%2e%2e` arrives here as `..` and is caught by the same check.
      const storageKey = request.params['*'];
      if (!(storageProvider instanceof LocalStorageProvider)) {
        return reply.code(404).send({ error: 'Not found' });
      }
      if (storageProvider.resolveKeyPath(storageKey) === null) {
        return reply.code(400).send({ error: 'Invalid storage key' });
      }
      if (storageAccessFor(storageKey) !== 'public') {
        return reply.code(404).send({ error: 'Not found' });
      }

      const object = await storageProvider.openObject(storageKey);
      if (object === null) return reply.code(404).send({ error: 'Not found' });

      return reply
        .header('Content-Type', object.contentType)
        .header('Content-Length', object.size)
        .header('Content-Disposition', 'inline')
        .header('X-Content-Type-Options', 'nosniff')
        .send(object.stream);
    });
  }

  registerRoutes(fastify, [
    ...healthRoutes(),
    ...readyRoutes(() => container.cradle),
    ...remindersRoutes(() => container.cradle),
    ...pushNotificationsRoutes(() => container.cradle),
    ...digestRoutes(() => container.cradle),
    ...trashPurgeRoutes(() => container.cradle),
    ...accountPurgeRoutes(() => container.cradle),
    ...mcpOAuthMetadataRoutes(() => container.cradle),
    // Never present unless explicitly opted into — see FakeOAuthProvider.
    ...(process.env[ENV.OAUTH_PROVIDER_MODE] === OAUTH_PROVIDER_MODE.FAKE
      ? fakeOAuthConsentRoutes()
      : []),
    // Never present unless explicitly opted into — see fakeLlmCompletions.routes.ts.
    ...(process.env[ENV.LLM_PROVIDER_MODE] === LLM_PROVIDER_MODE.FAKE
      ? fakeLlmCompletionsRoutes()
      : []),
  ]);

  // Registered here rather than through registerRoutes because MCP resolves
  // its dependencies from a per-request DI scope. Every definition is wired,
  // not just the first: the GET/DELETE handlers exist to answer 405 rather
  // than let Fastify answer 404, and a hardcoded `[route]` would silently drop
  // them.
  for (const { method, path } of mcpRoutes(() => container.cradle)) {
    fastify.route({
      method,
      url: path,
      handler: async (request, reply) => {
        const route = mcpRoutes(() => diScopeOf(request).cradle).find((r) => r.method === method)!;
        await route.handler(toHttpRequest(request), toHttpResponse(reply));
      },
    });
  }
  // Registered directly (not through registerRoutes/RouteDefinition), same
  // as MCP above: handleChatStream writes to reply.raw incrementally and
  // needs the real FastifyRequest/FastifyReply, not the abstracted
  // IHttpRequest/IHttpResponse ports built for a single send().
  fastify.route({
    method: 'POST',
    url: ROUTES.CHAT_STREAM,
    bodyLimit: CHAT_STREAM.BODY_LIMIT_BYTES,
    handler: handleChatStream,
  });
  registerBillingWebhookRoute(fastify, () => container.cradle);
  registerCvImportRoute(fastify);
  // Streams a stored file, so it too needs the real reply (JEF-51).
  fastify.route({
    method: 'GET',
    url: ROUTES.DOCUMENT_FILE,
    preHandler: ipRateLimit('documentFileRateLimiter', 'document-file'),
    handler: handleDocumentFile,
  });
  fastify.route({
    method: 'GET',
    url: ROUTES.OAUTH_START,
    preHandler: ipRateLimit('oauthRateLimiter', 'oauth'),
    handler: async (request, reply) => {
      const route = oauthRoutes(() => diScopeOf(request).cradle).find(
        (r) => r.path === ROUTES.OAUTH_START,
      )!;
      await route.handler(toHttpRequest(request), toHttpResponse(reply));
    },
  });
  fastify.route({
    method: 'GET',
    url: ROUTES.OAUTH_CALLBACK,
    preHandler: ipRateLimit('oauthRateLimiter', 'oauth'),
    handler: async (request, reply) => {
      const route = oauthRoutes(() => diScopeOf(request).cradle).find(
        (r) => r.path === ROUTES.OAUTH_CALLBACK,
      )!;
      await route.handler(toHttpRequest(request), toHttpResponse(reply));
    },
  });
  fastify.route({
    method: 'GET',
    url: ROUTES.EXTENSION_OAUTH_DONE,
    preHandler: ipRateLimit('oauthRateLimiter', 'oauth'),
    handler: async (request, reply) => {
      const route = oauthRoutes(() => diScopeOf(request).cradle).find(
        (r) => r.path === ROUTES.EXTENSION_OAUTH_DONE,
      )!;
      await route.handler(toHttpRequest(request), toHttpResponse(reply));
    },
  });

  await fastify.register(mercurius, {
    schema,
    graphiql: process.env[ENV.NODE_ENV] !== NODE_ENV.PRODUCTION,
    validationRules: graphqlValidationRules(),
    errorFormatter: (result, ctx) => {
      // Not `result.errors?.map(formatError)` — formatError now takes a
      // second (logger) argument, and Array.prototype.map passes (value,
      // index, array) to its callback, so passed directly the array index
      // would land in that slot the same way `['1','2'].map(parseInt)`
      // famously misuses parseInt's radix parameter.
      //
      // A document that failed validation arrives as one error wrapping the
      // real list, so it is unwrapped here (JEF-472) rather than in
      // `formatError`, which maps one error to one.
      const errors = result.errors?.flatMap((err) =>
        isValidationFailure(err)
          ? formatValidationFailure(err, ctx.reply.request, logger, otelMetrics)
          : [formatError(err, logger)],
      );
      return { statusCode: 200, response: { ...result, errors } };
    },
    context: buildGraphQLContext,
  });

  // One line per request naming its operation, before it runs (JEF-689). A
  // request the client abandons never logs "request completed", so this is the
  // only line that says what it was. Variables and query text are left out:
  // they can hold passwords and personal data. Logged at `info`, so it shows in
  // dev and e2e and not in production (`warn`). The request's own logger
  // carries its `reqId`.
  fastify.graphql.addHook('preExecution', async (_schema, document, context) => {
    const { request } = context as unknown as GraphQLContext;
    const operation = describeGraphQLOperation(document, operationNameOf(request));
    if (!operation) return;
    context.reply.request.log.info(
      { operation: formatGraphQLOperation(operation) },
      'graphql operation',
    );
  });

  if (isObservabilityEnabled) {
    // Names the trace after the operation, e.g. `POST /graphql query
    // applications`, instead of every one being `POST /graphql` (JEF-346).
    fastify.graphql.addHook('preExecution', async (_schema, document, context) => {
      const { request } = context as unknown as GraphQLContext;
      recordGraphQLOperation(document, operationNameOf(request));
    });
  }

  return fastify;
}
