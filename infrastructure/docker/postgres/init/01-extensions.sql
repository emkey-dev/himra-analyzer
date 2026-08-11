-- Phase 0: PostgreSQL bootstrap
-- Extensions useful later (pgvector installed in Phase 11/12 when needed).
-- Keep this idempotent.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Placeholder schema note:
-- Prisma will own application migrations starting Phase 1.
