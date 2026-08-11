/**
 * Découpe un texte de paroles en phrases / lignes affichables.
 */
export function splitLyricsIntoPhrases(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  const byNewline = normalized
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (byNewline.length > 1) {
    return byNewline;
  }

  const bySentence = normalized
    .split(/(?<=[.!?…])\s+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (bySentence.length > 1) {
    return bySentence;
  }

  const byClause = normalized
    .split(/\s*[;—–]\s+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (byClause.length > 1) {
    return byClause;
  }

  const words = normalized.split(/\s+/).filter(Boolean);
  if (words.length <= 12) {
    return [normalized];
  }

  const phrases: string[] = [];
  const chunk = 10;
  for (let i = 0; i < words.length; i += chunk) {
    phrases.push(words.slice(i, i + chunk).join(' '));
  }
  return phrases;
}

export function formatLyricsFullText(text: string): string {
  return splitLyricsIntoPhrases(text).join('\n');
}
