# infra/gcp: the API on Google Cloud Run

Terraform for everything `apps/api` needs on Google Cloud (JEF-335). `apps/web` stays on Vercel. The database is Neon Postgres in `aws-eu-central-1` (Frankfurt) since JEF-342; it, Upstash, Vercel Blob, Brevo and Axiom are reached over the internet.

| File                     | What it declares                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| `apis.tf`                | The Google APIs the rest depends on                                                                    |
| `artifact_registry.tf`   | Docker repository `trakwyn`, keeping the five newest images                                            |
| `secrets.tf`             | One Secret Manager secret per sensitive env var, containers only                                       |
| `iam.tf`                 | Runtime service account (reads its secrets), CI's deployer account, and the scheduler's `cron-invoker` |
| `chrome_web_store.tf`    | The service account the Clipper release job uploads to the Chrome Web Store as (JEF-419)               |
| `wif.tf`                 | Workload Identity Federation: this repo's `main` branch may act as the deployer, and nothing else can  |
| `cloud_run.tf`           | The `trakwyn-api` service, public invoker binding, and the `api.trakwyn.com` domain mapping            |
| `scheduler.tf`           | The three daily `/admin/*` jobs that replaced Vercel Cron, authenticated by OIDC token                 |
| `billing_kill_switch.tf` | Monthly Cloud Billing budget, Pub/Sub alert topic, least-privilege IAM, and Gen 2 kill-switch function |
| `billing-kill-switch/`   | Node.js 22 CloudEvent handler packaged by Terraform to detach billing when spend passes the threshold  |

**Who owns what.** Terraform owns configuration; CI owns releases. After the first apply, the service's image is in `ignore_changes`, and every merge to `main` builds, pushes and rolls out a new image through `.github/workflows/ci.yml`'s `deploy-api` job. Change scaling, env vars or IAM here; never click them into the console, or the next `terraform apply` will revert them.

**Secrets never enter Terraform state.** Terraform creates the secret containers and Cloud Run references them by name; the values are added out of band. The scheduler jobs hold no secret either: each request carries a Google-signed OIDC ID token for the `cron-invoker` service account, with `API_ORIGIN` as its audience, and `cronAuth.ts` checks the signature, audience and that the email is `CRON_INVOKER_SA` (JEF-336). Before that, `scheduler.tf` read `CRON_SECRET` into state to set a bearer header.

## First-time setup

You need `gcloud`, Terraform ≥ 1.9, Docker, and owner access to the project and its billing account. Run everything from `infra/gcp/`.

The API goes into the existing **trakwyn** project, ID `job-finder-503217`. gcloud does not start under Python 3.13+; point it at an older interpreter first (`export CLOUDSDK_PYTHON=/usr/bin/python3`).

### 1. Bootstrap (by hand, once)

```bash
export PROJECT_ID=job-finder-503217
export REGION=europe-west1

gcloud auth login
gcloud config set project "$PROJECT_ID"
gcloud billing projects describe "$PROJECT_ID" --format="value(billingEnabled)"   # must print True

# Budget alerts and the billing kill switch are now managed in Terraform
# (billing_kill_switch.tf, JEF-758). If an older hand-created "trakwyn monthly"
# budget exists from an earlier bootstrap, retire or delete it after applying
# Terraform so notifications are not duplicated:
#   gcloud billing budgets list --billing-account=<BILLING_ACCOUNT_ID>

# Terraform state. Versioned, so a bad apply can be recovered from.
gcloud storage buckets create "gs://$PROJECT_ID-tfstate" --location="$REGION" \
  --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets update "gs://$PROJECT_ID-tfstate" --versioning
```

Verify ownership of `trakwyn.com` for the account that will run Terraform, in [Google Search Console](https://search.google.com/search-console). The domain mapping fails without it.

The project isn't new, so check that nothing already uses a name this configuration creates. A clash fails the apply; import the existing resource or rename the new one before going on. An error saying an API is not enabled means nothing of that kind exists yet.

```bash
gcloud iam service-accounts list --format="value(email)"                  # trakwyn-api@, github-deployer@, cron-invoker@
gcloud iam workload-identity-pools list --location=global --format="value(name)"   # .../github
gcloud artifacts repositories list --location="$REGION" --format="value(name)"     # trakwyn
gcloud secrets list --format="value(name)"                                # jwt-secret, cron-secret, ...
gcloud run services list --region="$REGION" --format="value(metadata.name)"        # trakwyn-api
gcloud scheduler jobs list --location="$REGION" --format="value(name)"             # trakwyn-api-*
```

### 2. Configure and create the repository and secret containers

```bash
gcloud auth application-default login
cp terraform.tfvars.example terraform.tfvars      # gitignored; fill it in
terraform init -backend-config="bucket=$PROJECT_ID-tfstate"

terraform apply \
  -target=google_artifact_registry_repository.api \
  -target=google_secret_manager_secret.api
```

The targeted apply comes first because the full apply needs things that don't exist yet: an image to create the service with, and a version of every secret the service references.

### 3. Secrets

Every secret needs a version before Cloud Run will start a revision. The production values already live in the API's production env file, so load them from it rather than by hand. Pull a current copy first — the Vercel dashboard is the source of truth, not whatever file is on disk:

```bash
cd apps/api && vercel env pull .env.production --environment=production && cd -
./load-secrets.sh ../../apps/api/.env.production            # dry run: what it would upload
./load-secrets.sh ../../apps/api/.env.production --apply    # upload
```

The dry run never prints a value. It reports anything missing or left as a placeholder, and exits non-zero until every secret has one. `UPSTASH_REDIS_REST_TOKEN` is **not** in that file and has to come from the Upstash dashboard. `UPSTASH_REDIS_REST_URL` is not secret and belongs in `terraform.tfvars`, copied from `terraform -chdir=../upstash output -raw rest_url`. The database itself is Terraform in `infra/upstash` (JEF-378). Its value is copied rather than read across roots, because reading that root's state would also read the Redis credentials it holds (`infra/upstash/README.md`).

`BLOB_PUBLIC_READ_WRITE_TOKEN` and `BLOB_PRIVATE_READ_WRITE_TOKEN` are never read from the file. The script fetches each from the Vercel API for the Blob stores `infra/vercel` manages (JEF-381, JEF-51), using that root's `blob_store_id` (avatars, public), `documents_blob_store_id` (documents, private) and `team_id` outputs, and pipes it straight to Secret Manager. So apply `infra/vercel` first, and run the script with `TF_VAR_vercel_api_token` set (`source ../vercel/.envrc`). The tokens stay out of Terraform state on purpose: the provider's `vercel_blob_store_secrets` data source would have written them into state.

**Adding the private store to a running service** is a rollout with an order, because Cloud Run will not start a revision whose secret has no version: `infra/vercel/README.md`, "Moving documents to the private store".

Secret IDs are the env var names in lower-kebab-case:

| Secret ID                       | Value                                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `jwt-secret`                    | copy from the current production config, or sessions are invalidated                                                                        |
| `jwt-refresh-secret`            | copy from the current production config                                                                                                     |
| `totp-encryption-key`           | copy from the current production config, or 2FA secrets can't be read                                                                       |
| `llm-api-key-encryption-key`    | copy from the current production config, or users' AI keys can't be read                                                                    |
| `database-url`                  | Neon **pooled** connection string (host contains `-pooler`), with `?sslmode=require` — see below                                            |
| `upstash-redis-rest-token`      | Upstash token                                                                                                                               |
| `blob-public-read-write-token`  | fetched from Vercel by `load-secrets.sh` for `infra/vercel`'s public Blob store (avatars)                                                   |
| `blob-private-read-write-token` | fetched from Vercel by `load-secrets.sh` for `infra/vercel`'s private Blob store (documents)                                                |
| `brevo-api-key`                 | Brevo API key (not the one `infra/brevo` uses)                                                                                              |
| `turnstile-secret-key`          | Cloudflare Turnstile secret key (the widget's server half; `terraform output -raw turnstile_secret_key` in `infra/cloudflare`)              |
| `polar-access-token`            | Polar organization access token for the environment `POLAR_SERVER` names. Added by hand, not by `load-secrets.sh` (`infra/polar/README.md`) |
| `polar-webhook-secret`          | the `whsec_…` secret of that environment's Polar webhook endpoint. Added by hand, not by `load-secrets.sh` (`infra/polar/README.md`)        |
| `platform-cloudflare-api-token` | hosted AI only (`hosted_ai = true`): the Cloudflare API token with AI Gateway Run and Workers AI (`infra/cloudflare/README.md`). By hand    |
| `tavily-api-key`                | web search only (`web_search = true`): the Tavily API key (`tvly-…`). By hand                                                               |
| `cron-secret`                   | a new random value (`openssl rand -hex 32`); only for triggering the admin routes by hand                                                   |
| `digest-admin-secret`           | a new random value                                                                                                                          |
| `google-oauth-client-secret`    | Google OAuth client secret                                                                                                                  |
| `github-oauth-client-secret`    | GitHub OAuth app secret                                                                                                                     |
| `vapid-private-key`             | copy from the current production config, or push subscriptions break                                                                        |
| `axiom-token`                   | Axiom ingest token                                                                                                                          |

To set one by hand instead:

```bash
printf '%s' "<value>" | gcloud secrets versions add jwt-secret --data-file=-
```

`printf '%s'` rather than `echo`, so no trailing newline becomes part of the secret. To leave a feature unconfigured instead (GitHub sign-in, say), remove its name from `secret_env_vars` in `terraform.tfvars`: Cloud Run refuses to start a revision that references a secret with no version.

**`database-url` is not in the Vercel file.** It is the Neon connection string, which embeds the database password — the reason it is a secret rather than a `terraform.tfvars` value (JEF-342). Use the _pooled_ URL here: every Cloud Run instance keeps its own small `pg` pool, and Neon's pooler multiplexes them all onto the compute. Migrations use the _direct_ URL instead, from CI's `PRODUCTION_DATABASE_URL` secret, because the pooler runs in transaction mode. `infra/neon` manages the branch and compute behind both and outputs the two hosts (`host_pooling`, `host`), but it never reads the password, so both URLs are still set by hand (JEF-379).

```bash
printf '%s' "$NEON_POOLED_URL" | gcloud secrets versions add database-url --data-file=-
```

The one-off move of existing data from Turso is `apps/api/scripts/migrate-turso-to-postgres.ts`; its header lists the order to run it in.

### 4. The first image

Cloud Run runs `linux/amd64`, so build for it explicitly on Apple Silicon. Run this from the repository root:

```bash
gcloud auth configure-docker "$REGION-docker.pkg.dev"
docker build --platform linux/amd64 -f apps/api/Dockerfile \
  -t "$REGION-docker.pkg.dev/$PROJECT_ID/trakwyn/api:bootstrap" .
docker push "$REGION-docker.pkg.dev/$PROJECT_ID/trakwyn/api:bootstrap"
```

Set `initial_image` in `terraform.tfvars` to that tag.

### 5. Everything else

```bash
terraform apply
terraform output
```

### 6. Connect CI

In GitHub → Settings → Secrets and variables → Actions → **Variables** (not secrets; none of these is sensitive). Where each lives matters (JEF-479):

| Variable           | Value                                              | Where                                                                                    |
| ------------------ | -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `GCP_PROJECT_ID`   | `$PROJECT_ID`                                      | repository (the pull-request jobs `api-image` and `e2e` read it too)                     |
| `GCP_WIF_PROVIDER` | `terraform output -raw workload_identity_provider` | repository (same)                                                                        |
| `GCP_CI_READER_SA` | `terraform output -raw ci_reader_service_account`  | repository (same)                                                                        |
| `GCP_DEPLOYER_SA`  | `terraform output -raw deployer_service_account`   | the `production` environment (Settings → Environments), which only the deploy jobs reach |

`migrate-db`, `deploy-api` and `deploy-web` run in the `production` environment, so each deploy shows under the repository's Deployments. It also holds `PRODUCTION_DATABASE_URL`, `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_WEB_PROJECT_ID`; `NTFY_TOPIC` and `WEB_URL` stay repository-wide. Adding the environment does not change GCP authentication: `wif.tf` trusts the `ref` claim, not `sub`, and `ref` stays `refs/heads/main`. To gate deploys on a person, add a required reviewer to the environment.

The Vercel API project's secrets (`VERCEL_API_PROJECT_ID`) can be deleted.

### 7. Smoke-test on the run.app URL

```bash
URL=$(terraform output -raw service_uri)
curl -fsS "$URL/health"
curl -fsS -X POST "$URL/graphql" -H 'content-type: application/json' -d '{"query":"{ __typename }"}'
```

Also check `/mcp` with an API token. Cookie login and chat can't be checked here, because the cookies are scoped to `.trakwyn.com`; those checks come at cutover.

### 8. Cut over

1. `terraform apply -refresh-only && terraform output domain_dns_records`, then check them against the `api` entry in `infra/cloudflare/dns.tf` and apply that root if they differ. Don't edit the record in the Cloudflare dashboard; Terraform owns it (JEF-371). The managed certificate takes 15 minutes to 24 hours to issue.
2. Once `https://api.trakwyn.com/health` answers from Cloud Run, check that the OAuth callback URLs registered with Google and GitHub are still `https://api.trakwyn.com/auth/oauth/<provider>/callback`. The host hasn't changed, so they should be.
3. Run each scheduled job once and check the responses in Cloud Logging:
   ```bash
   for job in digest-send reminders-send trash-purge account-purge; do
     gcloud scheduler jobs run "trakwyn-api-$job" --location="$REGION"
   done
   ```
   This sends the day's digest and reminder emails early. Do it after 09:10 UTC, when they have already gone out for the day, or skip the first two.
4. From `https://www.trakwyn.com`, check password login, TOTP, Google and GitHub sign-in, that a chat reply streams in, and a document upload.
5. Check that traces, logs and metrics arrive in Axiom.
6. Remove the Vercel API project.

### Base images (JEF-406)

CI builds and tests on `node` and `postgres`, and `infra/base-images.txt` also pins `buildkit` (JEF-409), the image `docker/setup-buildx-action` would otherwise pull anonymously from Docker Hub. The mirror workflow itself starts no BuildKit container: `docker buildx imagetools` runs on the runner's default builder. Pulling them anonymously from a public registry fails with `429` when other runners on the same IP have used up its limit, so they are copied once into this project's own `base-images` repository and pulled from there. `terraform apply` creates the repository and grants the deployer service account write access to it; nothing else is needed on the GitHub side, because the `GCP_*` variables above are the ones the mirror uses.

`infra/base-images.txt` pins each image by tag and digest. The `Mirror base images` workflow copies exactly those digests into the repository and fails if a copy does not keep its digest. It runs when the file changes on `main`, on demand (Actions → Mirror base images → Run workflow) and weekly. It runs on `main` only, because it writes with the deployer account and Workload Identity Federation only lets `main` act as that.

**Who may pull (JEF-407):** CI pulls the mirrored `node` and `postgres` through the `./.github/actions/base-images` action, which logs in to Artifact Registry and exports `NODE_IMAGE` and `POSTGRES_IMAGE` from the pin file. Pull-request jobs (`api-image`, `e2e`) act as `github-ci-reader`, which holds `artifactregistry.reader` on `base-images` and no other role. The provider admits pull-request tokens (`refs/pull/*`) for this repository, but only `main` may impersonate `github-deployer`, so a pull request cannot push images or deploy. `deploy-api` builds on the same mirrored `node` image with its own deployer login. Fork pull requests get no OIDC token from GitHub and cannot log in; that is accepted for a single-contributor repo.

**Egress (JEF-474):** every pull from the registry to a GitHub runner is billed as internet egress, and the repository's only Artifact Registry charge was that. The action keeps what a job needs in the Actions cache, keyed on `infra/base-images.txt` (and the lists below), so a run with an unchanged pin neither logs in nor pulls, and a changed digest misses the cache and pulls once.

- `preload: postgres` (the `e2e` job) stores a `docker save` tarball and runs the image from the local copy.
- `oci: node` (`api-image` and `deploy-api`) stores an OCI layout made with `skopeo copy` from the pinned digest. buildx cannot see the runner's Docker images, so the action exports `NODE_IMAGE=node-base` and `NODE_BUILD_CONTEXT=node-base=oci-layout://…`, and the job passes the latter as `build-contexts`; the Dockerfile's `FROM ${NODE_IMAGE}` then reads the layout. `deploy-api` logs in itself to push, so it passes `login: 'false'`. If the context name stopped matching, buildx would try to pull `node-base` from Docker Hub and fail, not fall back silently.

Check it after a merge: run CI twice on an unchanged pin and look for `Cache hit` on the `Base images` step with no `skopeo copy` or `docker pull` after it. The billing check is next month's Artifact Registry SKU, which should be near zero.

**Rolling out a change to these bindings:** a pull request's CI uses the workflow from the pull request, so apply Terraform and set `GCP_CI_READER_SA` before merging JEF-407, or its own `api-image` and `e2e` jobs cannot log in.

**First fill:** after the first `terraform apply`, run the workflow once and check that both images are there:

```bash
gcloud artifacts docker images list "$REGION-docker.pkg.dev/$PROJECT_ID/base-images" --include-tags
```

**Bump an image:** Renovate opens a PR that changes a digest in `infra/base-images.txt` (it needs the Renovate GitHub app on the repository; `renovate.json` tells it how to read the file). Merge it first: the mirror runs on `main`, and the next CI run uses the new digest. A bump PR's own CI would pull a digest that is not mirrored yet, so expect it to fail until the mirror has run. To bump by hand, change the line and merge; to get a digest, `docker buildx imagetools inspect <source>:<tag>`. Keep the `node` tag in step with `NODE_VERSION` in `apps/api/Dockerfile`; `baseImages.test.ts` fails when they differ.

**If the mirror is unavailable:** there is no fallback to a public registry, so CI results stay reproducible. Re-run **Mirror base images**; copies are idempotent and keep their progress between attempts.

### Hosted AI vendor settings (JEF-452)

The privacy policy (`PrivacyPage.tsx`, all five locale files) names Cloudflare (Workers AI and AI Gateway) as the only sub-processor of Trakwyn AI content, since hosted AI runs Gemma and gpt-oss on Cloudflare Workers AI (JEF-453). Nothing is sent to Google or OpenAI on that path; a user's own key is described separately. The statements in it are only true once every box below is ticked, so finish this **before rollout stage 2 (Hosted AI 10)**. Record the date and who did it next to each item; the console steps cannot be done from Terraform.

- [x] **Privacy policy and sub-processor list updated** to name Cloudflare Workers AI as the only processor of hosted AI content (JEF-453). The "last updated" date is in `PrivacyPage.tsx`. Counsel has not reviewed the wording.
- [x] **Cloudflare's Workers AI data terms read and the policy checked against them (JEF-501, 4 November 2026).** Each claim in the policy's hosted AI section comes from one of these pages:
  - Training: "Cloudflare does not use Customer Content processed by Workers AI to train AI models" ([Workers AI data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/), last updated 16 October 2026).
  - Retention: Workers AI "does not retain inputs or outputs after they are no longer needed to process the request", except where a Cloudflare storage service is used or logging or caching is enabled in AI Gateway (same page). Cloudflare may keep operational metadata that "does not include Customer Content" (account and model identifiers, timestamps, sizes, token or neuron counts, latency, status codes).
  - Sub-processors: Workers AI lists CoreWeave (United States) and Nebius (England) ([Cloudflare sub-processors](https://www.cloudflare.com/gdpr/subprocessors/cloudflare-services/), page dated 1 October 2025).
  - Transfers: the [Cloudflare DPA](https://www.cloudflare.com/cloudflare-customer-dpa/) (version 6.4, April 2026) uses the EU standard contractual clauses, the UK Addendum and the Data Privacy Framework.
  - The "Terms" link is the [Self-Serve Subscription Agreement](https://www.cloudflare.com/terms/), which governs a paid self-serve account. If the Cloudflare account is on an Enterprise agreement, link that instead.
- [ ] **Cloudflare AI Gateway logging and caching are off in the dashboard** (Dashboard, AI, AI Gateway, the gateway, Settings, Logs). Cloudflare's docs say logs are on by default and do not say how Terraform's `collect_logs = false` maps to that setting, so check it after the apply, and check that caching is off (`cache_ttl = 0`). The policy says both are off. Cloudflare's DPA is accepted for the account. Date:
- [ ] **Gaps the policy deliberately does not fill**, because Cloudflare's pages do not say: a numeric retention period; whether prompt content is reviewed for abuse; where inference runs or whether a region can be chosen; whether the prompt cache behind `x-session-affinity` is isolated per account; and Cloudflare's own training position for AI Gateway (its data-collection page returned a 404). Add a statement to all five locale files only after Cloudflare documents it or confirms it in writing. Date:
- [ ] **For counsel (JEF-132):** the Self-Serve agreement lets Cloudflare use Customer Content "to the extent necessary to provide the Services" (section 2.5.1) and use "Network Data" to improve its services (section 2.5.5), and it does not say whether prompts count as Network Data. The DPA covers personal data only. Cloudflare's sub-processor page is dated 1 October 2025, so re-check that CoreWeave and Nebius are still listed before launch. Also cross-check the policy's "Last updated" date. Date:

If a vendor is added or swapped, change `AI_SUBPROCESSORS` in `PrivacyPage.tsx` and its locale strings in the same PR, and bump `LAST_UPDATED`.

## Day two

**Rotate the Web Store key (JEF-419):** the Clipper release job authenticates to the Chrome Web Store as `chrome-web-store-publisher`, the one account here with a JSON key, because that API cannot use Workload Identity Federation. The key is not in Terraform, so it is not in state. After the first apply, add `terraform output -raw chrome_web_store_service_account` as a user in the Web Store dashboard (Account) and set the secrets of the `chrome` environment as `apps/extension/docs/releasing.md` describes. To rotate:

```bash
SA=$(terraform output -raw chrome_web_store_service_account)
gcloud iam service-accounts keys create /dev/stdout --iam-account="$SA" \
  | jq -r .private_key | gh secret set CHROME_SERVICE_ACCOUNT_PRIVATE_KEY --env chrome
gcloud iam service-accounts keys list --iam-account="$SA"   # then delete the old one:
gcloud iam service-accounts keys delete <old-key-id> --iam-account="$SA"
```

**Hosted AI (JEF-446, JEF-453):** Trakwyn AI answers for a Pro user with no key of their own (or who picked it), on Cloudflare Workers AI models called through the Cloudflare AI Gateway. It uses no Google or OpenAI key; users' own keys are a separate path and unaffected. The models are Gemma 4 26B (lite tier) and gpt-oss-120b (mid tier), each the other's failover (`PLATFORM_LLM` in `apps/api/src/infrastructure/config/constants.ts`). Off by default; with `hosted_ai` false nothing about the API changes and `AI_NOT_CONFIGURED` is still returned. To switch it on:

1. **Cloudflare:** apply `infra/cloudflare` (creates the gateway) and create the runtime token with AI Gateway Run and Workers AI (`infra/cloudflare/README.md`, "Hosted AI gateway").
2. **Secret:** create the container on its own first, because Cloud Run refuses to start a revision that references a secret with no version: set `hosted_ai = true`, then `terraform apply -target='google_secret_manager_secret.api'` (add `-target='google_secret_manager_secret_iam_member.api_runtime'` to grant access in the same run). Then add a version by hand, so it never enters Terraform state or a CI log:

   ```bash
   printf '%s' "<token>" | gcloud secrets versions add platform-cloudflare-api-token --data-file=-
   ```

3. **Apply** (in full) with `hosted_ai = true` and, in `plain_env`, `PLATFORM_CLOUDFLARE_ACCOUNT_ID` (the account id) and `PLATFORM_CLOUDFLARE_GATEWAY_ID` (`terraform -chdir=../cloudflare output -raw ai_gateway_id`; it defaults to `trakwyn`).
4. **Verify:** a Pro user with no key and `aiSource` `auto` gets an AI reply, and `LlmUsageEvent.source` is `platform` with `provider` `workersai` for it. A missing token or account id does not stop the API starting: it fails the first Trakwyn AI call with `AI_NOT_CONFIGURED`. If every call fails with an authentication error on a gateway that Terraform created, check the gateway's authentication setting in the dashboard.

### Web search (JEF-538)

A company briefing can add what others say about the company (news, funding, reviews) from a web search that Trakwyn pays for, through [Tavily](https://tavily.com). It runs for Pro users only (or everyone on an instance that does not enforce plans), at most `RATE_LIMIT.COMPANY_WEB_SEARCH` (30) times a day per user, and results are cached per company for three days, so a popular company costs one search (two Tavily credits) every three days. Off by default; with `web_search` false nothing about the API changes and briefings use the company's own site alone. To switch it on:

1. **Tavily:** create an API key at tavily.com and set the plan's usage cap to what you are willing to spend: it is the hard ceiling, and the API treats its refusal (HTTP 432 or 433) as "no search this time". `basic` depth costs 1 credit a call, a briefing's search costs 2.
2. **Secret:** as for hosted AI, create the container on its own first: set `web_search = true`, then `terraform apply -target='google_secret_manager_secret.api' -target='google_secret_manager_secret_iam_member.api_runtime'`, then add a version by hand:

   ```bash
   printf '%s' "<key>" | gcloud secrets versions add tavily-api-key --data-file=-
   ```

3. **Apply** (in full) with `web_search = true`. It sets `SEARCH_PROVIDER=tavily` and serves the key as `TAVILY_API_KEY`.
4. **Privacy policy:** it names Tavily as a sub-processor of the company name and site host sent in a query (`PrivacyPage.tsx`, all five locale files). Nothing else about the user or the application is sent. Ship that text before this step.
5. **Verify:** as a Pro user, generate a briefing for an application whose posting link is a company site: the sources list shows dated results below the company's pages. The API logs `Company briefing research` with `searchOutcome` (`hit`, `miss`, `failed`, `skipped-plan`, `skipped-limit` or `skipped-unconfigured`) and no company name.

**Kill switch:** `web_search = false` and apply (a new revision, allow a minute); briefings go back to the company's own site alone. Lowering Tavily's usage cap works at once.

### Hosted AI spend budgets (JEF-449)

The API stops hosted calls itself at `HOSTED_AI.DAILY_BUDGET_MICROS` ($10 a day, across all users; override with `HOSTED_AI_DAILY_BUDGET_USD` in `plain_env`). That counter is an estimate from list prices, and it only sees calls the API made, so Cloudflare gets its own ceiling as the second layer (JEF-453). It is not in Terraform. Record the date and who did it.

- [ ] **Cloudflare gateway spend limit: $20 a month.** Workers AI is billed by Cloudflare, so the gateway is the provider-side ceiling. In the dashboard: the gateway, Settings, Spend limits, add a rule of $20 over a monthly window, with no model or metadata scope so all hosted calls share one budget. When it is reached the gateway answers 429 until the window resets, so hosted AI stops for everyone that month. It is a dashboard step because the Terraform provider's `spend_limits` block does not document its `window` unit or a monthly value. **Verify it counts:** Cloudflare's docs do not say whether Workers AI (`@cf/`) models count towards a spend limit, or whether it works with logging off. After the first staff calls, check in the gateway analytics that the rule's spend moves; if it does not, rely on the notification below and the API's own breaker. Date:
- [ ] **Cloudflare billing or usage notification** on the account (dashboard, Notifications), at about $20 a month, and a weekly look at Workers AI usage during the rollout. The dashboard's notification names change, so confirm them against Cloudflare's current docs. Date:
- [ ] **Gateway rate limit: 600 a minute** (`ai_gateway_rate_limit`, `ai_gateway_rate_limit_interval_s`), which is Workers AI's 300 a minute per model across the two models hosted AI uses. The gateway counts all models together. Whether Workers AI's 300 is per model or per account is not stated in its docs, so watch for 429s from Workers AI during stage 1. Date:
- [ ] **Match the API's daily breaker to the monthly ceiling.** `HOSTED_AI.DAILY_BUDGET_MICROS` is $10 a day, so one busy day would use half of a $20 month and two would end it. Pick a daily figure that fits (about $1 a day for $20 a month), set it with `HOSTED_AI_DAILY_BUDGET_USD` in `plain_env`, and record it. Date:
- [ ] **Axiom monitors applied** (`infra/axiom`): hourly platform cost, breaker open, failover, `AI_CREDITS_EXHAUSTED`. `terraform plan` shows four new monitors and `apply` leaves no diff. Trigger the breaker once on a staging revision with `HOSTED_AI_DAILY_BUDGET_USD=0` and confirm the "Hosted AI breaker open" email. Date:

Raise the daily budget as Pro grows. The breaker **fails closed**: if Redis cannot be read, hosted calls are refused (`AI_TEMPORARILY_UNAVAILABLE`, 503) until it can, and the "breaker open" monitor reports `reason = store_error`. Own-key calls are never affected.

### Hosted AI rollout (JEF-453)

`hosted_ai = true` only makes hosted AI possible. Who gets it is `hosted_ai_rollout_percent` (0-100, default **0**) and `hosted_ai_allowlist` (user ids), which set `HOSTED_AI_ROLLOUT_PERCENT` and `HOSTED_AI_ALLOWLIST`. A user is in when they are on the allowlist or `sha256(userId)` mod 100 is below the percent, so a user's bucket never changes and raising the percent only adds users. Users outside it behave exactly as before hosted AI (`AI_NOT_CONFIGURED` without a key, and `setAiSource(trakwyn)` refused). Unset in the API itself means 100, so a self-hosted instance with `HOSTED_AI_ENABLED=true` is unaffected. Each step is a Terraform apply (new revision, allow a minute).

Record the date and the numbers next to each gate before moving on. Hosted AI 9 (the vendor settings above) must be done before stage 2. Free users only reach hosted AI once Free credits are enabled (JEF-495); until then "Free" in stage 2 means nobody.

1. **Stage 1, staff:** `hosted_ai_rollout_percent = 0`, `hosted_ai_allowlist = ["<id>", …]`. Gates: cost per feature within 2× of the Hosted AI 1 estimates; `reasoningTokens` = 0 on every platform `LlmUsageEvent`; failover works (force a primary error once, e.g. an invalid primary key on a staging revision). Date:
2. **Stage 2, 10% for a week:** `hosted_ai_rollout_percent = 10`. Gates: projected cost per active Free user under $0.03 a month; the breaker never opens; hosted error rate under 1%; no farming signal (sign-ups per IP, unverified share). Date:
3. **Stage 3, 100% for two weeks:** `hosted_ai_rollout_percent = 100`. Watch daily cost, the `AI_CREDITS_EXHAUSTED` rate, Free to Pro conversion and the share of Pro users at 300 credits. Then tune `PLAN_LIMITS.*.aiCreditsPerMonth`, the weights, the daily budget and the Pro ceiling in code, decide on a credit pack if over 10% of Pro hit 300, and write the findings into JEF-443. Date:

**Roll back a stage:** lower the percent (0 stops everyone but the allowlist; own-key users are never affected).

**Kill switch:** `hosted_ai = false` and apply. It is a new revision, so allow a minute. Users on Trakwyn AI get `AI_NOT_CONFIGURED`; own-key users are untouched. The gateway's rate limit and token (`infra/cloudflare/README.md`) cut the spend faster than a deploy if you need it at once. A provider outage needs neither: the API retries once on the second provider before any output.

**Roll back:** send traffic to the previous revision. The next deploy moves traffic back to the newest revision.

```bash
gcloud run revisions list --service=trakwyn-api --region="$REGION"
gcloud run services update-traffic trakwyn-api --region="$REGION" --to-revisions=<revision>=100
```

**Switch the email-verification wall off (JEF-438):** if the wall is locking people out (the verification email is not arriving, or a launch left too many accounts behind it), set `EMAIL_VERIFICATION_REQUIRED = "false"` in `plain_env` in `terraform.tfvars` and apply. The API then stops refusing unverified accounts and reports every user as verified, so web and mobile show no reminder; nothing is deleted or changed in the database. Remove the line and apply to switch it back on. This is a new revision, so allow a minute. Use this, not `gcloud run services update --update-env-vars`, which Terraform would report as drift. To release the accounts that are stuck for good, run `pnpm --filter @trakwyn/api email-verification backfill --before <date> --dry-run` first (it writes the database directly, as `plan` does; see `apps/api/src/use-cases/auth/CLAUDE.md`). `AUTO_VERIFY_EMAIL = "true"` is the narrower lever: it only stops new sign-ups from needing a link.

**Rotate a secret:** add a new version. Running instances keep the value they started with, so roll out a new revision by re-running the latest `deploy-api` job in GitHub Actions. Don't do it with an ad-hoc `gcloud run services update --update-env-vars`, which Terraform would report as drift. The scheduler jobs don't use `cron-secret` — Google mints them a fresh ID token on every run — so rotating it touches nothing else, and there is nothing of theirs to rotate.

**Trigger an admin route by hand:** either run the scheduler job (`gcloud scheduler jobs run trakwyn-api-digest-send --location="$REGION"`), which authenticates exactly as the schedule does, or call the route with `Authorization: Bearer <cron-secret>`. To remove the secret path entirely, drop `CRON_SECRET` and `DIGEST_ADMIN_SECRET` from `secret_env_vars` and apply; the scheduled jobs are unaffected.

**Keep an instance warm:** set `min_instances = 1` in `terraform.tfvars` and apply. This costs about $10 a month more and removes cold starts.

Production stays at `min_instances = 0` (JEF-457, decided 2026-10-27). The Clipper popup was the most visible cost of a cold start, because it held a spinner until the API answered. Since JEF-457 the popup shows the parsed clip before any request, so a cold start now delays only the header and the Save button. A warm request takes about 80 ms from the client. Revisit this if the popup's `popup:account-confirmed` timing (`apps/extension/src/entrypoints/popup/CLAUDE.md`) or web's first load after an idle spell is still slow enough to complain about.

**Cost:** about $1–2 a month at 100 daily users with scale-to-zero. The breakdown is on JEF-335.

### Billing kill switch & spend guardrails (JEF-758)

`billing_kill_switch.tf` wires a Terraform-managed monthly Cloud Billing budget to a Cloud Run function (Gen 2) that detaches the billing account from the target project(s) if monthly spend passes the kill threshold. Google Cloud has no single account-wide hard spend cap; because billing data lags real-time usage, this setup reduces overrun exposure rather than guaranteeing a strict ceiling.

**Thresholds and notification routing:**

- **Budget:** `billing_budget_amount` (default `20`) in `billing_budget_currency` (default `GBP`, must match the billing account's own currency), calendar month, scoped to `billing_kill_switch_project_ids` (defaults to `[var.project_id]`).
- **Threshold rules (`CURRENT_SPEND`):**
  - `0.8` (`billing_budget_warning_threshold`, 80%) — logs a `WARNING` entry (`billing_budget_warning_threshold`) and sends email notifications to Billing Account Administrators and Billing Account Users (unless `billing_budget_disable_default_iam_recipients = true`). Keeps 20% headroom for billing reporting lag.
  - `1.0` (`billing_budget_kill_threshold`, 100%) — triggers the kill-switch path when `costAmount / budgetAmount >= KILL_THRESHOLD_RATIO`.
- **Routing:** `google_billing_budget.monthly_guardrail` → Pub/Sub topic `trakwyn-billing-budget-alerts` (published by `billing-budget-alert@system.gserviceaccount.com`) → Eventarc trigger (`billing-kill-switch-trigger` SA) → internal-only Cloud Run function `trakwyn-billing-kill-switch` (`billing-kill-switch` SA, `max_instance_count = 1`, `ALLOW_INTERNAL_ONLY`).
- **Least-privilege IAM:** the runtime account `billing-kill-switch` holds only `roles/billing.projectManager` on the target project(s) — enough for `projects.getBillingInfo` and `projects.updateBillingInfo` (`billingAccountName = ""`), with no billing-account-level role and no access to secrets, images, or other projects. The separate trigger account `billing-kill-switch-trigger` holds only `roles/eventarc.eventReceiver` and `roles/run.invoker` on the single kill-switch service, and the dedicated build account `billing-kill-switch-builder` holds only `roles/logging.logWriter`, `roles/storage.objectViewer` on the function source bucket, and `roles/artifactregistry.writer` on the dedicated `billing-kill-switch` repository.
- **Provider auth:** `versions.tf` defines an aliased `google.billing` provider with `billing_project = var.project_id` and `user_project_override = true` for `google_billing_budget`. The human/identity running `terraform apply` needs Billing Account Admin/User permissions on `billing_account_id` plus project IAM/Pub/Sub/Cloud Functions admin rights.
- **State drift:** neither `google_project` nor `google_billing_project_info` is managed anywhere in `infra/gcp/` (enforced by `billingKillSwitch.test.ts`). After the kill switch detaches billing, a later `terraform apply` will not re-attach it.

**Shared-project blast radius:** detaching billing immediately stops all billable services in the target project (Cloud Run, Artifact Registry pulls, Cloud Scheduler, GCS operations, Vertex/Gemini APIs) with no grace period. `job-finder-503217` hosts `trakwyn-api`, the CI base-image mirror, and the `job-finder-503217-tfstate` bucket. Confirm every workload in the target project before enabling live deactivation, or isolate high-variance APIs in a separate project and point `billing_kill_switch_project_ids` at it.

**1. Dry-run verification (required before enabling live deactivation):**

`billing_kill_switch_dry_run` defaults to `true`, so `DRY_RUN=true` on initial apply. Even in dry-run mode, the handler calls `projects.getBillingInfo` so the test proves both payload parsing and Cloud Billing IAM without `PERMISSION_DENIED`:

```bash
export PROJECT_ID=job-finder-503217
export REGION=europe-west1
export BILLING_ACCOUNT_ID="<XXXXXX-XXXXXX-XXXXXX>"
TOPIC=$(terraform output -raw billing_budget_alerts_topic)
FN=$(terraform output -raw billing_kill_switch_function_name)
BUDGET_ID=$(basename "$(terraform output -raw billing_budget_name)")

# Publish a synthetic 100% spend notification matching schemaVersion 1.0
# (attributes are required because the handler fails closed on billingAccountId and budgetId)
gcloud pubsub topics publish "$TOPIC" \
  --project="$PROJECT_ID" \
  --attribute="billingAccountId=$BILLING_ACCOUNT_ID,budgetId=$BUDGET_ID" \
  --message='{"budgetDisplayName":"trakwyn monthly guardrail","alertThresholdExceeded":1.0,"costAmount":20.0,"budgetAmount":20.0,"currencyCode":"GBP","costIntervalStart":"2026-12-01T08:00:00Z"}'

# Confirm billing_kill_switch_dry_run appears with billingEnabled: true and no PERMISSION_DENIED
gcloud functions logs read "$FN" --gen2 --region="$REGION" --project="$PROJECT_ID" --limit=20
```

**2. Enable live deactivation (only after dry-run passes and blast radius is signed off):**

Set `billing_kill_switch_dry_run = false` in `terraform.tfvars` and run `terraform apply`.

**3. Manual recovery after a kill-switch trigger:**

Recovery is deliberately manual so a runaway loop cannot immediately resume spending:

1. Identify and stop the cause of the spend spike (check Cloud Billing reports, Cloud Logging, Axiom, or disable the offending feature flag/service before re-linking).
2. Re-attach the billing account to the detached project:

   ```bash
   gcloud billing projects link "$PROJECT_ID" --billing-account="<BILLING_ACCOUNT_ID>"
   gcloud billing projects describe "$PROJECT_ID" --format="value(billingEnabled)"   # must print True
   ```

3. Verify services came back cleanly:
   - `curl -fsS https://api.trakwyn.com/health`
   - Check Cloud Run revisions (`gcloud run services describe trakwyn-api --region="$REGION"`) and Cloud Scheduler jobs (`gcloud scheduler jobs list --location="$REGION"`).
   - If the monthly spend is still above `billing_budget_kill_threshold`, raise `billing_budget_amount` or temporarily set `billing_kill_switch_dry_run = true` and apply before the next periodic budget notification (~20–30 minutes), or the handler will detach billing again.

**Native per-service monthly spend caps (provider check):**

Verified against the pinned `hashicorp/google` `8.3.0` provider schema: there is **no** Terraform resource for per-service monthly currency spend caps on Gemini, Vertex AI, or Cloud Run. Available complementary guardrails:

- **Terraform-manageable rate/capacity caps:** `max_instances` on `google_cloud_run_v2_service.api` (already `3` in `variables.tf`) and `google_cloud_quotas_quota_preference` for API request/token rate quotas.
- **Console / CLI follow-up:** configure per-API daily/per-minute quotas in GCP Console → **IAM & Admin → Quotas & System Limits** (for example, Vertex AI / Generative Language RPM/TPM limits) alongside this monthly billing guardrail.
