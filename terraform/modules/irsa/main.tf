locals {
  name           = "${var.project_name}-${var.environment}"
  oidc_host_path = replace(var.oidc_provider_url, "https://", "")
}

# ---------------------------------------------------------------------------
# IRSA role for the AWS Load Balancer Controller.
# Trust policy restricts AssumeRoleWithWebIdentity to ONLY the specific
# Kubernetes service account (namespace + name) — not any pod in the
# cluster — so a compromised pod elsewhere can't assume this role.
# ---------------------------------------------------------------------------
resource "aws_iam_role" "alb_controller" {
  name = "${local.name}-alb-controller-irsa"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Federated = var.oidc_provider_arn
      }
      Action = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "${local.oidc_host_path}:aud" = "sts.amazonaws.com"
          "${local.oidc_host_path}:sub" = "system:serviceaccount:${var.namespace}:${var.service_account_name}"
        }
      }
    }]
  })
}

resource "aws_iam_policy" "alb_controller" {
  name   = "${local.name}-alb-controller-policy"
  policy = file("${path.module}/alb-controller-policy.json")
}

resource "aws_iam_role_policy_attachment" "alb_controller" {
  role       = aws_iam_role.alb_controller.name
  policy_arn = aws_iam_policy.alb_controller.arn
}
