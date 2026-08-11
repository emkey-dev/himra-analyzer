export type InsightClaimKind = 'FACT' | 'INTERPRETATION' | 'UNCERTAIN';

export interface InsightClaim {
  text: string;
  kind: InsightClaimKind;
  evidence?: string;
}

export interface InsightEvidenceBundle {
  trackTitle: string;
  artistName: string;
  transcriptLanguage: string | null;
  transcriptPreview: string | null;
  hasSpeech: boolean;
  bpm: number | null;
  keyApproximate: string | null;
  mode: string | null;
  meanEnergy: number | null;
  peakStart: number | null;
  peakEnd: number | null;
  nouchiTotal: number;
  nouchiTopTerms: string[];
  flowSegmentCount: number;
  meanWordsPerSecond: number | null;
  peakWordsPerSecond: number | null;
  densityDominant: string | null;
  retrieval: Array<{
    id: string;
    source: string;
    title: string;
    text: string;
    score: number;
  }>;
}

export interface GeneratedInsight {
  summary: string;
  claims: InsightClaim[];
  retrievalSources: InsightEvidenceBundle['retrieval'];
  model: string;
  provider: 'template' | 'llm';
  grounded: true;
  claimKind: InsightClaimKind;
  promptVersion: string;
}

function fmt(value: number | null | undefined, digits = 1): string {
  if (value == null || Number.isNaN(value)) return 'n/a';
  return value.toFixed(digits);
}

/** Deterministic grounded insight — always available without an LLM key. */
export function buildTemplateInsight(
  evidence: InsightEvidenceBundle,
): GeneratedInsight {
  const claims: InsightClaim[] = [];

  if (evidence.bpm != null && evidence.bpm > 0) {
    claims.push({
      text: `Estimated tempo around ${Math.round(evidence.bpm)} BPM.`,
      kind: 'FACT',
      evidence: 'audio_features.bpm',
    });
  }

  if (evidence.keyApproximate) {
    claims.push({
      text: `Approximate key suggestion: ${evidence.keyApproximate}${
        evidence.mode ? ` ${evidence.mode}` : ''
      }.`,
      kind: 'UNCERTAIN',
      evidence: 'audio_features.keyApproximate',
    });
  }

  if (evidence.peakStart != null && evidence.peakEnd != null) {
    claims.push({
      text: `Peak energy window roughly ${fmt(evidence.peakStart)}s–${fmt(evidence.peakEnd)}s.`,
      kind: 'FACT',
      evidence: 'audio_features.peakStart/peakEnd',
    });
  }

  if (!evidence.hasSpeech) {
    claims.push({
      text: 'No speech segments were detected, so lyrical / Nouchi / flow claims stay limited.',
      kind: 'FACT',
      evidence: 'transcript.segments',
    });
  } else {
    if (evidence.transcriptLanguage) {
      claims.push({
        text: `ASR reported language hint: ${evidence.transcriptLanguage}.`,
        kind: 'UNCERTAIN',
        evidence: 'transcript.language',
      });
    }
    if (evidence.nouchiTotal > 0) {
      claims.push({
        text: `Lexicon matched ${evidence.nouchiTotal} Nouchi hit(s)${
          evidence.nouchiTopTerms.length
            ? ` (e.g. ${evidence.nouchiTopTerms.slice(0, 5).join(', ')})`
            : ''
        }.`,
        kind: 'FACT',
        evidence: 'language_segments',
      });
    } else {
      claims.push({
        text: 'No starter-lexicon Nouchi hits on this transcript.',
        kind: 'FACT',
        evidence: 'language_segments',
      });
    }
    if (evidence.flowSegmentCount > 0) {
      claims.push({
        text: `Flow heuristic: mean ${fmt(evidence.meanWordsPerSecond)} wps, peak ${fmt(evidence.peakWordsPerSecond)} wps, dominant ${evidence.densityDominant ?? 'n/a'}.`,
        kind: 'INTERPRETATION',
        evidence: 'flow_features',
      });
    }
  }

  const summaryParts = [
    `${evidence.artistName} — “${evidence.trackTitle}”.`,
    evidence.hasSpeech
      ? 'Grounded reading from audio features, transcript, Nouchi lexicon, and flow heuristics.'
      : 'Instrumental / non-vocal profile based on audio features only.',
  ];

  if (evidence.meanEnergy != null) {
    summaryParts.push(
      `Mean energy ~${Math.round(evidence.meanEnergy * 100)}%.`,
    );
  }

  const lexiconHits = evidence.retrieval.filter(
    (chunk) => chunk.source === 'nouchi_lexicon',
  );
  for (const chunk of lexiconHits.slice(0, 3)) {
    if (!chunk.text) continue;
    claims.push({
      text: `Retrieved lexicon note for “${chunk.title}”: ${chunk.text}.`,
      kind: 'FACT',
      evidence: `rag.nouchi_lexicon:${chunk.id}`,
    });
  }

  const prior = evidence.retrieval.find(
    (chunk) => chunk.source === 'prior_insight',
  );
  if (prior) {
    claims.push({
      text: `Related prior insight context from “${prior.title}” was retrieved for grounding.`,
      kind: 'INTERPRETATION',
      evidence: `rag.prior_insight:${prior.id}`,
    });
  }

  if (evidence.retrieval.length > 0) {
    summaryParts.push(
      `Light RAG retrieved ${evidence.retrieval.length} context chunk(s).`,
    );
  }

  return {
    summary: summaryParts.join(' '),
    claims,
    retrievalSources: evidence.retrieval,
    model: 'template-v2-rag',
    provider: 'template',
    grounded: true,
    claimKind: 'INTERPRETATION',
    promptVersion: 'insight-v2-rag',
  };
}

export function buildInsightSystemPrompt(): string {
  return [
    'You write a short grounded music-analysis insight for Ivorian rap tracks.',
    'Use ONLY the provided evidence JSON and retrieval chunks. Do not invent lyrics or detections.',
    'Return strict JSON: {"summary": string, "claims": [{"text": string, "kind": "FACT"|"INTERPRETATION"|"UNCERTAIN", "evidence"?: string}]}',
    'Keep summary under 60 words. Provide 3-6 claims. Prefer FACT when directly supported.',
    'When using retrieval, cite evidence as rag.<source>:<id>.',
  ].join(' ');
}

export function parseLlmInsightJson(
  raw: string,
  fallback: GeneratedInsight,
  model: string,
): GeneratedInsight {
  try {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start < 0 || end <= start) {
      return fallback;
    }
    const parsed = JSON.parse(raw.slice(start, end + 1)) as {
      summary?: unknown;
      claims?: unknown;
    };
    if (typeof parsed.summary !== 'string' || !Array.isArray(parsed.claims)) {
      return fallback;
    }
    const claims = parsed.claims
      .map((claim): InsightClaim | null => {
        if (!claim || typeof claim !== 'object') return null;
        const row = claim as Record<string, unknown>;
        if (typeof row.text !== 'string') return null;
        const kind: InsightClaimKind =
          row.kind === 'FACT' ||
          row.kind === 'INTERPRETATION' ||
          row.kind === 'UNCERTAIN'
            ? row.kind
            : 'UNCERTAIN';
        const parsedClaim: InsightClaim = {
          text: row.text.trim(),
          kind,
        };
        if (typeof row.evidence === 'string') {
          parsedClaim.evidence = row.evidence;
        }
        return parsedClaim;
      })
      .filter((claim): claim is InsightClaim => claim != null)
      .slice(0, 8);

    if (!parsed.summary.trim() || claims.length === 0) {
      return fallback;
    }

    return {
      summary: parsed.summary.trim(),
      claims,
      retrievalSources: fallback.retrievalSources,
      model,
      provider: 'llm',
      grounded: true,
      claimKind: 'INTERPRETATION',
      promptVersion: 'insight-v2-rag',
    };
  } catch {
    return fallback;
  }
}
