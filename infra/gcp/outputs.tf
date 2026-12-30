output "service_uri" {
  description = "The service's run.app URL, for smoke-testing before DNS points at the custom domain."
  value       = google_cloud_run_v2_service.api.uri
}

output "image_repository" {
  description = "Where CI pushes images, tagged with the commit SHA."
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.api.repository_id}/api"
}

output "base_image_repository" {
  description = "Where the mirror-base-images workflow copies upstream base images to: <this>/<name>:<tag>."
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.base.repository_id}"
}

output "workload_identity_provider" {
  description = "GitHub repository variable GCP_WIF_PROVIDER."
  value       = google_iam_workload_identity_pool_provider.github.name
}

output "deployer_service_account" {
  description = "GitHub repository variable GCP_DEPLOYER_SA."
  value       = google_service_account.github_deployer.email
}

output "ci_reader_service_account" {
  description = "GitHub repository variable GCP_CI_READER_SA: the read-only account pull-request CI pulls base images as."
  value       = google_service_account.github_ci_reader.email
}

output "domain_dns_records" {
  description = "DNS records to create for the custom domain. Empty until Cloud Run has provisioned the mapping; run `terraform apply -refresh-only` to fetch them."
  value       = try(google_cloud_run_domain_mapping.api.status[0].resource_records, [])
}

output "chrome_web_store_service_account" {
  description = "GitHub secret CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL; also add it as a user in the Web Store dashboard (Account)."
  value       = google_service_account.chrome_web_store_publisher.email
}

output "billing_budget_name" {
  description = "Resource name of the Terraform-managed monthly spend guardrail budget (JEF-758)."
  value       = google_billing_budget.monthly_guardrail.name
}

output "billing_budget_alerts_topic" {
  description = "Pub/Sub topic receiving Cloud Billing budget notifications (use for dry-run tests)."
  value       = google_pubsub_topic.billing_budget_alerts.name
}

output "billing_kill_switch_function_name" {
  description = "Cloud Run function (Gen 2) that evaluates budget payloads and detaches billing when DRY_RUN is false."
  value       = google_cloudfunctions2_function.billing_kill_switch.name
}

output "billing_kill_switch_service_account" {
  description = "Runtime service account for the billing kill-switch function (holds roles/billing.projectManager on target project(s) only)."
  value       = google_service_account.billing_kill_switch.email
}
