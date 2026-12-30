# Trakwyn

[![CI & Deploy](https://github.com/mankatcheung/trakwyn/actions/workflows/ci.yml/badge.svg)](https://github.com/mankatcheung/trakwyn/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg)](./LICENSE)
![Node.js >= 24](https://img.shields.io/badge/Node.js-%3E%3D24-339933?logo=node.js&logoColor=white)
![pnpm >= 9](https://img.shields.io/badge/pnpm-%3E%3D9-F69220?logo=pnpm&logoColor=white)
![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)

Trakwyn is an end-to-end job search platform that keeps your entire pipeline in one place: track applications, interview rounds, contacts, and offers; maintain a structured candidate profile and versioned resumes or cover letters; and use grounded AI assistance across the web, iOS & Android, a browser clipper, a terminal CLI, and a built-in Model Context Protocol (MCP) server.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/screenshots/board-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="./apps/web/public/screenshots/board-light.webp">
    <img alt="Trakwyn application pipeline board" src="./apps/web/public/screenshots/board-light.webp" width="100%">
  </picture>
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/screenshots/application-detail-dark.webp">
        <source media="(prefers-color-scheme: light)" srcset="./apps/web/public/screenshots/application-detail-light.webp">
        <img alt="Application detail, interview rounds, and timeline" src="./apps/web/public/screenshots/application-detail-light.webp" width="100%">
      </picture>
      <p align="center"><sub><strong>Application Workspace</strong> — rounds, offers, notes, contacts &amp; timeline</sub></p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/screenshots/resume-dark.webp">
        <source media="(prefers-color-scheme: light)" srcset="./apps/web/public/screenshots/resume-light.webp">
        <img alt="Grounded resume and cover letter editor" src="./apps/web/public/screenshots/resume-light.webp" width="100%">
      </picture>
      <p align="center"><sub><strong>Document Editor</strong> — version snapshots, ATS match score &amp; grounded AI</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/screenshots/assistant-dark.webp">
        <source media="(prefers-color-scheme: light)" srcset="./apps/web/public/screenshots/assistant-light.webp">
        <img alt="Job-search AI assistant with confirm-before-write proposals" src="./apps/web/public/screenshots/assistant-light.webp" width="100%">
      </picture>
      <p align="center"><sub><strong>AI Assistant</strong> — searchable chat history &amp; user-confirmed write proposals</sub></p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/screenshots/analytics-dark.webp">
        <source media="(prefers-color-scheme: light)" srcset="./apps/web/public/screenshots/analytics-light.webp">
        <img alt="Job search analytics dashboard" src="./apps/web/public/screenshots/analytics-light.webp" width="100%">
      </picture>
      <p align="center"><sub><strong>Analytics</strong> — response times, channel performance, stage funnel &amp; offers</sub></p>
    </td>
  </tr>
</table>

---

## Features

### Application Pipeline & Views

- **Flexible board & list views** — track applications from draft to offer, choosing which details (role, location, date, tags, status, starred, ghosted) appear on each row or Kanban card.
- **Interviews, offers & contacts** — log structured interview rounds and outcomes, multi-currency offers (with bonus, equity, benefits, and COLA), recruiter contacts, message threads, and activity history per application.
- **Calendar, reminders & digests** — schedule interviews and follow-ups with email (Brevo) and Web Push notifications, plus an optional weekly activity digest.
- **Analytics, share links & Trash** — inspect response times, channels, and conversion funnels; publish read-only progress share links; and restore trashed applications within 30 days before permanent purge.

### Documents & Candidate Profile

- **Structured candidate profile** — maintain work experience, education, skills, certifications, spoken languages, projects, and awards manually or via AI-assisted **CV import**.
- **Versioned document editor** — draft and attach resumes, cover letters, and supporting files using a rich TipTap editor on web (with Markdown round-tripping on mobile), automatic draft snapshots with one-click restore, ATS keyword/requirement scoring, and PDF export.
- **Pluggable file storage** — store uploads on local disk in development (`STORAGE_PROVIDER=local`) or split public/private Vercel Blob stores in production (`STORAGE_PROVIDER=vercel-blob`).

### Grounded AI — Hosted & Bring-Your-Own-Key

- **Hosted AI + 9+ BYOK providers** — optionally run hosted **Trakwyn AI** (Google Cloud Vertex AI MaaS with zero data retention by default and prompt logging off) and/or connect your own encrypted API key for **OpenAI**, **Anthropic (Claude)**, **Google AI**, **OpenRouter**, **Mistral**, **Groq**, **xAI (Grok)**, **DeepSeek**, **NVIDIA NIM**, or any **custom OpenAI-compatible** endpoint, with user-ordered provider fallback.
- **Hallucination-guarded writing & prep** — parse postings (JSON-LD `schema.org/JobPosting` first, LLM fallback), tailor resumes and cover letters with grounding checks that refuse unverified employers or credentials, polish selected text inline (_Rewrite_, _Shorten_, _Make more formal_, _Fix grammar_), research company briefings (company site + optional Tavily search), and practice tailored mock-interview questions with experience-backed talking points.
- **Confirm-before-write chat assistant** — ask questions across your entire search in a streaming assistant with full searchable history; non-destructive mutations are proposed as interactive confirmation cards (`ChatActionProposal`) and never executed silently. Data flows and privacy guarantees are audited in [docs/ai-data-handling.md](./docs/ai-data-handling.md).

### Everywhere You Work

- **Web app** ([`apps/web`](./apps/web)) — available in 5 locales (`en`, `en-GB`, `zh-CN`, `zh-HK`, `zh-TW`), including localized marketing pages, guides and articles.
- **Mobile app** ([`apps/mobile`](./apps/mobile)) — native iOS and Android client built with Expo Router.
- **Trakwyn Clipper** ([`apps/extension`](./apps/extension)) — Manifest V3 browser extension (WXT) for **Chrome**, **Firefox**, and **Safari**, clipping postings straight from LinkedIn, Indeed, Glassdoor, Greenhouse, Lever, and Workday (with one-click AI parsing for arbitrary pages).
- **CLI** ([`apps/cli`](./apps/cli)) — `tw` command-line client for authenticating and managing applications from the terminal.
- **MCP server** ([details below](#mcp-server)) — connect Claude Desktop, Claude Code, Cursor, or any MCP client over OAuth 2.1 + PKCE or scoped API tokens.

---

## Monorepo & Architecture

| Workspace          | Path                                       | Stack & Responsibility                                                                                                                           |
| ------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **API**            | [`apps/api`](./apps/api)                   | Fastify + Mercurius + Pothos GraphQL server and MCP endpoint (`POST /mcp`). Drizzle ORM over PostgreSQL / PGlite, Awilix DI, Clean Architecture. |
| **Web**            | [`apps/web`](./apps/web)                   | TanStack Start + TanStack Query React frontend, Tailwind CSS v4, TipTap editor, i18next, Playwright E2E & guide verification.                    |
| **Mobile**         | [`apps/mobile`](./apps/mobile)             | Expo Router (React Native) iOS & Android app with SecureStore token rotation, Markdown draft editor, and 4-tier Jest + Maestro test suite.       |
| **Extension**      | [`apps/extension`](./apps/extension)       | "Trakwyn Clipper" WXT Manifest V3 extension targeting Chrome, Firefox, and Safari (with Xcode wrapper).                                          |
| **CLI**            | [`apps/cli`](./apps/cli)                   | `@trakwyn/cli` (`tw`) Commander-based terminal client over GraphQL.                                                                              |
| **UI Library**     | [`packages/ui`](./packages/ui)             | `@trakwyn/ui` shared React 19 + Tailwind CSS v4 component library developed in Storybook.                                                        |
| **Infrastructure** | [`infra/`](./infra)                        | Terraform modules and runbooks for GCP Cloud Run, Neon Postgres, Vercel, Cloudflare, Upstash Redis, PostHog, Axiom, Brevo, and Polar.            |
| **Docs & Guides**  | [`docs/`](./docs), [`content/`](./content) | MCP OAuth design, AI data-handling audit, OpenTelemetry observability guide, and marketing site guides and articles.                             |

Key engineering conventions (documented in full in [CLAUDE.md](./CLAUDE.md)):

- **Clean Architecture in `apps/api/src/`** — strict inward dependency direction (`domain` → `use-cases` → `interface-adapters` → `infrastructure` / `http`), enforced in CI by architecture tests (`dependencyRule.test.ts`, `domainErrors.test.ts`, `constantsPlacement.test.ts`).
- **End-to-end GraphQL codegen** — API types flow to web, mobile, and extension clients via GraphQL Code Generator and schema-validated operations rather than a shared runtime DTO package.
- **Security by default** — HttpOnly cookie sessions with Redis/in-memory revoked-session blocklisting and 90-day absolute lifetime caps, TOTP two-factor auth, Google & GitHub OAuth, step-up re-authentication, AES-encrypted TOTP secrets and BYOK keys at rest, and SSRF-hardened outbound requests (`IOutboundUrlPolicy` + DNS-pinned `outboundFetch`).
- **Observability** — OpenTelemetry traces, metrics, and logs shipped to Axiom, operational crash/error health in PostHog, and offline LLM evals in Langfuse ([docs/observability.md](./docs/observability.md)).

---

## Quick Start

### Prerequisites

- **Node.js** `>= 24`
- **pnpm** `>= 9`

### Local Setup

1. **Install dependencies** from the repository root:

   ```bash
   pnpm install
   ```

2. **Configure environment files** — copy the API and web templates:

   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   ```

   [`apps/api/.env.example`](./apps/api/.env.example) works out of the box for local development:
   - `DATABASE_URL` defaults to `pglite:./.pglite` — an in-process PostgreSQL instance stored in `apps/api/.pglite` (no Postgres server to install). You can also point it at any `postgres://…` database.
   - `JWT_SECRET`, `JWT_REFRESH_SECRET`, `TOTP_ENCRYPTION_KEY`, and `LLM_API_KEY_ENCRYPTION_KEY` ship with local placeholders; replace them with strong random values for any shared or production environment (production refuses to run AI features with placeholder secrets).
   - If you do not have a Brevo API key locally, set `EMAIL_PROVIDER=console` in `apps/api/.env` so outbound emails (and confirmation/reset links) log to the terminal instead of calling Brevo with an empty key.
   - Other optional integrations (OAuth, Web Push VAPID, Upstash Redis, Polar billing, Tavily search, Hosted AI, Turnstile, Axiom, PostHog) can stay blank locally — disabled features degrade cleanly or use local fakes.

3. **Apply database migrations:**

   ```bash
   pnpm db:migrate
   ```

4. **Start the development servers** (runs both API and web via Turborepo):

   ```bash
   pnpm dev
   ```

   - **Web app:** `http://localhost:3000` (proxies `/graphql` to the API)
   - **GraphQL & MCP API:** `http://localhost:3001` (`/graphql`, `/mcp`)

> **Running tests & E2E locally:** copy [`apps/api/.env.test.example`](./apps/api/.env.test.example) to `apps/api/.env.test` so local `.env` overrides (such as billing or plan flags) do not interfere with API integration suites. Before running Playwright E2E, copy `.env.e2e.example` to `.env.e2e` in `apps/api` and `apps/web`, stop `pnpm dev`, and run `pnpm --filter @trakwyn/api db:migrate:e2e` to initialize `apps/api/.pglite-e2e`. Inside a linked git worktree, `pnpm setup:worktree` copies the env templates, assigns isolated dev ports, migrates the dev database, and seeds demo data automatically (still run `pnpm --filter @trakwyn/api db:migrate:e2e` before Playwright E2E).

### Common Commands

```bash
pnpm dev                 # Start API + web dev servers
pnpm build               # Build all apps and packages
pnpm typecheck           # Type-check the entire monorepo
pnpm test                # Run unit, architecture, and integration test suites
pnpm lint                # Lint all workspaces with ESLint
pnpm format              # Format code and Markdown with Prettier

pnpm db:generate         # Generate Drizzle SQL migrations after schema changes
pnpm db:migrate          # Apply pending PostgreSQL migrations

# Inspect the local database in Drizzle Studio (stop `pnpm dev` first when using PGlite)
cd apps/api && pnpm db:studio

# Regenerate typed GraphQL documents (requires the API running at localhost:3001)
cd apps/web && pnpm codegen

# Run mobile Maestro E2E flows locally on simulator/emulator
pnpm e2e:local

# Develop shared UI components in Storybook (http://localhost:6006)
pnpm --filter @trakwyn/ui storybook
```

### Self-Hosting Notes

Trakwyn is licensed under [AGPL-3.0](./LICENSE) and designed to run cleanly on self-hosted infrastructure:

- **All features unlocked by default:** leave `PLANS_ENFORCED` unset (the default) so every user gets full feature access without configuring Polar billing.
- **Bring-your-own-key by default:** leave `HOSTED_AI_ENABLED` unset so AI actions run exclusively through each user's own encrypted provider key.
- **Production checklist:** use a real `postgres://` `DATABASE_URL` and `CACHE_PROVIDER=redis` (Upstash), generate unique secrets, and set `API_ORIGIN`, `WEB_APP_ORIGIN`, `CORS_ORIGIN`, and `COOKIE_DOMAIN` (leading-dot registrable domain when web and API sit on sibling subdomains). Detailed deployment runbooks live under [`infra/`](./infra).

---

## MCP Server

The API ships a built-in [Model Context Protocol](https://modelcontextprotocol.io) server at `POST /mcp` (`https://api.trakwyn.com/mcp` in production, `http://localhost:3001/mcp` locally) so AI assistants such as Claude Desktop, Claude Code, and Cursor can query your job search and — when granted `full` access — log or update records on your behalf.

- **Scoped access:** `read` credentials only see and reach read-only tools; `full` credentials can also create, update, or soft-trash records.
- **No permanent deletes:** there are no hard-delete MCP tools. `trash_application` moves an application to Trash, where it remains restorable from the web app for 30 days.
- **Protocol & annotations:** identifies as `trakwyn-mcp` `v1.0.0`, speaks MCP `2025-03-26` (with `2024-11-05` backwards compatibility) over stateless JSON-RPC `POST` (`initialize`, `tools/list`, `tools/call`), and attaches `readOnlyHint`, `destructiveHint`, and `idempotentHint` annotations to every tool.

### Connecting with OAuth (recommended)

Most MCP clients support OAuth 2.1 + PKCE (`S256`) with dynamic public-client registration, rotating refresh tokens, and grant-wide revocation (`POST /oauth/revoke`). Point your client at `https://api.trakwyn.com/mcp` — it discovers the authorization server automatically via `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server` and displays an explicit `read` or `full` consent screen in your browser. See [docs/mcp-oauth.md](./docs/mcp-oauth.md) for the complete flow and security model (`API_ORIGIN` must be set in production).

```bash
claude mcp add --transport http trakwyn https://api.trakwyn.com/mcp
```

### Connecting with API Tokens (fallback)

For scripts, CI jobs, or clients without OAuth support, generate a `trakwyn_…` token under **Settings → Integrations → API tokens** (`Read-only` or `Full access`) and pass it as `Authorization: Bearer <token>`.

> **Transport note:** `POST /mcp` implements stateless JSON-RPC over HTTP `POST` (no `GET`/SSE stream or server-side session negotiation). Clients that strictly require SSE streaming may not connect.

<details>
<summary><strong>Verify with curl &amp; token CLI examples</strong></summary>

Register in Claude Code with a static bearer token:

```bash
claude mcp add --transport http trakwyn https://api.trakwyn.com/mcp \
  --header "Authorization: Bearer <token>"
```

List available tools:

```bash
curl -s https://api.trakwyn.com/mcp \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Call a tool:

```bash
curl -s https://api.trakwyn.com/mcp \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call",
       "params":{"name":"list_applications","arguments":{"status":"interviewing"}}}'
```

</details>

<details>
<summary><strong>Read-only tools (21 tools — <code>read</code> or <code>full</code> scope)</strong></summary>

All tools are strictly scoped to the authenticated user. `list_applications` is cursor-paginated (`{ items, hasNextPage, nextCursor }`); the `generate_mock_*` tools draft interview prep suggestions without saving records.

| Tool                                | Arguments                                                                   |
| ----------------------------------- | --------------------------------------------------------------------------- |
| `list_applications`                 | `status`, `limit`, `cursor` (all optional)                                  |
| `get_application`                   | `applicationId`                                                             |
| `list_notes`                        | `applicationId`                                                             |
| `list_contacts`                     | `applicationId`                                                             |
| `list_interview_rounds`             | `applicationId`                                                             |
| `list_mock_interview_questions`     | `interviewRoundId`                                                          |
| `generate_mock_interview_questions` | `interviewRoundId` (`prompt`, `count`, `useProfile`, `documentId` optional) |
| `generate_mock_interview_answer`    | `mockInterviewQuestionId` (`prompt`, `useProfile`, `documentId` optional)   |
| `generate_mock_talking_points`      | `mockInterviewQuestionId` (`useProfile`, `documentId` optional)             |
| `list_work_experiences`             | —                                                                           |
| `list_educations`                   | —                                                                           |
| `list_skills`                       | —                                                                           |
| `list_certifications`               | —                                                                           |
| `list_languages`                    | —                                                                           |
| `list_projects`                     | —                                                                           |
| `list_awards`                       | —                                                                           |
| `list_documents`                    | `applicationId`                                                             |
| `list_offers`                       | `applicationId`                                                             |
| `list_activity`                     | `applicationId`                                                             |
| `list_calendar_events`              | —                                                                           |
| `get_analytics`                     | —                                                                           |

</details>

<details>
<summary><strong>Write tools (26 tools — <code>full</code> scope required)</strong></summary>

Required arguments are shown below; each write tool also accepts optional fields defined in its JSON Schema. `trash_application` is the only tool marked `destructiveHint: true` (30-day Trash soft delete). `create_offer` requires a plan with offers enabled (`PLAN_REQUIRED` in `error.data.code` otherwise).

| Tool                             | Required arguments              |
| -------------------------------- | ------------------------------- |
| `create_application`             | `company`, `role`               |
| `update_application`             | `applicationId`                 |
| `trash_application`              | `applicationId`                 |
| `create_note`                    | `applicationId`, `content`      |
| `update_note`                    | `noteId`, `content`             |
| `create_contact`                 | `applicationId`, `name`         |
| `update_contact`                 | `contactId`                     |
| `create_interview_round`         | `applicationId`                 |
| `update_interview_round`         | `interviewRoundId`              |
| `create_offer`                   | `applicationId`, `baseSalary`   |
| `update_offer`                   | `offerId`                       |
| `create_mock_interview_question` | `interviewRoundId`, `question`  |
| `create_skill`                   | `name`                          |
| `update_skill`                   | `skillId`                       |
| `create_education`               | `institution`, `startDate`      |
| `update_education`               | `educationId`                   |
| `create_work_experience`         | `company`, `title`, `startDate` |
| `update_work_experience`         | `workExperienceId`              |
| `create_certification`           | `name`                          |
| `update_certification`           | `certificationId`               |
| `create_language`                | `name`                          |
| `update_language`                | `languageId`                    |
| `create_project`                 | `name`                          |
| `update_project`                 | `projectId`                     |
| `create_award`                   | `title`                         |
| `update_award`                   | `awardId`                       |

</details>

---

## Documentation

- **[CLAUDE.md](./CLAUDE.md)** — monorepo architecture, Clean Architecture layer rules, testing tiers, and contribution workflow (plus nested `CLAUDE.md` files per app and subsystem).
- **[docs/mcp-oauth.md](./docs/mcp-oauth.md)** — OAuth 2.1 + PKCE discovery, dynamic registration, consent, and token revocation for MCP clients.
- **[docs/ai-data-handling.md](./docs/ai-data-handling.md)** — code-enforced audit of every outbound AI, web-search, and telemetry flow.
- **[docs/observability.md](./docs/observability.md)** — signal ownership and trace correlation across Axiom, PostHog, and Langfuse.
- **[content/README.md](./content/README.md)** — authoring marketing site guides and articles, and automated screenshot verification for the guides.
- **[`infra/*/README.md`](./infra)** — Terraform and operational runbooks for Cloud Run, Neon, Vercel, Cloudflare, Upstash, PostHog, Axiom, Brevo, and Polar.

## Releases

The API and web app deploy continuously on merges to `main` (identified live by commit SHA) and are versioned alongside the client packages using [release-please](https://github.com/googleapis/release-please):

- **Server pair (`apps/api` and `apps/web`):** linked on one shared version written to each app's `version.txt` and `CHANGELOG.md` (tagged `api-v…` and `web-v…` for changelogs and self-hosted pinning, without triggering deploy paths on release PRs).
- **Clients (`apps/extension`, `apps/mobile`, and `apps/cli`):** independently versioned in each package's `package.json` (`clipper-v…`, `mobile-v…`, `cli-v…`). `packages/ui` is internal and unversioned.
- Conventional squash-commit titles on `main` (`fix` → patch, `feat` → minor, `!` / `BREAKING CHANGE` → major) keep each open release PR and changelog up to date automatically; versions and changelogs are never edited by hand.

## License

[AGPL-3.0](./LICENSE)
