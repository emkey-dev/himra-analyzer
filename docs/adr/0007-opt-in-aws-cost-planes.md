# ADR 0007 — Opt-in costly AWS data/ECS planes

- Status: Accepted
- Date: 2026-08-11

## Context

A full staging stack (RDS + ElastiCache + ECS Fargate + NAT) has meaningful ongoing cost. Developers and CI need a Terraform graph that validates without forcing spend.

## Decision

Terraform defaults create only baseline resources:

- VPC / subnets / NAT
- ECR repositories
- Private S3 audio bucket

RDS, ElastiCache, and ECS/ALB services are gated behind:

- `create_managed_data`
- `create_ecs`

## Consequences

- `terraform plan` with staging defaults stays cheap and reviewable
- Production enablement is explicit via tfvars / CLI `-var`
- Secrets and image URIs must still be supplied before enabling ECS
