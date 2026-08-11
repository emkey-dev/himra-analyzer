# Musical structure (Phase 16)

Hybrid heuristic that labels contiguous sections of a track using:

- energy timeline (Librosa)
- intensity peak window
- transcript speech coverage

Labels: `INTRO` · `VERSE` · `HOOK` · `BRIDGE` · `OUTRO` · `UNKNOWN`  
Epistemic tag: always **INTERPRETATION** (`heuristic-energy-speech-v1`).

## Pipeline

After flow analysis, status `LYRICAL_ANALYZING` / step `structure_analyzing`.

Older completed analyses are backfilled on first `GET /structure`.

## API

`GET /api/v1/analyses/:id/structure`

## UI

Analysis page → **Structure** timeline (click to seek).

## Limits

Not a musicological ground truth — no ML boundary detector yet. Hooks are
biased toward the measured energy peak / high-energy windows.
