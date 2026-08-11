# ADR 0006 — AWS ECS Fargate as production target

- Status: Accepted
- Date: 2026-08-11

## Context

Local development uses Docker Compose (Postgres, Redis, MinIO, AI). Production needs managed durability, private AI networking, and scalable workers without rewriting the app topology.

## Decision

Target AWS with:

- ECS Fargate for `web`, `api`, and `ai-service`
- RDS PostgreSQL for Prisma data
- ElastiCache Redis for BullMQ
- S3 for audio objects (MinIO remains local-only)
- ALB for public HTTP; AI service private-only
- Secrets Manager / SSM for runtime secrets

Terraform under `infrastructure/aws/terraform` is the desired IaC path. Phase 11 ships the skeleton and container/CI foundations first.

## Consequences

- Compose remains the local developer path
- Production images are built from `infrastructure/docker/Dockerfile.*`
- Full module implementation (VPC/ECS/RDS) is a follow-up before real `terraform apply`
