# AWS apply runbook (Phase 13)

> Do **not** run `terraform apply` until AWS credentials, billing alerts, and an owner are confirmed.
> Defaults still create a NAT Gateway (ongoing cost). Prefer `plan` first.

## 0. Preconditions

- [ ] AWS account + IAM user/role with least privilege for this stack
- [ ] Billing alerts enabled on the account
- [ ] `alert_email` decided (SNS + Budgets)
- [ ] Remote state bucket planned (uncomment backend in `main.tf`)
- [ ] Secrets strategy ready (Secrets Manager / SSM)

## 1. Baseline (cheap-ish)

```bash
cd infrastructure/aws/terraform
terraform init
terraform plan -var-file=envs/staging.tfvars
# Review carefully: VPC + NAT + ECR + S3 + Budget
terraform apply -var-file=envs/staging.tfvars \
  -var='alert_email=you@example.com'
```

Confirm:

- ECR repos created
- S3 audio bucket private
- Budget `himra-staging-monthly` exists
- Confirm SNS email subscription if alarms will be enabled later

## 2. Push images

```bash
# After ECR URLs from terraform output
# Use .github/workflows/deploy-images.yml (push=true) or local docker buildx
```

## 3. Managed data (costly)

```bash
terraform apply -var-file=envs/staging.tfvars \
  -var='create_managed_data=true' \
  -var='db_password=REDACTED' \
  -var='alert_email=you@example.com'
```

Store `DATABASE_URL` / `REDIS_URL` in Secrets Manager (`create_secrets=true`).

## 4. ECS + ALB (costly)

```bash
terraform apply -var-file=envs/staging.tfvars \
  -var='create_managed_data=true' \
  -var='create_ecs=true' \
  -var='create_alarms=true' \
  -var='alert_email=you@example.com' \
  -var='container_images={api="ACCOUNT.dkr.ecr.REGION.amazonaws.com/himra-staging-api:latest",web="...",ai="..."}'
```

## 5. Post-apply checks

- [ ] ALB `/healthz` (web) and `/api/v1/health` (api) return 200
- [ ] CloudWatch log groups receive traffic
- [ ] ALB 5xx / ECS CPU alarms in OK state
- [ ] Budget forecast notification accepted
- [ ] AI service not publicly reachable

## 6. Tear-down (staging)

```bash
terraform destroy -var-file=envs/staging.tfvars
```

Empty S3 versions first if destroy blocks on non-empty bucket.
