# Deploy guide (Phase 11)

## What ships in this phase

- Production Dockerfiles for `api`, `web`, `ai`
- `docker-compose.prod.yml` for single-host staging smoke
- AWS topology notes + Terraform skeleton
- GitHub Actions image build/push workflow (manual)

This is **not** a one-click AWS production rollout yet.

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

## AWS rollout order (next)

1. Remote Terraform state bucket
2. VPC + private subnets
3. RDS Postgres 16 + ElastiCache Redis 7
4. S3 audio bucket + IAM task roles
5. ECR repositories
6. ECS Fargate services + ALB
7. Secrets Manager bindings
8. Migrations via api task startup (`prisma migrate deploy`)

## CI

- PR/push: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)
- Manual image publish: [`.github/workflows/deploy-images.yml`](../.github/workflows/deploy-images.yml)
