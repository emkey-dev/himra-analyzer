# ADR 0008 — Budget + SNS alarms before live traffic

- Status: Accepted
- Date: 2026-08-11

## Context

Even a staging ECS/RDS stack can surprise on cost. Alarms without a notification channel are useless; budgets without an owner are ignored.

## Decision

- Ship an AWS Budgets monthly cost control by default (`create_budget=true`, $50 staging default)
- Ship CloudWatch alarms + SNS behind `create_alarms` and only when ECS exists
- Require an explicit apply runbook before live `terraform apply`

## Consequences

- Teams get cost signal early without enabling the full compute plane
- Alarm enablement is coupled to ECS to avoid empty/broken metric dimensions
- Live apply remains a human-owned step (Phase 14+), not automated from CI by default
