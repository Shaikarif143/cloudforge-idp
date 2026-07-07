module "vpc" {
  source = "../../modules/vpc"

  project_name       = var.project_name
  environment        = var.environment
  vpc_cidr           = "10.0.0.0/16"
  azs                = ["${var.aws_region}a", "${var.aws_region}b"]
  single_nat_gateway = true # cheaper for dev; set false in prod for HA NAT
}

module "iam" {
  source = "../../modules/iam"

  project_name = var.project_name
  environment  = var.environment
  github_org   = var.github_org
  github_repo  = var.github_repo
}

module "ecr" {
  source = "../../modules/ecr"

  project_name    = var.project_name
  environment     = var.environment
  repository_name = var.app_name
}

module "eks" {
  source = "../../modules/eks"

  project_name         = var.project_name
  environment          = var.environment
  vpc_id               = module.vpc.vpc_id
  private_subnet_ids   = module.vpc.private_subnet_ids
  public_subnet_ids    = module.vpc.public_subnet_ids
  cluster_role_arn     = module.iam.eks_cluster_role_arn
  node_role_arn        = module.iam.eks_node_role_arn
  node_instance_types  = ["t3.medium"]
  node_desired_size    = 2
  node_min_size        = 1
  node_max_size        = 3
  node_capacity_type   = "SPOT" # cheaper for dev; use ON_DEMAND in prod
}

module "irsa" {
  source = "../../modules/irsa"

  project_name      = var.project_name
  environment       = var.environment
  oidc_provider_arn = module.eks.oidc_provider_arn
  oidc_provider_url = module.eks.oidc_provider_url
}

module "alb" {
  source = "../../modules/alb"

  project_name      = var.project_name
  environment       = var.environment
  vpc_id            = module.vpc.vpc_id
  public_subnet_ids = module.vpc.public_subnet_ids
}

# Route53/ACM only make sense once you own a real domain — skip in dev by
# leaving var.domain_name empty.
module "route53" {
  count  = var.domain_name == "" ? 0 : 1
  source = "../../modules/route53"

  domain_name  = var.domain_name
  subdomain    = var.environment
  alb_dns_name = module.alb.alb_dns_name
  alb_zone_id  = module.alb.alb_zone_id
  create_zone  = false
}
