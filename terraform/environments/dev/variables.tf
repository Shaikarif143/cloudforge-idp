variable "project_name" {
  type    = string
  default = "cloudforge"
}

variable "environment" {
  type    = string
  default = "dev"
}

variable "aws_region" {
  type    = string
  default = "us-east-1"
}

variable "github_org" {
  description = "Your GitHub username/org, e.g. Shaikarif143"
  type        = string
  default     = "Shaikarif143"
}

variable "github_repo" {
  type    = string
  default = "cloudforge-idp"
}

variable "app_name" {
  type    = string
  default = "cloudforge-app"
}

variable "domain_name" {
  description = "Leave blank to skip Route53/ACM (they cost nothing to define but need a real domain to validate)"
  type        = string
  default     = ""
}
