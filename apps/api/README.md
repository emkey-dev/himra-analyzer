# @himra/api

NestJS REST API + (later) BullMQ orchestration.

## Phase 2 scope

- Auth (Phase 1)
- Artists CRUD léger
- Track upload → MinIO
- Validation extension / MIME / taille / durée
- Signed playback URL

## Commands

```bash
pnpm --filter @himra/api prisma:migrate
pnpm --filter @himra/api dev
```

## Upload example

```bash
TOKEN=... # access token

curl -X POST http://localhost:3000/api/v1/tracks/upload \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@tests/fixtures/demo-tone.wav;type=audio/wav" \
  -F "title=Demo Tone" \
  -F "artistName=HIMRA" \
  -F "rightsStatus=DEMO"
```
