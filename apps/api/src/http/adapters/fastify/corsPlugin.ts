import fp from 'fastify-plugin';
import cors from '@fastify/cors';
import type { FastifyInstance } from 'fastify';
import { CORS_PREFLIGHT_MAX_AGE_S } from '#src/http/constants.js';
import { buildOriginPredicate } from '#src/http/adapters/fastify/allowedOrigins.js';

export default fp(async function corsPlugin(fastify: FastifyInstance) {
  const isAllowed = buildOriginPredicate();
  await fastify.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      // One allowlist for CORS and the origin guard (JEF-746): the listed
      // origins, the Clipper, and a configured preview pattern outside
      // production. There is no `*.vercel.app` wildcard.
      if (isAllowed(origin)) return cb(null, true);
      // Refused, not failed. Handing an Error to this callback makes
      // @fastify/cors throw, which surfaces as a 500 — so a routine
      // cross-origin request from an origin we simply do not list looked
      // like the API falling over, and burned a server error in the logs
      // and metrics every time. Answering `false` omits the
      // Access-Control-Allow-Origin header instead, which is what actually
      // enforces CORS: the browser blocks the response. The request is
      // still refused; it is now refused correctly.
      cb(null, false);
    },
    credentials: true,
    // @fastify/cors defaults to GET,HEAD,POST (the CORS-spec "simple"
    // methods) when this is omitted — fine while every route was GraphQL
    // POST, but the local-storage upload PUT route below needs it listed
    // explicitly or its preflight response omits PUT and the browser drops
    // the real request before it's ever sent.
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE'],
    // Lets the browser skip the OPTIONS round trip on repeat calls (JEF-536).
    maxAge: CORS_PREFLIGHT_MAX_AGE_S,
  });
});
