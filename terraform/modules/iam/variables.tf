variable "project_name" {
  type = string
}

variable "environment" {
  type = string
}

variable "github_org" {
  description = "GitHub org/user that owns the repo (for OIDC trust policy)"
  type        = string
}

variable "github_repo" {
  description = "GitHub repo name (for OIDC trust policy)"
  type        = string
}
