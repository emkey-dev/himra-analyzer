# ADR 0002 — NestJS for the Node API

## Status

Accepted

## Context

Express is lighter, but the product needs modules (auth, tracks, analyses, admin), guards, OpenAPI, and workers.

## Decision

Use NestJS + Prisma + BullMQ for the API and job orchestration.

## Consequences

- Stronger structure early
- Slightly more boilerplate than Express
- Clear path for admin and RBAC later
