# AWS infrastructure (Phase 11)

## Target topology

```
Users
  → CloudFront / ALB → ECS Fargate: web (nginx SPA)
                     → ECS Fargate: api (NestJS + BullMQ worker)
  api → RDS Postgres
      → ElastiCache Redis
      → S3 (audio)
      → ECS Fargate: ai-service (private only)
```

Rules:
- Frontend never calls the Python AI service.
- AI service stays on a private network; auth via `INTERNAL_SERVICE_TOKEN`.
- Secrets live in AWS Secrets Manager / SSM Parameter Store — not in images.

## Terraform

Skeleton root: [`terraform/`](./terraform/)

```bash
cd infrastructure/aws/terraform
terraform init
terraform plan -var-file=envs/staging.tfvars
```

`plan` currently prints roadmap outputs only (no resources yet).

## Container images

Build from repo root:

```bash
docker build -f infrastructure/docker/Dockerfile.api -t himra-api:local .
docker build -f infrastructure/docker/Dockerfile.web --build-arg VITE_API_URL=https://api.example.com -t himra-web:local .
docker build -f infrastructure/docker/Dockerfile.ai -t himra-ai:local .
```

CI workflow [`.github/workflows/deploy-images.yml`](../../.github/workflows/deploy-images.yml) builds and can push to ECR on `workflow_dispatch`.

## Local production smoke

```bash
cp .env.production.example .env.production
# Point DATABASE_URL / REDIS_URL / S3_* at real or dockerized deps
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

See also [`docs/deploy.md`](../../docs/deploy.md).
