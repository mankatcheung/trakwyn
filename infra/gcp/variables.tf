variable "project_id" {
  description = "GCP project that hosts the API."
  type        = string
}

variable "region" {
  description = "Tier 1 Cloud Run region that supports domain mappings; europe-west1 is the cheapest close to London (see JEF-335)."
  type        = string
  default     = "europe-west1"
}

variable "github_repository" {
  description = "owner/name of the only GitHub repository allowed to deploy through Workload Identity Federation."
  type        = string
  default     = "mankatcheung/trakwyn"
}

variable "initial_image" {
  description = "Image the service is created with. Only read on the first apply: CI owns the image afterwards, and Terraform ignores changes to it."
  type        = string
}

variable "api_domain" {
  description = "Custom domain mapped to the service. Must be verified for the Terraform caller's account in Google Search Console."
  type        = string
  default     = "api.trakwyn.com"
}

variable "web_app_origin" {
  description = "The web app's exact public origin: CORS_ORIGIN and WEB_APP_ORIGIN."
  type        = string
  default     = "https://www.trakwyn.com"
}

variable "cookie_domain" {
  description = "Shared cookie Domain attribute for www/api: COOKIE_DOMAIN."
  type        = string
  default     = ".trakwyn.com"
}

variable "min_instances" {
  description = "0 scales to zero (cold starts, ~$1-2/month); 1 keeps one instance warm (~$12/month)."
  type        = number
  default     = 0
}

variable "max_instances" {
  description = "Upper bound on instances, a cost cap as much as a capacity limit."
  type        = number
  default     = 3
}

variable "upstash_redis_rest_url" {
  description = "Upstash Redis REST URL, copied from infra/upstash's rest_url output. Its token is a secret."
  type        = string
}

variable "plain_env" {
  description = "Non-secret environment variables that vary by install (OAuth client IDs, extension OAuth IDs, VAPID public key, email sender, Axiom datasets)."
  type        = map(string)
  default     = {}
}

variable "hosted_ai" {
  description = "Turn on hosted AI (Trakwyn AI, JEF-446): sets HOSTED_AI_ENABLED and serves the Cloudflare API token that Workers AI is called with from Secret Manager (hosted AI uses no Google or OpenAI key). The secret needs a version before the apply, or Cloud Run refuses to start the revision (README.md, 'Hosted AI'). Off by default; set false again as the kill switch."
  type        = bool
  default     = false
}

variable "web_search" {
  description = "Turn on web search in company briefings (JEF-538): sets SEARCH_PROVIDER=tavily and serves TAVILY_API_KEY from Secret Manager. Searches are paid for by Trakwyn and only run for Pro users, within a per-user daily limit. The secret needs a version before the apply, or Cloud Run refuses to start the revision (README.md, 'Web search'). Off by default; set false again as the kill switch."
  type        = bool
  default     = false
}

variable "hosted_ai_rollout_percent" {
  description = "Share of users (0-100) who get hosted AI while hosted_ai is true (JEF-453), by a stable hash of the user id. 0 by default so turning hosted_ai on reaches nobody but the allowlist; raise it per rollout stage (README.md, 'Hosted AI rollout'). Set 0 to roll back without a gateway change."
  type        = number
  default     = 0

  validation {
    condition     = var.hosted_ai_rollout_percent >= 0 && var.hosted_ai_rollout_percent <= 100
    error_message = "hosted_ai_rollout_percent must be between 0 and 100."
  }
}

variable "hosted_ai_allowlist" {
  description = "User ids who get hosted AI whatever the rollout percentage (JEF-453): the staff-only stage. Ids are not secrets."
  type        = list(string)
  default     = []
}

variable "secret_env_vars" {
  description = "Environment variables served from Secret Manager. Each needs a secret version before the service can start; drop a name to leave that feature unconfigured."
  type        = set(string)
  default = [
    "JWT_SECRET",
    "JWT_REFRESH_SECRET",
    "TOTP_ENCRYPTION_KEY",
    "LLM_API_KEY_ENCRYPTION_KEY",
    "DATABASE_URL",
    "UPSTASH_REDIS_REST_TOKEN",
    "BLOB_PUBLIC_READ_WRITE_TOKEN",
    "BLOB_PRIVATE_READ_WRITE_TOKEN",
    "BREVO_API_KEY",
    "TURNSTILE_SECRET_KEY",
    "POLAR_ACCESS_TOKEN",
    "POLAR_WEBHOOK_SECRET",
    "CRON_SECRET",
    "DIGEST_ADMIN_SECRET",
    "GOOGLE_OAUTH_CLIENT_SECRET",
    "GITHUB_OAUTH_CLIENT_SECRET",
    "VAPID_PRIVATE_KEY",
    "AXIOM_TOKEN",
  ]

  # A Postgres connection string carries its password, so it is a secret
  # (JEF-342) — unlike the old Turso URL, whose credential was a separate
  # auth token.
  validation {
    condition     = contains(var.secret_env_vars, "DATABASE_URL")
    error_message = "DATABASE_URL is required: it is the Neon connection string, password included."
  }
}

variable "state_bucket" {
  description = "GCS bucket holding every root's state, the same one passed to `terraform init -backend-config`. Read here for infra/posthog's project_api_key output (JEF-566)."
  type        = string
}

variable "posthog_host" {
  description = "PostHog ingestion host the API sends AI usage events to (POSTHOG_HOST). The EU cloud."
  type        = string
  default     = "https://eu.i.posthog.com"
}

variable "billing_account_id" {
  description = "GCP Cloud Billing account ID (format XXXXXX-XXXXXX-XXXXXX) used by the monthly spend guardrail budget (JEF-758). Not a credential; kept in gitignored terraform.tfvars."
  type        = string

  validation {
    condition     = can(regex("^[0-9A-F]{6}-[0-9A-F]{6}-[0-9A-F]{6}$", var.billing_account_id))
    error_message = "billing_account_id must match GCP's XXXXXX-XXXXXX-XXXXXX uppercase hex format."
  }
}

variable "billing_budget_display_name" {
  description = "Display name for the Terraform-managed Cloud Billing budget (max 60 characters)."
  type        = string
  default     = "trakwyn monthly guardrail"

  validation {
    condition     = length(var.billing_budget_display_name) > 0 && length(var.billing_budget_display_name) <= 60
    error_message = "billing_budget_display_name must be between 1 and 60 characters."
  }
}

variable "billing_budget_amount" {
  description = "Monthly budget ceiling in whole currency units (JEF-758). Because of GCP billing reporting lag, set below the maximum overrun you can tolerate."
  type        = number
  default     = 20

  validation {
    condition     = var.billing_budget_amount > 0 && floor(var.billing_budget_amount) == var.billing_budget_amount
    error_message = "billing_budget_amount must be a positive whole number."
  }
}

variable "billing_budget_currency" {
  description = "ISO 4217 currency code matching the GCP billing account's currency."
  type        = string
  default     = "GBP"

  validation {
    condition     = can(regex("^[A-Z]{3}$", var.billing_budget_currency))
    error_message = "billing_budget_currency must be a 3-letter uppercase ISO 4217 code (e.g. GBP, USD, EUR)."
  }
}

variable "billing_budget_warning_threshold" {
  description = "CURRENT_SPEND fraction (0 < x < 1) that logs a warning and sends a budget alert before the kill switch fires."
  type        = number
  default     = 0.8

  validation {
    condition     = var.billing_budget_warning_threshold > 0 && var.billing_budget_warning_threshold < 1
    error_message = "billing_budget_warning_threshold must be strictly between 0 and 1."
  }
}

variable "billing_budget_kill_threshold" {
  description = "CURRENT_SPEND fraction at which the kill-switch handler detaches billing (when DRY_RUN is false)."
  type        = number
  default     = 1.0

  validation {
    condition     = var.billing_budget_kill_threshold > var.billing_budget_warning_threshold
    error_message = "billing_budget_kill_threshold must be greater than billing_budget_warning_threshold."
  }
}

variable "billing_kill_switch_dry_run" {
  description = "Keep true until a dry-run Pub/Sub test confirms payload parsing, logging, and billing API read permissions without PERMISSION_DENIED (JEF-758). Set false only after signing off on the blast radius of detaching billing."
  type        = bool
  default     = true
}

variable "billing_kill_switch_project_ids" {
  description = "Target GCP project ID(s) monitored by the budget and detached when the kill threshold is reached. Leave empty to target var.project_id."
  type        = set(string)
  default     = []

  validation {
    condition = alltrue([
      for id in var.billing_kill_switch_project_ids :
      can(regex("^[a-z][a-z0-9-]{4,28}[a-z0-9]$", id))
    ])
    error_message = "Every entry in billing_kill_switch_project_ids must be a valid GCP project ID."
  }
}

variable "billing_budget_disable_default_iam_recipients" {
  description = "When false (default), GCP continues emailing Billing Account Administrators and Users alongside publishing to Pub/Sub."
  type        = bool
  default     = false
}
