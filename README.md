# HIMRA AI Music Analyzer

Plateforme web d’analyse musicale orientée rap ivoirien (focus expérimental : **HIMRA**).

> Phase actuelle : **11 — AWS / deploy** (images + Terraform skeleton).  
> Phases 0–10 livrées (produit local complet jusqu’au RAG léger).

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
| 12+ | Full Terraform apply, observability, hardening |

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
3. Poll status until `COMPLETED` (Nouchi + Flow + Insight)
4. Open analysis: waveform, grounded insight, Nouchi, flow, synced transcript
5. Insight works without `LLM_API_KEY` (template + light RAG); set LLM_* for optional enrichment
6. Transcript / Nouchi / Flow may be empty on non-vocal DEMO tones

## Admin (Phase 9)

```bash
# Promote a user (then re-login to refresh JWT role)
pnpm --filter @himra/api admin:promote demo@himra.ai ADMIN
```

- UI: `/admin/nouchi` (ADMIN / EDITOR)
- API: `/api/v1/admin/nouchi-lexicon`

## Deploy (Phase 11)

See [`docs/deploy.md`](docs/deploy.md) and [`infrastructure/aws/README.md`](infrastructure/aws/README.md).

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production config
```

## Droits d’auteur

- Pas de téléchargement illégal depuis Spotify / YouTube / etc.
- Les fichiers audio en production doivent avoir un `rightsStatus` explicite.
- `UNKNOWN` → pas d’accès public.
- Objectif analytique, pas de redistribution de paroles protégées.

## Sécurité

Ne jamais committer `.env` ni de secrets. Utiliser uniquement `.env.example` comme modèle.

## Licence

À définir avant publication.
