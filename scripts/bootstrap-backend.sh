#!/usr/bin/env bash
# Run this ONCE, manually, before the first `terraform init`.
# Creates the S3 bucket + DynamoDB table that hold Terraform remote state
# and locks. Terraform can't create its own backend (chicken-and-egg problem).
set -euo pipefail

REGION="us-east-1"
BUCKET="cloudforge-idp-tfstate"
TABLE="cloudforge-idp-tf-locks"

echo "Creating S3 bucket for Terraform state: $BUCKET"
aws s3api create-bucket \
  --bucket "$BUCKET" \
  --region "$REGION" \
  $( [ "$REGION" != "us-east-1" ] && echo "--create-bucket-configuration LocationConstraint=$REGION" )

aws s3api put-bucket-versioning \
  --bucket "$BUCKET" \
  --versioning-configuration Status=Enabled

aws s3api put-bucket-encryption \
  --bucket "$BUCKET" \
  --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'

aws s3api put-public-access-block \
  --bucket "$BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

echo "Creating DynamoDB table for state locking: $TABLE"
aws dynamodb create-table \
  --table-name "$TABLE" \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region "$REGION"

echo "Backend bootstrap complete. You can now run 'terraform init' inside terraform/environments/<env>/"
