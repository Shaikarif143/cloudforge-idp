# CloudForge — Enterprise Internal Developer Platform (IDP)

A self-service platform for automated AWS infrastructure provisioning and Kubernetes application deployments. A developer fills out a form (app name, environment, CPU/memory, replicas, region, domain), clicks **Deploy**, and the platform provisions AWS infrastructure with Terraform, builds and scans a container image, and ships it to Kubernetes via GitOps — with monitoring, logging, and Slack notifications end-to-end.

## Architecture

```
Developer → CloudForge Portal (React + FastAPI) → GitHub Actions
                                                        │
                        ┌───────────────┬──────────────┴────┐
                        ▼               ▼                    ▼
                 Terraform Plan   Docker Build          Security Scan
                        │               │                    │
                 Terraform Apply   Push to ECR         Trivy + Checkov
                        │               │
                        └───────┬───────┘
                                ▼
                          Argo CD Sync → Amazon EKS → Pods
                                ▼
                Prometheus → Grafana → CloudWatch → Slack
```

## Repository layout

| Path | What it is |
|---|---|
| `frontend/` | React self-service deployment form (Vite) |
| `backend/` | FastAPI service that triggers GitHub Actions deploys |
| `terraform/modules/` | Reusable VPC, IAM, ECR, EKS, ALB, Route53 modules |
| `terraform/environments/{dev,qa,prod}` | Per-environment root modules that compose the modules above |
| `kubernetes/helm/cloudforge-app` | Helm chart deployed by Argo CD |
| `kubernetes/argocd` | Argo CD `Application` manifests (GitOps entrypoint) |
| `.github/workflows` | CI, Terraform, Security, Deploy pipelines |
| `monitoring/` | Prometheus/Alertmanager values, alert rules, Grafana dashboard |
| `scripts/bootstrap-backend.sh` | One-time S3 + DynamoDB setup for Terraform remote state |

## What's real vs. what you still need to fill in

Everything here is working code, not just folder scaffolding: the Terraform modules compose into a valid plan, the FastAPI backend has passing tests, the React form has passing tests and a working build, and the GitHub Actions workflows are syntactically complete pipelines. Before this runs against a real AWS account, you need to:

1. Run `scripts/bootstrap-backend.sh` once to create the Terraform state bucket/lock table.
2. Set repo secrets: `AWS_GITHUB_ACTIONS_ROLE_ARN` (output of the `iam` module after first apply), `SLACK_WEBHOOK_URL`, `ARGOCD_SERVER`, `ARGOCD_PASSWORD`.
3. Update `terraform/environments/dev/variables.tf` with your real `github_org`/`github_repo`.
4. Install Argo CD on the cluster (`kubectl apply` the official install manifests) and then apply `kubernetes/argocd/application-dev.yaml`.
5. Install the AWS Load Balancer Controller on EKS (referenced by the Ingress `alb` class) and `kube-prometheus-stack` (using `monitoring/prometheus/prometheus-values.yaml`).
6. Replace placeholder values (`<SLACK_WEBHOOK_URL>`, `<CHANGE_ME>`) before deploying monitoring.

## Local development

```bash
# Backend
cd backend
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env   # fill in GITHUB_TOKEN
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install
cp .env.example .env
npm run dev
```

## Running the test suites

```bash
cd backend && pytest -q          # 5 tests
cd frontend && npm test          # 3 tests
```

## Deploying infrastructure

```bash
cd terraform/environments/dev
terraform init
terraform plan
terraform apply
```

For a full step-by-step walkthrough (EC2 as a control machine, EKS, Argo CD, the AWS Load Balancer Controller via IRSA, monitoring, and teardown), see [`DEPLOYMENT.md`](./DEPLOYMENT.md).

## Talking about this in interviews

This project touches: VPC networking and subnetting, IAM least-privilege and OIDC federation (no long-lived AWS keys in CI), EKS cluster/node group provisioning, ECR with lifecycle policies, ALB + Route53/ACM, Terraform module design and remote state locking, a full CI/CD pipeline (test → lint → scan → build → push), GitOps with Argo CD (auto-sync in dev, manual-approval gate in prod), Helm templating across environments, Prometheus/Grafana/Alertmanager, and a FastAPI + React self-service layer on top of all of it. Be ready to explain *why* each piece exists (e.g., why OIDC instead of access keys, why manual sync in prod, why SPOT in dev but ON_DEMAND in prod) — that's usually what separates "I copied a tutorial" from "I understand platform engineering" in an interview.
