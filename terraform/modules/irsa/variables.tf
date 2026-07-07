variable "project_name" {
  type = string
}

variable "environment" {
  type = string
}

variable "oidc_provider_arn" {
  description = "EKS cluster's IAM OIDC provider ARN (from the eks module output)"
  type        = string
}

variable "oidc_provider_url" {
  description = "EKS cluster's OIDC issuer URL, without the https:// prefix expected by the trust policy condition keys"
  type        = string
}

variable "namespace" {
  description = "Kubernetes namespace the AWS Load Balancer Controller service account lives in"
  type        = string
  default     = "kube-system"
}

variable "service_account_name" {
  type    = string
  default = "aws-load-balancer-controller"
}
