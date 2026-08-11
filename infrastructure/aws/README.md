# AWS infrastructure (Phases 11–14)

## Target topology

```
Users
  → ALB → ECS Fargate: web (nginx SPA)
       → ECS Fargate: api (NestJS + BullMQ worker)
  api → RDS Postgres
      → ElastiCache Redis
      → S3 (audio)
      → ECS Fargate: ai-service (private only)
Alerts → SNS email
Cost   → AWS Budgets
```

## Modules

| Module | Path | Default |
|--------|------|---------|
| network | `terraform/modules/network` | on |
| ecr | `terraform/modules/ecr` | on |
| data | `terraform/modules/data` | S3 on; RDS/Redis gated |
| ecs | `terraform/modules/ecs` | gated |
| observability | `terraform/modules/observability` | gated |
| cost | `terraform/modules/cost` | budget on |
| secrets | `terraform/modules/secrets` | gated |

```bash
cd infrastructure/aws/terraform
terraform init
terraform plan -var-file=envs/staging.tfvars
```

## Apply safely

Follow [`docs/aws-apply-runbook.md`](../../docs/aws-apply-runbook.md).

## Containers / CI

See [`docs/deploy.md`](../../docs/deploy.md) and [`.github/workflows/deploy-images.yml`](../../.github/workflows/deploy-images.yml).

## Observability

See [`docs/observability.md`](../../docs/observability.md).
