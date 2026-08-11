# Observability & hardening (Phases 12–13)

## API

- **Correlation ID**: every request gets / echoes `x-correlation-id`
- **Structured access logs**: JSON lines with method, path, status, durationMs, correlationId
- **Helmet**: security headers (CSP enabled in production)
- **Throttling**: 120 req / 60s per IP globally; `/api/v1/health` skipped
- **Swagger**: disabled when `NODE_ENV=production`

## AWS / CloudWatch

ECS task definitions use `awslogs` under `/ecs/<prefix>/{api,web,ai}` when `create_ecs=true`.

When `create_alarms=true` (and ECS enabled), Terraform creates:

- SNS topic `*-alerts` (+ optional email subscription)
- ALB target 5xx alarm
- ECS CPU / memory alarms per service

## Cost controls

When `create_budget=true` (default):

- Monthly AWS Budget (default **$50**)
- Optional email at 80% forecasted and 100% actual

## Terraform flags

| Flag | Default | Creates |
|------|---------|---------|
| (always) | — | VPC, NAT, ECR, S3 |
| `create_budget` | `true` | Monthly cost budget |
| `create_managed_data` | `false` | RDS Postgres 16, ElastiCache Redis |
| `create_ecs` | `false` | ECS cluster, ALB, Fargate services |
| `create_alarms` | `false` | SNS + CloudWatch alarms (needs ECS) |
| `create_secrets` | `false` | Secrets Manager app secret placeholder |

```bash
cd infrastructure/aws/terraform
terraform init
terraform plan -var-file=envs/staging.tfvars
```

Live apply checklist: [`docs/aws-apply-runbook.md`](aws-apply-runbook.md).
