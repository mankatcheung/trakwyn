# GCP billing kill switch & spend guardrails (JEF-758).
#
# Architecture:
#   google_billing_budget (CURRENT_SPEND thresholds)
#     -> google_pubsub_topic (billing_budget_alerts)
#     -> Eventarc trigger (billing_kill_switch_trigger SA)
#     -> google_cloudfunctions2_function (billing_kill_switch SA)
#     -> Cloud Billing API v1 projects.updateBillingInfo (billingAccountName = "")
#
# State-drift guarantee: neither `google_project` nor `google_billing_project_info`
# is managed anywhere in infra/gcp/. If the kill switch detaches billing from a
# target project, a later `terraform apply` will NOT re-attach it.

locals {
  billing_target_project_ids = (
    length(var.billing_kill_switch_project_ids) > 0
    ? var.billing_kill_switch_project_ids
    : toset([var.project_id])
  )
  billing_target_projects_csv = join(",", sort(tolist(local.billing_target_project_ids)))
}

# Read-only lookup to resolve each target project's numeric ID, which
# google_billing_budget.budget_filter.projects requires ("projects/<number>").
# This never manages the project or its billing link.
data "google_project" "billing_target" {
  for_each   = local.billing_target_project_ids
  project_id = each.value
}

# Pub/Sub topic receiving Cloud Billing budget notification payloads (schema 1.0).
resource "google_pubsub_topic" "billing_budget_alerts" {
  name = "trakwyn-billing-budget-alerts"

  depends_on = [google_project_service.enabled]
}

# Explicit publish grant for Google's Cloud Billing Budgets service agent so
# Terraform applies cleanly without relying on implicit console bindings.
resource "google_pubsub_topic_iam_member" "billing_budget_publisher" {
  topic  = google_pubsub_topic.billing_budget_alerts.name
  role   = "roles/pubsub.publisher"
  member = "serviceAccount:billing-budget-alert@system.gserviceaccount.com"
}

# Monthly spend guardrail scoped to the target project(s). Uses the aliased
# google.billing provider (user_project_override + billing_project) required by
# the Cloud Billing Budgets API.
resource "google_billing_budget" "monthly_guardrail" {
  provider = google.billing

  billing_account = var.billing_account_id
  display_name    = var.billing_budget_display_name

  budget_filter {
    projects        = [for p in data.google_project.billing_target : "projects/${p.number}"]
    calendar_period = "MONTH"
  }

  amount {
    specified_amount {
      currency_code = var.billing_budget_currency
      units         = tostring(var.billing_budget_amount)
    }
  }

  threshold_rules {
    threshold_percent = var.billing_budget_warning_threshold
    spend_basis       = "CURRENT_SPEND"
  }

  threshold_rules {
    threshold_percent = var.billing_budget_kill_threshold
    spend_basis       = "CURRENT_SPEND"
  }

  all_updates_rule {
    pubsub_topic                   = google_pubsub_topic.billing_budget_alerts.id
    schema_version                 = "1.0"
    disable_default_iam_recipients = var.billing_budget_disable_default_iam_recipients
  }

  depends_on = [
    google_project_service.enabled,
    google_pubsub_topic_iam_member.billing_budget_publisher,
  ]
}

# Runtime identity for the kill-switch function. Holds ONLY
# roles/billing.projectManager on the target project(s) — enough to read
# billing status (projects.getBillingInfo) and unlink billing
# (projects.updateBillingInfo with billingAccountName = ""), with no
# billing-account-level role and no access to secrets, images, or other projects.
resource "google_service_account" "billing_kill_switch" {
  account_id   = "billing-kill-switch"
  display_name = "GCP billing kill-switch function runtime"

  depends_on = [google_project_service.enabled]
}

resource "google_project_iam_member" "billing_kill_switch_project_manager" {
  for_each = local.billing_target_project_ids

  project = each.value
  role    = "roles/billing.projectManager"
  member  = google_service_account.billing_kill_switch.member
}

# Separate Eventarc trigger identity so the runtime SA cannot invoke arbitrary
# Cloud Run services and the trigger SA cannot touch billing.
resource "google_service_account" "billing_kill_switch_trigger" {
  account_id   = "billing-kill-switch-trigger"
  display_name = "Eventarc invoker for the billing kill-switch function"

  depends_on = [google_project_service.enabled]
}

resource "google_project_iam_member" "billing_kill_switch_event_receiver" {
  project = var.project_id
  role    = "roles/eventarc.eventReceiver"
  member  = google_service_account.billing_kill_switch_trigger.member
}

# Dedicated build identity and Docker repository so Cloud Build does not run
# under the over-privileged default Compute Engine / legacy Cloud Build account
# in this shared project.
resource "google_artifact_registry_repository" "billing_kill_switch" {
  location               = var.region
  repository_id          = "billing-kill-switch"
  format                 = "DOCKER"
  description            = "Container images built by Cloud Build for the billing kill-switch function (JEF-758)."
  cleanup_policy_dry_run = false

  cleanup_policies {
    id     = "keep-recent"
    action = "KEEP"
    most_recent_versions {
      keep_count = 3
    }
  }

  cleanup_policies {
    id     = "delete-old"
    action = "DELETE"
    condition {
      tag_state  = "ANY"
      older_than = "604800s"
    }
  }

  depends_on = [google_project_service.enabled]
}

resource "google_service_account" "billing_kill_switch_builder" {
  account_id   = "billing-kill-switch-builder"
  display_name = "Cloud Build identity for the billing kill-switch function"

  depends_on = [google_project_service.enabled]
}

resource "google_project_iam_member" "billing_kill_switch_builder_logs" {
  project = var.project_id
  role    = "roles/logging.logWriter"
  member  = google_service_account.billing_kill_switch_builder.member
}

resource "google_artifact_registry_repository_iam_member" "billing_kill_switch_builder_ar" {
  location   = google_artifact_registry_repository.billing_kill_switch.location
  repository = google_artifact_registry_repository.billing_kill_switch.name
  role       = "roles/artifactregistry.writer"
  member     = google_service_account.billing_kill_switch_builder.member
}

# Source archive bucket for the Cloud Run function. Objects are content-hashed
# by MD5 and replaced in place by google_storage_bucket_object when the archive
# changes, so no age-based deletion lifecycle rule is set (which would delete
# the currently active archive and cause drift).
resource "google_storage_bucket" "billing_kill_switch_source" {
  name                        = "${var.project_id}-billing-kill-switch-src"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  depends_on = [google_project_service.enabled]
}

resource "google_storage_bucket_iam_member" "billing_kill_switch_builder_source" {
  bucket = google_storage_bucket.billing_kill_switch_source.name
  role   = "roles/storage.objectViewer"
  member = google_service_account.billing_kill_switch_builder.member
}

data "archive_file" "billing_kill_switch" {
  type        = "zip"
  output_path = "${path.module}/.terraform/billing-kill-switch.zip"

  source {
    content  = file("${path.module}/billing-kill-switch/index.mjs")
    filename = "index.mjs"
  }

  source {
    content  = file("${path.module}/billing-kill-switch/handler.mjs")
    filename = "handler.mjs"
  }

  source {
    content  = file("${path.module}/billing-kill-switch/package.json")
    filename = "package.json"
  }

  source {
    content  = file("${path.module}/billing-kill-switch/package-lock.json")
    filename = "package-lock.json"
  }
}

resource "google_storage_bucket_object" "billing_kill_switch_source" {
  name   = "billing-kill-switch-${data.archive_file.billing_kill_switch.output_md5}.zip"
  bucket = google_storage_bucket.billing_kill_switch_source.name
  source = data.archive_file.billing_kill_switch.output_path
}

resource "google_cloudfunctions2_function" "billing_kill_switch" {
  name        = "trakwyn-billing-kill-switch"
  location    = var.region
  description = "Detaches GCP billing from target project(s) when monthly spend reaches the configured threshold (JEF-758)."

  build_config {
    runtime           = "nodejs22"
    entry_point       = "handleBillingBudgetAlert"
    service_account   = google_service_account.billing_kill_switch_builder.id
    docker_repository = google_artifact_registry_repository.billing_kill_switch.id

    source {
      storage_source {
        bucket = google_storage_bucket.billing_kill_switch_source.name
        object = google_storage_bucket_object.billing_kill_switch_source.name
      }
    }
  }

  service_config {
    min_instance_count             = 0
    max_instance_count             = 1
    available_memory               = "256M"
    timeout_seconds                = 60
    ingress_settings               = "ALLOW_INTERNAL_ONLY"
    all_traffic_on_latest_revision = true
    service_account_email          = google_service_account.billing_kill_switch.email

    environment_variables = {
      TARGET_PROJECT_IDS          = local.billing_target_projects_csv
      DRY_RUN                     = var.billing_kill_switch_dry_run ? "true" : "false"
      WARNING_THRESHOLD_RATIO     = tostring(var.billing_budget_warning_threshold)
      KILL_THRESHOLD_RATIO        = tostring(var.billing_budget_kill_threshold)
      EXPECTED_BILLING_ACCOUNT_ID = var.billing_account_id
      EXPECTED_BUDGET_ID          = basename(google_billing_budget.monthly_guardrail.name)
    }
  }

  event_trigger {
    trigger_region        = var.region
    event_type            = "google.cloud.pubsub.topic.v1.messagePublished"
    pubsub_topic          = google_pubsub_topic.billing_budget_alerts.id
    retry_policy          = "RETRY_POLICY_RETRY"
    service_account_email = google_service_account.billing_kill_switch_trigger.email
  }

  depends_on = [
    google_project_service.enabled,
    google_project_iam_member.billing_kill_switch_event_receiver,
    google_project_iam_member.billing_kill_switch_project_manager,
    google_project_iam_member.billing_kill_switch_builder_logs,
    google_storage_bucket_iam_member.billing_kill_switch_builder_source,
    google_artifact_registry_repository_iam_member.billing_kill_switch_builder_ar,
  ]
}

# Scoped invoker binding on the single underlying Cloud Run service (never
# project-wide) so only Eventarc acting as billing_kill_switch_trigger can call
# the kill-switch function.
resource "google_cloud_run_v2_service_iam_member" "billing_kill_switch_invoker" {
  location = google_cloudfunctions2_function.billing_kill_switch.location
  name     = google_cloudfunctions2_function.billing_kill_switch.name
  role     = "roles/run.invoker"
  member   = google_service_account.billing_kill_switch_trigger.member
}
