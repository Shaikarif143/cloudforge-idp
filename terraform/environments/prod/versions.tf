terraform {
  required_version = ">= 1.7"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    tls = {
      source  = "hashicorp/tls"
      version = "~> 4.0"
    }
  }

  # Remote state so CI (GitHub Actions) and local runs share the same state
  # and lock so two applies can't race each other.
  # Create this bucket + DynamoDB table ONCE manually (see scripts/bootstrap-backend.sh)
  # before running `terraform init` here.
  backend "s3" {
    bucket         = "cloudforge-idp-tfstate"
    key            = "prod/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "cloudforge-idp-tf-locks"
    encrypt        = true
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = var.project_name
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}
