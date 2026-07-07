# Deploying CloudForge to AWS

This walks through standing up the full stack — VPC, EKS, ECR, ALB — using an
EC2 instance as your control machine. Terraform, kubectl, and Helm run *on*
this instance; the actual application workloads run on EKS, not on the EC2
box itself.

**Cost heads-up:** the EKS control plane (~$0.10/hr) plus a NAT gateway, ALB,
and worker nodes typically run **$70–120/month** if left running. Run
`terraform destroy` (step 15) when you're not actively demoing this.

---

## 1. Launch the control-plane EC2 instance

- AMI: Amazon Linux 2023 (or Ubuntu 22.04)
- Size: `t3.medium`
- Security group: SSH (22) open only to your own IP
- **Attach an IAM instance role** with permissions to create VPC, EKS, IAM
  roles, ECR, ELB, Route53, and DynamoDB resources. For a personal/learning
  account, attaching `AdministratorAccess` to this role is the simplest path;
  in a real org you'd scope it down. This keeps AWS access keys off the box
  entirely — the instance role handles auth.

## 2. SSH in and install tooling

```bash
ssh -i your-key.pem ec2-user@<EC2_PUBLIC_IP>

# AWS CLI v2 (often preinstalled on AL2023 — check first)
aws --version || (curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip" && unzip awscliv2.zip && sudo ./aws/install)

# Confirm the instance role is working — no `aws configure` needed
aws sts get-caller-identity

# Terraform
sudo yum install -y yum-utils
sudo yum-config-manager --add-repo https://rpm.releases.hashicorp.com/AmazonLinux/hashicorp.repo
sudo yum install -y terraform

# kubectl
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
chmod +x kubectl && sudo mv kubectl /usr/local/bin/

# Helm
curl https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash

# Docker (optional — for local image builds/testing)
sudo yum install -y docker && sudo systemctl start docker && sudo usermod -aG docker ec2-user
# log out and back in for the group change to take effect

# git
sudo yum install -y git
```

## 3. Get the project onto the instance

```bash
git clone https://github.com/<your-username>/cloudforge-idp.git
cd cloudforge-idp
```

If your repo name/org differs from `Shaikarif143/cloudforge-idp`, update the
references in:
- `terraform/environments/*/variables.tf` (`github_org`, `github_repo`)
- `.github/workflows/*.yml` (image names, any hardcoded repo refs)
- `kubernetes/argocd/*.yaml` (`spec.source.repoURL`)

## 4. Bootstrap Terraform's remote state

```bash
chmod +x scripts/bootstrap-backend.sh
./scripts/bootstrap-backend.sh
```
This creates the S3 bucket and DynamoDB table Terraform needs before it can
run `init` — a one-time, manual step (Terraform can't create its own backend).

## 5. Provision the infrastructure

```bash
cd terraform/environments/dev
terraform init
terraform plan       # review what it's about to create
terraform apply       # ~15-20 min, mostly EKS cluster creation
```

Save the outputs:
```bash
terraform output
```
You'll need: `eks_cluster_name`, `ecr_repository_url`, `github_actions_role_arn`,
`alb_controller_role_arn`, `alb_dns_name`.

## 6. Point kubectl at the new cluster

```bash
aws eks update-kubeconfig --name <eks_cluster_name> --region us-east-1
kubectl get nodes    # should list your worker nodes
```

## 7. Install the AWS Load Balancer Controller (using IRSA — no static keys)

The Terraform already created a dedicated IAM role
(`alb_controller_role_arn`) scoped to *only* the
`aws-load-balancer-controller` service account in `kube-system`, trusted via
the cluster's OIDC provider. Annotate the service account with that role so
the controller's pods can assume it directly:

```bash
helm repo add eks https://aws.github.io/eks-charts
helm repo update

helm install aws-load-balancer-controller eks/aws-load-balancer-controller \
  -n kube-system \
  --set clusterName=<eks_cluster_name> \
  --set serviceAccount.create=true \
  --set serviceAccount.name=aws-load-balancer-controller \
  --set "serviceAccount.annotations.eks\.amazonaws\.com/role-arn=<alb_controller_role_arn>"
```

Verify it came up healthy:
```bash
kubectl get deployment -n kube-system aws-load-balancer-controller
```

## 8. Install Argo CD

```bash
kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml

# initial admin password
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" | base64 -d

# expose the UI for testing (use a proper Ingress/LB for anything long-lived)
kubectl port-forward svc/argocd-server -n argocd 8080:443 --address 0.0.0.0
```
Browse to `https://<EC2_PUBLIC_IP>:8080`, log in as `admin`.

## 9. Point the Helm chart at your real ECR image

Edit `kubernetes/helm/cloudforge-app/values.yaml`:
```yaml
image:
  repository: <ecr_repository_url_from_terraform_output>
```
Commit and push.

## 10. Register the app with Argo CD

```bash
kubectl apply -f kubernetes/argocd/application-dev.yaml
```
Argo CD now watches your repo and syncs the `cloudforge-app` Helm chart into
the `cloudforge-dev` namespace automatically.

## 11. Wire up GitHub Actions secrets

In your repo → **Settings → Secrets and variables → Actions**, add:

| Secret | Value |
|---|---|
| `AWS_GITHUB_ACTIONS_ROLE_ARN` | `github_actions_role_arn` Terraform output |
| `SLACK_WEBHOOK_URL` | your Slack incoming webhook |
| `ARGOCD_SERVER` | your Argo CD address |
| `ARGOCD_PASSWORD` | admin password from step 8 |

Push to `main` → CI tests/lints/scans/builds/pushes to ECR → Deploy workflow
bumps the image tag → Argo CD syncs it onto the cluster (auto in dev; `prod`
requires a manual `argocd app sync` by design — see
`kubernetes/argocd/application-prod.yaml`).

## 12. Install monitoring

Replace the `<SLACK_WEBHOOK_URL>` and `<CHANGE_ME>` placeholders in
`monitoring/prometheus/prometheus-values.yaml` first, then:

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm install monitoring prometheus-community/kube-prometheus-stack \
  -n monitoring --create-namespace \
  -f monitoring/prometheus/prometheus-values.yaml
```

## 13. Load the alert rules and dashboard

```bash
kubectl apply -f monitoring/alerts/alert-rules.yaml -n monitoring
```
Import `monitoring/grafana/dashboard-cloudforge-overview.json` via the
Grafana UI (Dashboards → Import → upload JSON).

## 14. Verify the app

```bash
kubectl get ingress -n cloudforge-dev
```
Hit the ALB DNS name shown there (or your Route53 domain, if configured) in a
browser — you should see the CloudForge form.

## 15. Tear it down when you're done

```bash
cd terraform/environments/dev
terraform destroy
```
This is the step people forget — do it whenever the stack isn't actively
being demoed, or your AWS bill will creep up quietly.

---

## Troubleshooting quick reference

| Symptom | Likely cause |
|---|---|
| `terraform apply` hangs on EKS creation | Normal — control plane provisioning takes 10-15 min |
| Nodes show `NotReady` | Check `node_role_arn` has `AmazonEKS_CNI_Policy` attached (it does by default in `modules/iam`) |
| Ingress has no `ADDRESS` | AWS Load Balancer Controller not installed, or its service account isn't annotated with the IRSA role ARN (step 7) |
| Argo CD app stuck `OutOfSync` | Check `values.yaml` has a real `image.repository`, not the empty default |
| `terraform apply` fails on OIDC thumbprint | Transient — GitHub/EKS occasionally rotate certs; re-run `terraform apply` |
| GitHub Actions can't assume role | Confirm `AWS_GITHUB_ACTIONS_ROLE_ARN` secret matches the Terraform output exactly, and the repo name in the trust policy matches your actual repo |
