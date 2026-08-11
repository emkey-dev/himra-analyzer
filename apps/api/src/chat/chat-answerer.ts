import type { ClaimKind } from '@prisma/client';
import type { RetrievalChunk } from '../rag/retrieval';

export const CHAT_PROMPT_VERSION = 'chat-v1-grounded';
export const MAX_CHAT_QUESTION_CHARS = 500;
export const MAX_CHAT_MESSAGES_PER_ANALYSIS = 40;

export interface ChatEvidence {
  trackTitle: string;
  artistName: string;
  status: string;
  transcriptLanguage: string | null;
  transcriptPreview: string | null;
  hasSpeech: boolean;
  bpm: number | null;
  bpmConfidence: number | null;
  keyApproximate: string | null;
  mode: string | null;
  meanEnergy: number | null;
  peakStart: number | null;
  peakEnd: number | null;
  peakScore: number | null;
  nouchiTotal: number;
  nouchiTopTerms: string[];
  flowSegmentCount: number;
  meanWordsPerSecond: number | null;
  peakWordsPerSecond: number | null;
  densityDominant: string | null;
  insightSummary: string | null;
  retrieval: RetrievalChunk[];
}

export interface ChatAnswer {
  content: string;
  claimKind: ClaimKind;
  model: string;
  provider: string;
  promptVersion: string;
  retrievalSources: RetrievalChunk[];
}

function fmtNum(value: number | null | undefined, digits = 1): string {
  if (value == null || Number.isNaN(value)) return 'unavailable';
  return value.toFixed(digits);
}

function fmtTime(seconds: number | null | undefined): string {
  if (seconds == null) return 'unavailable';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Deterministic grounded answers when no LLM key is set. */
export function buildTemplateChatAnswer(
  question: string,
  evidence: ChatEvidence,
): ChatAnswer {
  const q = question.toLowerCase();
  const sources = evidence.retrieval.slice(0, 4);

  if (/\b(bpm|tempo|vitesse)\b/.test(q)) {
    return {
      content:
        evidence.bpm == null
          ? 'BPM is unavailable for this analysis (UNCERTAIN).'
          : `Measured BPM is about ${fmtNum(evidence.bpm, 1)}` +
            (evidence.bpmConfidence != null
              ? ` (confidence ${Math.round(evidence.bpmConfidence * 100)}%).`
              : '.') +
            ' This is a FACT from the audio-feature step.',
      claimKind: evidence.bpm == null ? 'UNCERTAIN' : 'FACT',
      model: 'template-chat',
      provider: 'template',
      promptVersion: CHAT_PROMPT_VERSION,
      retrievalSources: sources,
    };
  }

  if (/\b(peak|intensité|intense|climax)\b/.test(q)) {
    return {
      content:
        evidence.peakStart == null || evidence.peakEnd == null
          ? 'No intensity peak was detected (UNCERTAIN).'
          : `The loudest measured window is ${fmtTime(evidence.peakStart)}–${fmtTime(evidence.peakEnd)}` +
            (evidence.peakScore != null
              ? ` (score ${fmtNum(evidence.peakScore, 2)}).`
              : '.') +
            ' FACT from energy timeline.',
      claimKind:
        evidence.peakStart == null || evidence.peakEnd == null
          ? 'UNCERTAIN'
          : 'FACT',
      model: 'template-chat',
      provider: 'template',
      promptVersion: CHAT_PROMPT_VERSION,
      retrievalSources: sources,
    };
  }

  if (/\b(nouchi|argot|lexique|slang)\b/.test(q)) {
    const terms =
      evidence.nouchiTopTerms.length > 0
        ? evidence.nouchiTopTerms.join(', ')
        : 'none detected';
    return {
      content: `Nouchi lexicon hits: ${evidence.nouchiTotal}. Top terms: ${terms}. Claims are FACT only for lexicon matches in the transcript.`,
      claimKind: evidence.nouchiTotal > 0 ? 'FACT' : 'UNCERTAIN',
      model: 'template-chat',
      provider: 'template',
      promptVersion: CHAT_PROMPT_VERSION,
      retrievalSources: sources,
    };
  }

  if (/\b(flow|wps|rapide|density|densit)\b/.test(q)) {
    return {
      content:
        evidence.flowSegmentCount === 0
          ? 'Flow features are not available (UNCERTAIN).'
          : `Heuristic flow: mean ${fmtNum(evidence.meanWordsPerSecond)} WPS, peak ${fmtNum(evidence.peakWordsPerSecond)} WPS, dominant density ${evidence.densityDominant ?? 'n/a'}. This is an INTERPRETATION (syllable heuristic).`,
      claimKind:
        evidence.flowSegmentCount === 0 ? 'UNCERTAIN' : 'INTERPRETATION',
      model: 'template-chat',
      provider: 'template',
      promptVersion: CHAT_PROMPT_VERSION,
      retrievalSources: sources,
    };
  }

  if (/\b(structure|intro|outro|hook|chorus|verse|couplet|refrain|pont)\b/.test(q)) {
    return {
      content:
        'Musical structure is estimated from energy + speech coverage (INTERPRETATION). Open the Structure panel for intro / verse / hook / bridge / outro timestamps.',
      claimKind: 'INTERPRETATION',
      model: 'template-chat',
      provider: 'template',
      promptVersion: CHAT_PROMPT_VERSION,
      retrievalSources: sources,
    };
  }

  if (/\b(key|tonalit|mode|tonal)\b/.test(q)) {
    return {
      content:
        evidence.keyApproximate == null
          ? 'Approximate key is unavailable (UNCERTAIN).'
          : `Approximate key is ${evidence.keyApproximate}${evidence.mode ? ` ${evidence.mode}` : ''}. Treat as INTERPRETATION (chroma estimate).`,
      claimKind: evidence.keyApproximate == null ? 'UNCERTAIN' : 'INTERPRETATION',
      model: 'template-chat',
      provider: 'template',
      promptVersion: CHAT_PROMPT_VERSION,
      retrievalSources: sources,
    };
  }

  if (/\b(summary|r[eé]sum|insight|th[eè]me|about|propos)\b/.test(q)) {
    return {
      content:
        evidence.insightSummary?.trim() ||
        `Track « ${evidence.trackTitle} » by ${evidence.artistName}. BPM ${fmtNum(evidence.bpm)}, energy ${fmtNum(evidence.meanEnergy != null ? evidence.meanEnergy * 100 : null, 0)}%, Nouchi hits ${evidence.nouchiTotal}.`,
      claimKind: 'INTERPRETATION',
      model: 'template-chat',
      provider: 'template',
      promptVersion: CHAT_PROMPT_VERSION,
      retrievalSources: sources,
    };
  }

  const bullets = [
    `Track: ${evidence.trackTitle} · ${evidence.artistName}`,
    `BPM: ${fmtNum(evidence.bpm)} · key: ${evidence.keyApproximate ?? 'n/a'}`,
    `Peak: ${fmtTime(evidence.peakStart)}–${fmtTime(evidence.peakEnd)}`,
    `Nouchi hits: ${evidence.nouchiTotal}`,
    `Flow mean WPS: ${fmtNum(evidence.meanWordsPerSecond)}`,
  ];

  return {
    content:
      `I can only answer from this analysis context. I do not have a confident match for that question (UNCERTAIN).\n` +
      `Available facts:\n- ${bullets.join('\n- ')}\n` +
      `Try asking about BPM, peak, Nouchi, flow, key, or a short summary.`,
    claimKind: 'UNCERTAIN',
    model: 'template-chat',
    provider: 'template',
    promptVersion: CHAT_PROMPT_VERSION,
    retrievalSources: sources,
  };
}

export function buildChatSystemPrompt(): string {
  return [
    'You answer questions ONLY about one music analysis.',
    'Use ONLY the provided evidence JSON. Do not invent lyrics, biography, or chart claims.',
    'If evidence is missing, say so and mark claimKind UNCERTAIN.',
    'Prefer FACT for measured audio/lexicon values, INTERPRETATION for heuristics, UNCERTAIN otherwise.',
    'Do not discuss other artists beyond the given track context.',
    'Respond as JSON: {"content": string, "claimKind": "FACT"|"INTERPRETATION"|"UNCERTAIN"}',
    `promptVersion=${CHAT_PROMPT_VERSION}`,
  ].join('\n');
}

export function parseLlmChatJson(
  raw: string,
  fallback: ChatAnswer,
  model: string,
): ChatAnswer {
  try {
    const parsed = JSON.parse(raw) as {
      content?: unknown;
      claimKind?: unknown;
    };
    const content =
      typeof parsed.content === 'string' && parsed.content.trim()
        ? parsed.content.trim()
        : fallback.content;
    const kind =
      parsed.claimKind === 'FACT' ||
      parsed.claimKind === 'INTERPRETATION' ||
      parsed.claimKind === 'UNCERTAIN'
        ? parsed.claimKind
        : fallback.claimKind;

    return {
      ...fallback,
      content,
      claimKind: kind,
      model,
      provider: 'openai-compatible',
      promptVersion: CHAT_PROMPT_VERSION,
    };
  } catch {
    return fallback;
  }
}
