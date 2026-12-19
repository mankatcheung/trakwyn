# No `# syntax=docker/dockerfile:1` line: it makes BuildKit pull the frontend
# image from Docker Hub, an anonymous pull that CI's shared runner IPs get
# rate-limited on (429). The frontend bundled with BuildKit supports everything
# used below (`RUN --mount=type=cache`).
#
# Production image for apps/api, deployed to Cloud Run (see infra/gcp/).
# Build from the repo root — the pnpm workspace and lockfile live there:
#
#   docker build -f apps/api/Dockerfile -t trakwyn-api .
#   docker run --rm -p 8080:8080 --env-file apps/api/.env -e PORT=8080 trakwyn-api
#
# Migrations are not run here: CI's migrate-db job applies them before
# deploy-api ships a new image.

ARG NODE_VERSION=26
# Google's public cache of Docker Hub's official images: the same image and
# digest, but without Docker Hub's anonymous rate limit, which took the Cloud
# Run deploy down with `429 Too Many Requests` (run #1314). It is the default
# so `docker build` needs no login. CI overrides NODE_IMAGE with our own
# digest-pinned copy in Artifact Registry (infra/base-images.txt, JEF-406), so
# the build depends on no public registry at all.
ARG NODE_IMAGE=mirror.gcr.io/library/node:${NODE_VERSION}-slim

FROM ${NODE_IMAGE} AS build
WORKDIR /repo
# Node 26 no longer bundles corepack; install the pinned pnpm from
# package.json's `packageManager` field. HUSKY=0 skips the root `prepare`
# script's git hooks, which need a .git directory.
ENV HUSKY=0
RUN --mount=type=bind,source=package.json,target=/tmp/package.json \
    npm install -g "$(node -p "require('/tmp/package.json').packageManager.split('+')[0]")"

# Manifests first, so the dependency layer is only rebuilt when they change.
# Every workspace manifest is copied (not just the API's) because
# --frozen-lockfile checks the lockfile against the whole workspace.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/cli/package.json apps/cli/
COPY apps/extension/package.json apps/extension/
COPY apps/mobile/package.json apps/mobile/
COPY apps/web/package.json apps/web/
COPY packages/ui/package.json packages/ui/
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter @trakwyn/api...

COPY tsconfig.base.json ./
COPY apps/api apps/api
RUN pnpm --filter @trakwyn/api build

# A self-contained copy of the API with production dependencies only.
# --legacy: the API has no workspace dependencies to inject, so the
# inject-workspace-packages mode `pnpm deploy` otherwise requires buys nothing.
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm --filter @trakwyn/api deploy --prod --legacy /out \
 && rm -rf /out/src /out/drizzle /out/scripts /out/docker /out/Dockerfile* /out/*.config.* \
          /out/tsconfig*.json

# Drop what the server never loads:
#  - declaration files and their maps: tsc emits them for the workspace, and
#    nothing imports types at runtime. The .js.map files stay, for
#    --enable-source-maps.
#  - dist/evals and dist/__tests__: the manual AI eval runner and test helpers.
#  - drizzle-orm's unused optional peers (Prisma, PGlite, libSQL, TypeScript,
#    ...), which pnpm links in and which pull ~400 MB of packages the API never
#    imports. PGlite is a devDependency used only for `pglite:` URLs outside
#    production (see createDb.ts). The script fails the build if a package it
#    keeps is left with a broken link.
RUN find /out/dist \( -name '*.d.ts' -o -name '*.d.ts.map' \) -delete \
 && rm -rf /out/dist/evals /out/dist/__tests__ \
 && node apps/api/docker/prune-store.mjs /out

FROM ${NODE_IMAGE} AS runtime
# The commit SHA this image was built from (JEF-362), reported as the OTel
# service.version. CI passes it as a build arg; baking it into the image
# rather than setting it on the Cloud Run service keeps Terraform, which owns
# the service's env, from seeing drift on every deploy.
ARG APP_RELEASE=dev
ENV NODE_ENV=production \
    PORT=8080 \
    APP_RELEASE=$APP_RELEASE
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 8080
# Plain node rather than `pnpm start`: no package manager in the runtime
# image, and the default `#src/*` import condition resolves to dist/.
# --import preloads OpenTelemetry before the app is imported, which is the
# only way its instrumentations can patch ESM modules (JEF-346).
# --enable-source-maps makes a logged stack name the .ts file and line that
# threw; tsc emits the maps into dist/ and they ship with it.
CMD ["node", "--enable-source-maps", "--import", "./dist/instrumentation.js", "dist/index.js"]
