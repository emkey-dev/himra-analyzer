# Audio retention (Phase 14)

Binary audio objects are soft-deleted and removed from MinIO/S3 after
`AUDIO_RETENTION_DAYS` (default **30**). Analysis metadata (transcript,
nouchi, flow, insight) is **kept**.

## Config

| Env | Default | Meaning |
|-----|---------|---------|
| `AUDIO_RETENTION_DAYS` | `30` | Age cutoff from `AudioFile.createdAt` |
| `AUDIO_RETENTION_ENABLED` | `true` | Register daily BullMQ job + allow purge |

Cron: `15 3 * * *` (03:15 UTC) via queue `retention` / job `purge-expired-audio`.

## Admin API (role `ADMIN`)

- `GET /api/v1/admin/retention/status` — eligible / already deleted counts
- `POST /api/v1/admin/retention/run` — force a purge batch (max 200 files)

```bash
ACCESS=... # JWT with ADMIN role
curl -s http://localhost:3000/api/v1/admin/retention/status \
  -H "Authorization: Bearer $ACCESS" | python3 -m json.tool
curl -s -X POST http://localhost:3000/api/v1/admin/retention/run \
  -H "Authorization: Bearer $ACCESS" | python3 -m json.tool
```

Promote demo user if needed:

```bash
pnpm --filter @himra/api admin:promote demo@himra.ai ADMIN
# then re-login to refresh JWT role claim
```

## Behaviour

1. Select `AudioFile` where `deletedAt IS NULL` and `createdAt < cutoff`
2. `DeleteObject` on S3/MinIO
3. Set `deletedAt = now`
4. Playback / analysis audio endpoints already ignore soft-deleted files
