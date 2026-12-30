# The identity the API runs as. It can read its own secrets and call Vertex AI
# MaaS for Hosted AI (JEF-757), and nothing else.
resource "google_service_account" "api_runtime" {
  account_id   = "trakwyn-api"
  display_name = "trakwyn-api runtime"
}

# Minimal custom role for calling Vertex AI MaaS endpoints
# (`/endpoints/openapi/chat/completions`, including streaming) without granting
# broad project-wide Vertex AI resource management on a shared GCP project
# (JEF-757). Gated on `var.hosted_ai` so disabling hosted AI revokes access.
resource "google_project_iam_custom_role" "vertex_ai_predictor" {
  count = var.hosted_ai ? 1 : 0

  project     = var.project_id
  role_id     = "trakwynVertexAiPredictor"
  title       = "Trakwyn Vertex AI Predictor"
  description = "Least-privilege role allowing trakwyn-api to invoke Vertex AI MaaS prediction endpoints."
  permissions = ["aiplatform.endpoints.predict"]
}

resource "google_project_iam_member" "api_runtime_vertex_ai_predictor" {
  count = var.hosted_ai ? 1 : 0

  project = var.project_id
  role    = google_project_iam_custom_role.vertex_ai_predictor[0].id
  member  = google_service_account.api_runtime.member
}

# The identity the Cloud Scheduler jobs call the admin routes as (JEF-336).
# It holds no roles: the service is public, so nothing needs granting for the
# request to arrive. The jobs attach a Google-signed ID token for this
# account, and cronAuth.ts accepts it only when its email matches
# CRON_INVOKER_SA — a shared secret no longer has to pass through Terraform.
resource "google_service_account" "cron_invoker" {
  account_id   = "cron-invoker"
  display_name = "Cloud Scheduler caller of the trakwyn-api admin routes"
}

# The identity CI deploys as: push images, roll out revisions of this one
# service, and run them as the runtime account.
resource "google_service_account" "github_deployer" {
  account_id   = "github-deployer"
  display_name = "GitHub Actions deployer"
}

# The identity pull-request CI runs as (JEF-407): it pulls the mirrored base
# images and can do nothing else. It holds no role on the api repository, Cloud
# Run, the secrets or the runtime account, so code in a pull request that
# borrows it can read two public images and no more.
resource "google_service_account" "github_ci_reader" {
  account_id   = "github-ci-reader"
  display_name = "GitHub Actions read-only CI"
}

resource "google_artifact_registry_repository_iam_member" "ci_reader_base_images" {
  location   = google_artifact_registry_repository.base.location
  repository = google_artifact_registry_repository.base.name
  role       = "roles/artifactregistry.reader"
  member     = google_service_account.github_ci_reader.member
}

resource "google_artifact_registry_repository_iam_member" "deployer_push" {
  location   = google_artifact_registry_repository.api.location
  repository = google_artifact_registry_repository.api.name
  role       = "roles/artifactregistry.writer"
  member     = google_service_account.github_deployer.member
}

# Writer on the base-image repo is for the mirror workflow, which pushes to it;
# deploy-api's build also reads it with this account. Pull-request CI uses the
# read-only account above instead. It is a separate repository so this grant
# cannot reach the api images, and the other way round.
resource "google_artifact_registry_repository_iam_member" "deployer_base_images" {
  location   = google_artifact_registry_repository.base.location
  repository = google_artifact_registry_repository.base.name
  role       = "roles/artifactregistry.writer"
  member     = google_service_account.github_deployer.member
}

# On the one service rather than the project: the project (job-finder-503217)
# is not dedicated to this API, and a deploy only needs to update this
# service.
resource "google_cloud_run_v2_service_iam_member" "deployer_deploy" {
  location = google_cloud_run_v2_service.api.location
  name     = google_cloud_run_v2_service.api.name
  role     = "roles/run.developer"
  member   = google_service_account.github_deployer.member
}

resource "google_service_account_iam_member" "deployer_acts_as_runtime" {
  service_account_id = google_service_account.api_runtime.name
  role               = "roles/iam.serviceAccountUser"
  member             = google_service_account.github_deployer.member
}
