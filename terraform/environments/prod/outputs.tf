output "vpc_id" {
  value = module.vpc.vpc_id
}

output "eks_cluster_name" {
  value = module.eks.cluster_name
}

output "eks_cluster_endpoint" {
  value = module.eks.cluster_endpoint
}

output "ecr_repository_url" {
  value = module.ecr.repository_url
}

output "alb_dns_name" {
  value = module.alb.alb_dns_name
}

output "github_actions_role_arn" {
  value = module.iam.github_actions_role_arn
}

output "alb_controller_role_arn" {
  value = module.irsa.alb_controller_role_arn
}
