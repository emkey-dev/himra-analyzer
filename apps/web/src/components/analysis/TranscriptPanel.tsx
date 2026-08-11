import { useEffect, useMemo, useRef } from 'react';
import type { NouchiDetection, TranscriptSegment } from '../../lib/types';
import { formatTime } from '../../lib/format';

interface TranscriptPanelProps {
  segments: TranscriptSegment[];
  language?: string | null;
  model?: string | null;
  currentTime: number;
  onSeek: (seconds: number) => void;
  nouchiHits?: NouchiDetection[];
}

function highlightText(
  text: string,
  hits: Array<{ charStart: number; charEnd: number; kind: string; title: string }>,
) {
  if (hits.length === 0) {
    return text;
  }

  const sorted = [...hits].sort((a, b) => a.charStart - b.charStart);
  const parts: Array<{ text: string; hit?: (typeof hits)[number] }> = [];
  let cursor = 0;

  for (const hit of sorted) {
    if (hit.charStart > cursor) {
      parts.push({ text: text.slice(cursor, hit.charStart) });
    }
    parts.push({
      text: text.slice(hit.charStart, hit.charEnd),
      hit,
    });
    cursor = hit.charEnd;
  }
  if (cursor < text.length) {
    parts.push({ text: text.slice(cursor) });
  }

  return parts.map((part, index) => {
    if (!part.hit) {
      return <span key={index}>{part.text}</span>;
    }
    const isDetected = part.hit.kind === 'DETECTED';
    return (
      <mark
        key={index}
        title={part.hit.title}
        className={`rounded px-0.5 ${isDetected
          ? 'bg-[color:var(--color-ember)]/35 text-white'
          : 'bg-amber-500/25 text-white'
          }`}
      >
        {part.text}
      </mark>
    );
  });
}

export function TranscriptPanel({
  segments,
  language,
  model,
  currentTime,
  onSeek,
  nouchiHits = [],
}: TranscriptPanelProps) {
  const listRef = useRef<HTMLUListElement | null>(null);
  const activeRef = useRef<HTMLLIElement | null>(null);

  const hitsBySegment = useMemo(() => {
    const map = new Map<string, NouchiDetection[]>();
    for (const hit of nouchiHits) {
      if (!hit.transcriptSegmentId) continue;
      const list = map.get(hit.transcriptSegmentId) ?? [];
      list.push(hit);
      map.set(hit.transcriptSegmentId, list);
    }
    return map;
  }, [nouchiHits]);

  const activeIndex = segments.findIndex(
    (segment) => currentTime >= segment.start && currentTime < segment.end,
  );

  useEffect(() => {
    const list = listRef.current;
    const active = activeRef.current;
    if (!list || !active || activeIndex < 0) return;

    // Scroll only inside the lyrics list — never the page (scrollIntoView would).
    const listRect = list.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const padding = 12;
    if (
      activeRect.top >= listRect.top + padding &&
      activeRect.bottom <= listRect.bottom - padding
    ) {
      return;
    }
    const offset =
      active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2;
    list.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' });
  }, [activeIndex]);

  return (
    <div className="space-y-4 rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] p-6">
      <div>
        <h2 className="font-display text-3xl tracking-wide">Paroles synchronisées</h2>
        <p className="mt-1 text-sm text-[color:var(--color-fog)]">
          Lignes alignées sur le temps · cliquez pour seek · Langue:{' '}
          {language ?? 'inconnue'} · Modèle: {model ?? '—'}
          {nouchiHits.length > 0
            ? ` · Nouchi : ${nouchiHits.length}`
            : null}
        </p>
      </div>

      {segments.length === 0 ? (
        <p className="text-[color:var(--color-fog)]">
          Aucun segment vocal détecté.
        </p>
      ) : (
        <ul
          ref={listRef}
          className="max-h-[46rem] space-y-2 overflow-y-auto pr-1"
        >
          {segments.map((segment, index) => {
            const active = index === activeIndex;
            const segmentHits = hitsBySegment.get(segment.id) ?? [];
            const highlightRanges: Array<{
              charStart: number;
              charEnd: number;
              kind: string;
              title: string;
            }> = [];
            let searchFrom = 0;
            const orderedHits = [...segmentHits].sort(
              (a, b) => a.start - b.start,
            );
            for (const hit of orderedHits) {
              const lower = segment.text.toLowerCase();
              const needle = hit.surfaceForm.toLowerCase();
              const charStart = lower.indexOf(needle, searchFrom);
              if (charStart < 0) continue;
              const charEnd = charStart + hit.surfaceForm.length;
              searchFrom = charEnd;
              highlightRanges.push({
                charStart,
                charEnd,
                kind: hit.kind,
                title: [
                  hit.lexicon?.term ?? hit.normalizedForm,
                  hit.lexicon?.glossFr,
                  hit.kind,
                ]
                  .filter(Boolean)
                  .join(' · '),
              });
            }

            return (
              <li key={segment.id} ref={active ? activeRef : undefined}>
                <button
                  type="button"
                  onClick={() => onSeek(segment.start)}
                  className={`w-full rounded-xl border px-3 py-2 text-left transition ${active
                    ? 'border-[color:var(--color-bordeaux-bright)] bg-[color:var(--color-bordeaux)]/25'
                    : 'border-[color:var(--color-line)] hover:border-[color:var(--color-bordeaux)]/60'
                    }`}
                >
                  <p className="text-xs text-[color:var(--color-fog)]">
                    {formatTime(segment.start)} → {formatTime(segment.end)}
                    {segmentHits.length > 0
                      ? ` · ${segmentHits.length} nouchi`
                      : null}
                  </p>
                  <p className="text-white">
                    {highlightText(segment.text, highlightRanges)}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
