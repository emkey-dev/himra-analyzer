# ADR 0009 — Soft-delete audio retention (keep analysis)

- Status: Accepted
- Date: 2026-08-11

## Context

Architecture baseline requires a retention policy (default 30 days) for uploaded audio.
Keeping binaries forever increases storage cost and copyright exposure. Deleting analyses
would destroy product value and evaluation history.

## Decision

- Soft-delete `AudioFile` (`deletedAt`) and remove the object from S3/MinIO after N days
- Keep Postgres analysis artifacts (transcript, features, nouchi, flow, insight)
- Run purge via BullMQ repeatable job; expose ADMIN status/run endpoints
- Live AWS apply remains human-owned; Phase 14 adds Secrets Manager stubs + CI `terraform validate` instead

## Consequences

- Players return “no audio” after purge while dashboards still show derived insights
- Operators must set retention intentionally for demos that need long-lived playback
- Secret placeholders ignore subsequent Terraform overwrites of secret values
