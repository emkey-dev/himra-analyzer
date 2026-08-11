# Paroles / ASR (lyric fidelity)

Whisper `tiny` + VAD on music produced inaccurate lyrics. Defaults are now tuned
for **heard text fidelity** on Ivorian French / Nouchi rap.

## Defaults

| Setting | Value | Why |
|---------|-------|-----|
| `WHISPER_MODEL` | `small` | Much better than `tiny` on CPU |
| `WHISPER_LANGUAGE` | `fr` | Avoid wrong-language decoding |
| `WHISPER_VAD_FILTER` | `false` | VAD often drops sung vocals |
| `WHISPER_BEAM_SIZE` | `5` | Better search than greedy `1` |
| Initial prompt | FR/Nouchi lyric nudge | Bias toward exact speech, not invention |

Upgrade further with `WHISPER_MODEL=medium` if you have time/GPU.

## UI

- **Paroles synchronisées** — timed segments (seek)
- **Paroles complètes** — full ASR text with line breaks on pauses

## Re-run

Existing analyses keep the old transcript until you click **Analyze** again
(creates a new analysis with the improved ASR).

Local Docker pins `WHISPER_MODEL=small` and `WHISPER_LANGUAGE=fr` in
`docker-compose.yml` so a stale shell export cannot silently force `tiny`.
