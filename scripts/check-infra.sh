#!/usr/bin/env bash
# Smoke-check local infrastructure (Phase 0)
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

POSTGRES_USER="${POSTGRES_USER:-himra}"
POSTGRES_DB="${POSTGRES_DB:-himra}"
MINIO_API_PORT="${MINIO_API_PORT:-9010}"

echo "==> Checking Docker Compose services"
docker compose ps

echo "==> PostgreSQL"
docker compose exec -T postgres pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"

echo "==> Redis"
docker compose exec -T redis redis-cli ping | grep -q PONG
echo "PONG"

echo "==> MinIO health"
curl -sf "http://localhost:${MINIO_API_PORT}/minio/health/live" >/dev/null
echo "OK (port ${MINIO_API_PORT})"

echo "==> AI service health"
if curl -sf "http://localhost:${AI_SERVICE_PORT:-8000}/health" >/dev/null; then
  echo "OK (port ${AI_SERVICE_PORT:-8000})"
else
  echo "DOWN — run: pnpm dev:ai"
fi

echo "==> All Phase 0/3 infra checks finished"
