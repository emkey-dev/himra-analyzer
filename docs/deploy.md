# Deploy guide (Phases 11–12)

## What ships

- Production Dockerfiles for `api`, `web`, `ai`
- `docker-compose.prod.yml` for single-host staging smoke
- Terraform modules: network, ECR, data (S3 + opt-in RDS/Redis), ECS/ALB (opt-in)
- GitHub Actions image build/push workflow (manual)
- API hardening: helmet, throttling, correlation IDs

This is **not** a forced live AWS spend path — costly planes are opt-in.

## Prerequisites

- Docker Buildx
- AWS account + IAM permissions for ECR (and later ECS/RDS/S3)
- Secrets for JWT, DB, Redis, S3, internal AI token

## Build images locally

```bash
docker build -f infrastructure/docker/Dockerfile.api -t himra-api:local .
docker build -f infrastructure/docker/Dockerfile.web \
  --build-arg VITE_API_URL=http://localhost:3000 \
  -t himra-web:local .
docker build -f infrastructure/docker/Dockerfile.ai -t himra-ai:local .
```

## Staging compose

```bash
cp .env.production.example .env.production
# Fill DATABASE_URL, REDIS_URL, S3_*, JWT_SECRET, INTERNAL_SERVICE_TOKEN
docker compose -f docker-compose.prod.yml --env-file .env.production config
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

API health: `http://localhost:3000/api/v1/health`  
Web: `http://localhost:8080`

## Terraform

```bash
cd infrastructure/aws/terraform
terraform init
terraform plan -var-file=envs/staging.tfvars
```

Defaults create VPC + ECR + S3 only. See [`docs/observability.md`](observability.md).

## AWS rollout order

1. Remote Terraform state bucket
2. `terraform apply` baseline (VPC/ECR/S3)
3. Opt-in RDS/Redis (`create_managed_data=true`)
4. Push images to ECR
5. Opt-in ECS/ALB (`create_ecs=true`) with image URIs
6. Secrets Manager bindings (`create_secrets=true`)
7. Alarms on ALB 5xx / ECS CPU

## CI

- PR/push: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (includes `terraform fmt` + `validate`)
- Manual image publish: [`.github/workflows/deploy-images.yml`](../.github/workflows/deploy-images.yml)
