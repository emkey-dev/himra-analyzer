# ADR 0011 — Hybrid structure heuristic (energy + speech)

- Status: Accepted
- Date: 2026-08-11

## Context

Users need an approximate song form (intro / verse / hook / outro) on the dashboard.
Full MIR structure models are heavy for MVP and still approximate on drill/rap.

## Decision

- Compute structure in Nest from existing audio features + transcript timings
- Label windows then merge adjacent identical labels
- Store as `StructureFeature` / `StructureSegment` with claimKind INTERPRETATION
- Reuse unused pipeline status `LYRICAL_ANALYZING` for the structure step

## Consequences

- Instant backfill for older analyses without re-running Whisper
- Labels can be wrong on atypical arrangements — UI must show INTERPRETATION
- Future ML boundary detection can replace the heuristic behind the same API
