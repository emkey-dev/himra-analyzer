export type RetrievalSourceKind =
  | 'nouchi_lexicon'
  | 'prior_insight'
  | 'transcript_hit';

export interface RetrievalChunk {
  id: string;
  source: RetrievalSourceKind;
  title: string;
  text: string;
  score: number;
}

export interface RetrievableDocument {
  id: string;
  source: RetrievalSourceKind;
  title: string;
  text: string;
  tokens: string[];
}

const TOKEN_RE = /[\p{L}\p{N}']+/gu;

export function tokenizeQuery(text: string): string[] {
  const matches = text.toLowerCase().match(TOKEN_RE) ?? [];
  return [...new Set(matches.filter((token) => token.length > 1))];
}

/** Simple lexical overlap scorer (light RAG without embeddings). */
export function scoreDocument(
  queryTokens: string[],
  documentTokens: string[],
): number {
  if (queryTokens.length === 0 || documentTokens.length === 0) return 0;
  const docSet = new Set(documentTokens);
  let hits = 0;
  for (const token of queryTokens) {
    if (docSet.has(token)) hits += 1;
  }
  if (hits === 0) return 0;
  return hits / Math.sqrt(queryTokens.length * documentTokens.length);
}

export function retrieveTopChunks(
  queryText: string,
  documents: RetrievableDocument[],
  limit = 6,
): RetrievalChunk[] {
  const queryTokens = tokenizeQuery(queryText);
  return documents
    .map((document) => ({
      id: document.id,
      source: document.source,
      title: document.title,
      text: document.text,
      score: Number(
        scoreDocument(queryTokens, document.tokens).toFixed(4),
      ),
    }))
    .filter((chunk) => chunk.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
