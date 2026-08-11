# @himra/ai-service

Python FastAPI microservice for audio / NLP analysis.

## Phase 3

- Health endpoint
- Internal transcription API (`POST /internal/v1/transcribe`)
- ffmpeg preprocess → mono 16k WAV
- faster-whisper ASR
- Auth via `X-Internal-Token`

## Run with Docker (recommended)

```bash
docker compose up -d --build ai-service
curl http://localhost:8000/health
```

The browser must never call this service.
