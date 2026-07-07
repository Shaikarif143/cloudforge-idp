variable "project_name" {
  type = string
}

variable "environment" {
  type = string
}

variable "repository_name" {
  description = "Name of the ECR repository (usually the app name)"
  type        = string
}
