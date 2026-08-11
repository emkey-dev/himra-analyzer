# HIMRA AI Music Analyzer — Architecture (Phase 0)

> Living document. Update via ADRs when decisions change.

## 1. Goal

Web platform to analyze Ivorian music tracks (experimental focus: **HIMRA**), with a generic domain model so other artists can be added later.

## 2. High-level topology

```
User → React (apps/web)
         → NestJS API (apps/api)
              → PostgreSQL
              → Redis + BullMQ
              → MinIO/S3
              → Python AI service (apps/ai-service)
```

**Rule:** the frontend never calls the Python service directly.

## 3. Services (local)

| Service | Port | Phase |
|---------|------|-------|
| PostgreSQL 16 | 5434 (host) → 5432 | 0 |
| Redis 7 | 6380 (host) → 6379 | 0 |
| MinIO API | 9010 (host) → 9000 | 0 |
| MinIO Console | 9011 (host) → 9001 | 0 |
| NestJS API | 3000 | 1 |
| AI FastAPI | 8000 | 3 |
| Vite web | 5173 | 2 |

## 4. Analysis pipeline (target)

```
UPLOAD → QUEUE → PREPROCESSING → TRANSCRIPTION → AUDIO ANALYSIS
→ LANGUAGE → LYRICAL → FLOW → THEME → FINALIZE → COMPLETED
```

Each step updates `Analysis.status` + `progress` (0–100).

## 5. Domain model (target)

`User`, `Artist`, `Album`, `Track`, `AudioFile`, `Analysis`, `AnalysisJob`,
`Transcript`, `TranscriptSegment`, `AudioFeature`, `LanguageSegment`,
`Theme`, `Rhyme`, `FlowSegment`, `NouchiLexicon`, `AIInsight`

Rights: `rightsStatus ∈ {USER_OWNED, LICENSED, AUTHORIZED, DEMO, UNKNOWN}`  
`UNKNOWN` tracks must not be publicly accessible.

## 6. Epistemic honesty

Every AI output should be labeled when applicable:

- `FACT`
- `INTERPRETATION`
- `UNCERTAIN`

Nouchi detections: `DETECTED` | `POTENTIAL` | `UNKNOWN`

## 7. MVP scope

Upload → queue → Whisper transcript → BPM/energy → waveform → synced transcript → dashboard → short grounded AI insight.

Out of MVP: payments, mobile, fine-tuning, full RAG, AWS, marketplace.

## 8. Phases

| Phase | Focus |
|-------|--------|
| 0 | Monorepo + Docker infra (done) |
| 1 | NestJS + Prisma + Auth (done) |
| 2 | React + Upload (done) |
| 3 | AI service + Whisper (done) |
| 4 | Librosa features (done) |
| 5 | Dashboard polish — wavesurfer + sync (done) |
| 6 | Nouchi lexicon detection (done) |
| 7 | Flow density heuristics (done) |
| 8 | Grounded AI insight (done) |
| 9 | Admin lexicon + roles (done) |
| 10 | Light RAG for insights (done) |
| 11 | AWS / deploy foundations (done) |
| 12 | Terraform modules + observability + hardening (done) |
| 13 | CloudWatch alarms + budget + apply runbook (done) |
| 14 | Audio retention + Secrets Manager stub + TF CI (done) |
| 15 | Ask HIMRA AI grounded chat (done) |
| 16 | Musical structure heuristic (done) |
| 17 | SaaS foundation — onboarding, user/admin, KPI (done) |
| 18+ | Billing / workspaces / split admin app |

## 9. Security baseline

- Secrets only via env / secret manager
- JWT + refresh (Phase 1)
- Upload validation (MIME, size, duration)
- Signed URLs for audio
- No stack traces to clients in production
- Retention policy for audio files (default 30 days) — soft-delete binary, keep analysis

## 10. Copyright

No illegal download features. Production audio requires authorization.  
Do not redistribute protected lyrics as a public catalog.
