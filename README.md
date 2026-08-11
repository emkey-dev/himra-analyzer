# HIMRA AI Music Analyzer

Plateforme web d’analyse musicale orientée rap ivoirien (focus expérimental : **HIMRA**).

> Phase actuelle : **17 — Fondation SaaS (onboarding + dual surfaces + KPI)**.  
> Phases 0–16 livrées (analyse musicale → structure / paroles).

## Architecture (aperçu)

```
React → NestJS API → PostgreSQL / Redis / MinIO
                 └→ BullMQ → Python AI Service (Whisper, Librosa, LLM)
```

Le frontend ne communique **jamais** directement avec le service Python.

Documentation détaillée : [`docs/architecture.md`](docs/architecture.md)

## Prérequis

- Docker Desktop + Docker Compose
- Node.js 20+ ([`.nvmrc`](.nvmrc))
- pnpm 9+
- (Phase 3+) Python 3.12+, ffmpeg

## Démarrage Phase 0

```bash
# 1. Variables d'environnement
cp .env.example .env

# 2. Installer les workspaces (types partagés)
pnpm install

# 3. Démarrer l'infra locale
pnpm dev:infra
# équivalent : docker compose up -d

# 4. Vérifier
pnpm dev:infra:ps
bash scripts/check-infra.sh
```

### Services locaux

| Service | URL |
|---------|-----|
| PostgreSQL | `localhost:5434` |
| Redis | `localhost:6380` |
| MinIO API | http://localhost:9010 |
| MinIO Console | http://localhost:9011 |

Identifiants MinIO : voir `.env` (`MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD`).

Arrêt :

```bash
pnpm dev:infra:down
```

## Structure du monorepo

```
apps/
  web/          # React (Phase 2)
  api/          # NestJS (Phase 1)
  ai-service/   # FastAPI (Phase 3)
packages/
  types/        # Contrats TS partagés
  config/       # TSConfig de base
infrastructure/
  docker/       # Dockerfiles (stubs)
  aws/          # Plus tard
docs/
scripts/
```

## Roadmap courte

| Phase | Contenu |
|-------|---------|
| 0 | Monorepo + Postgres + Redis + MinIO ✅ |
| 1 | NestJS + Prisma + Auth JWT ✅ |
| 2 | React + Upload sécurisé ✅ |
| **3** | AI service + Whisper + BullMQ ✅ |
| **4** | Librosa audio features ✅ |
| **5** | Dashboard polish (wavesurfer + sync) ✅ |
| **6** | Nouchi lexicon detection ✅ |
| **7** | Flow density heuristics ✅ |
| **8** | Grounded AI insight ✅ |
| **9** | Admin lexicon + roles ✅ |
| **10** | Light RAG for insights ✅ |
| **11** | AWS / deploy foundations ✅ |
| **12** | Terraform modules + observability + hardening ✅ |
| **13** | CloudWatch alarms + budget + apply runbook ✅ |
| **14** | Audio retention + Secrets Manager stub + TF CI ✅ |
| **15** | Ask HIMRA AI (grounded chat) ✅ |
| **16** | Musical structure (intro/verse/hook…) ✅ |
| **17** | SaaS foundation (onboarding, user/admin, KPI) ✅ |
| 18+ | Billing / workspaces / split admin app |

## Développement local

```bash
pnpm dev:infra
pnpm dev:ai                 # build + start AI service (Whisper)
pnpm --filter @himra/api prisma:migrate
pnpm dev:api
pnpm dev:web
```

- Web: http://localhost:5173
- API: http://localhost:3000/api/v1
- AI: http://localhost:8000/health
- Swagger: http://localhost:3000/docs
- MinIO: http://localhost:9011

## Analyse (Phase 3–8)

1. Upload a track
2. Click **Analyze**
3. Poll status until `COMPLETED` (Nouchi + Flow + Structure + Insight)
4. Open analysis: waveform, **paroles complètes**, paroles synchronisées, insight, Ask AI, structure…
5. Insight works without `LLM_API_KEY` (template + light RAG); set LLM_* for optional enrichment
6. Use **Ask HIMRA AI** for grounded questions (BPM, peak, Nouchi, flow…)
7. If lyrics look wrong on an old analysis, click **Analyze** again (ASR defaults to Whisper `small` + `fr`)
8. Transcript / Nouchi / Flow may be empty on non-vocal DEMO tones

## Admin (Phase 9 / 14)

```bash
# Promote a user (then re-login to refresh JWT role)
pnpm --filter @himra/api admin:promote demo@himra.ai ADMIN
```

- UI: `/admin/nouchi` (ADMIN / EDITOR)
- API: `/api/v1/admin/nouchi-lexicon`
- Retention: `GET/POST /api/v1/admin/retention/{status,run}` — [`docs/retention.md`](docs/retention.md)

## Deploy (Phase 11)

See [`docs/deploy.md`](docs/deploy.md) and [`infrastructure/aws/README.md`](infrastructure/aws/README.md).

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production config
cd infrastructure/aws/terraform && terraform plan -var-file=envs/staging.tfvars
```

Observability / hardening: [`docs/observability.md`](docs/observability.md)  
AWS apply checklist: [`docs/aws-apply-runbook.md`](docs/aws-apply-runbook.md)  
Ask HIMRA AI: [`docs/ask-ai.md`](docs/ask-ai.md)  
Musical structure: [`docs/structure.md`](docs/structure.md)  
Paroles / ASR: [`docs/lyrics-asr.md`](docs/lyrics-asr.md)  
SaaS surfaces: [`docs/saas.md`](docs/saas.md)

## Droits d’auteur

- Pas de téléchargement illégal depuis Spotify / YouTube / etc.
- Les fichiers audio en production doivent avoir un `rightsStatus` explicite.
- `UNKNOWN` → pas d’accès public.
- Objectif analytique, pas de redistribution de paroles protégées.

## Sécurité

Ne jamais committer `.env` ni de secrets. Utiliser uniquement `.env.example` comme modèle.

## Licence

À définir avant publication.
