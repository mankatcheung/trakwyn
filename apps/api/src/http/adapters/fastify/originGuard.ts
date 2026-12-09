import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { COOKIES, ORIGIN_GUARD_ERROR, ORIGIN_GUARD_SAFE_METHODS } from '#src/http/constants.js';
import {
  buildOriginPredicate,
  isSchemeOnlyExtensionOrigin,
} from '#src/http/adapters/fastify/allowedOrigins.js';

/**
 * Refuses a state-changing request that rides on the auth cookies from an
 * origin the API does not trust (JEF-746). The cookies are `SameSite=None` in
 * production, so a browser attaches them to a request from any site, and CORS
 * only stops a page reading the response, not the request running.
 *
 * Requests with no auth cookie (mobile, CLI, API tokens, MCP) carry no ambient
 * credential and are left alone, as are requests with no `Origin` header
 * (non-browser clients). Safari and Firefox extension origins are on the
 * CORS list by scheme, for the Clipper's Bearer requests, but are refused here
 * when they carry a cookie (see `isSchemeOnlyExtensionOrigin`). Registered
 * after the cookie plugin.
 */
export default fp(async function originGuard(fastify: FastifyInstance) {
  const isAllowed = buildOriginPredicate();
  fastify.addHook('onRequest', async (request, reply) => {
    if (ORIGIN_GUARD_SAFE_METHODS.has(request.method)) return;
    const origin = request.headers.origin;
    if (origin === undefined) return;
    const cookies = request.cookies ?? {};
    if (!cookies[COOKIES.ACCESS_TOKEN] && !cookies[COOKIES.REFRESH_TOKEN]) return;
    if (isAllowed(origin) && !isSchemeOnlyExtensionOrigin(origin)) return;
    return reply.code(403).send(ORIGIN_GUARD_ERROR);
  });
});
