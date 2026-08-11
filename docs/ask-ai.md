# Ask HIMRA AI (Phase 15)

Grounded Q&A scoped to a **single completed analysis**. The model (or template
fallback) may only use evidence from that track: audio features, transcript
preview, Nouchi hits, flow heuristics, insight summary, and light lexical RAG.

## API

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/api/v1/analyses/:id/chat` | List current user thread |
| `POST` | `/api/v1/analyses/:id/chat` | `{ "message": "..." }` (max 500 chars) |
| `DELETE` | `/api/v1/analyses/:id/chat` | Clear thread |

Limits: 40 messages per analysis/user. Ownership via `requestedById`.

## Behaviour

1. Persist USER message
2. Build evidence + retrieve chunks for the question
3. Template answerer covers BPM / peak / Nouchi / flow / key / summary
4. Optional LLM enrichment when `LLM_API_KEY` is set (`chat-v1-grounded`)
5. Persist ASSISTANT message with `claimKind` + sources

Without an LLM key, answers stay deterministic and refuse out-of-scope questions as `UNCERTAIN`.

## UI

Analysis page → **Ask HIMRA AI** panel (after insight).
