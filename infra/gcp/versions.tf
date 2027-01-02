terraform {
  required_version = ">= 1.9"

  required_providers {
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.7"
    }

    google = {
      source  = "hashicorp/google"
      version = "~> 8.3"
    }
  }

  # The bucket is passed at init time, since it is the one resource created
  # by hand before Terraform can run (see README.md, "Bootstrap"):
  #   terraform init -backend-config="bucket=<project-id>-tfstate"
  backend "gcs" {
    prefix = "trakwyn/api"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# Cloud Billing Budgets requires user_project_override + billing_project so
# quota and API billing are attributed to this project (JEF-758). Kept on an
# alias so existing resources keep the default provider behaviour.
provider "google" {
  alias                 = "billing"
  project               = var.project_id
  region                = var.region
  billing_project       = var.project_id
  user_project_override = true
}
