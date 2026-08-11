# ADR 0001 — Monorepo with pnpm workspaces

## Status

Accepted

## Context

We need coordinated delivery of web, API, AI service, and shared types, while keeping clear package boundaries.

## Decision

Use a pnpm workspace monorepo:

- `apps/web`, `apps/api`, `apps/ai-service`
- `packages/types`, `packages/config`

## Consequences

- Shared TypeScript contracts live in `@himra/types`
- Single CI entrypoint
- Apps remain independently deployable containers
