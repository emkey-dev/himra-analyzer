# ADR 0010 — Analysis-scoped Ask AI (no open chat)

- Status: Accepted
- Date: 2026-08-11

## Context

Users want to interrogate a track analysis (BPM, peak, Nouchi, flow). An open-ended
assistant would invent biography/lyrics and break the copyright / grounding posture.

## Decision

- Chat is per analysis + user thread (`AnalysisChatMessage`)
- Answers must be grounded on collected evidence + light RAG
- Template fallback always works; LLM is optional enrichment
- Hard limits on message length and thread size

## Consequences

- Out-of-scope questions return UNCERTAIN with available facts
- No cross-track conversational memory in Phase 15
- Product stays usable offline / without LLM spend
