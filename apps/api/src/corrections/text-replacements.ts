/** Remplacements de mots / expressions dans un texte. */

export type TextReplacement = {
  from: string;
  to: string;
  glossFr?: string | null;
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function tokenizeWords(text: string): string[] {
  return text
    .normalize('NFC')
    .split(/(\s+|[-'’])/u)
    .filter((token) => token.length > 0);
}

/**
 * Applique des remplacements dans tout le texte.
 * Expressions (avec espace) : remplacement littéral global.
 * Mots seuls : limites de mot Unicode.
 */
export function applyReplacementsGlobally(
  text: string,
  replacements: TextReplacement[],
): string {
  let output = text;
  // Longer phrases first to avoid partial overlaps
  const ordered = [...replacements]
    .filter((item) => item.from.trim().length > 0)
    .sort((a, b) => b.from.length - a.from.length);

  for (const item of ordered) {
    const from = item.from.trim();
    const to = item.to;
    if (!from || from === to) continue;

    if (/\s/.test(from)) {
      const pattern = new RegExp(escapeRegExp(from), 'gi');
      output = output.replace(pattern, to);
      continue;
    }

    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}_])${escapeRegExp(from)}(?![\\p{L}\\p{N}_])`,
      'giu',
    );
    output = output.replace(pattern, to);
  }

  return output;
}

/**
 * Détecte des substitutions mot-à-mot (alignement glouton) entre deux textes.
 */
export function detectWordReplacements(
  original: string,
  proposed: string,
): TextReplacement[] {
  const a = original
    .normalize('NFC')
    .toLowerCase()
    .match(/[\p{L}\p{N}']+/gu) ?? [];
  const b = proposed
    .normalize('NFC')
    .toLowerCase()
    .match(/[\p{L}\p{N}']+/gu) ?? [];

  if (a.length === 0 || b.length === 0) {
    return [];
  }

  // LCS lengths
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array.from({ length: n + 1 }, () => 0),
  );
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i]![j] = (dp[i + 1]![j + 1] ?? 0) + 1;
      } else {
        dp[i]![j] = Math.max(dp[i + 1]![j] ?? 0, dp[i]![j + 1] ?? 0);
      }
    }
  }

  const originalTokens =
    original.normalize('NFC').match(/[\p{L}\p{N}']+/gu) ?? [];
  const proposedTokens =
    proposed.normalize('NFC').match(/[\p{L}\p{N}']+/gu) ?? [];

  const pairs: TextReplacement[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }

    // Substitution when the following tokens realign
    const nextAligns =
      i + 1 < m &&
      j + 1 < n &&
      (a[i + 1] === b[j + 1] ||
        a[i] === b[j + 1] ||
        a[i + 1] === b[j]);

    if (
      nextAligns &&
      a[i] !== b[j] &&
      !(a[i] === b[j + 1]) &&
      !(a[i + 1] === b[j])
    ) {
      const from = originalTokens[i] ?? a[i]!;
      const to = proposedTokens[j] ?? b[j]!;
      if (from.toLowerCase() !== to.toLowerCase()) {
        pairs.push({ from, to });
      }
      i += 1;
      j += 1;
      continue;
    }

    if ((dp[i + 1]![j] ?? 0) >= (dp[i]![j + 1] ?? 0)) {
      i += 1;
    } else {
      j += 1;
    }
  }

  // Dedupe by lowercase from, keep first
  const seen = new Set<string>();
  const unique: TextReplacement[] = [];
  for (const pair of pairs) {
    const key = pair.from.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(pair);
  }
  return unique;
}

/** Répartit des phrases dans N créneaux temporels existants (texte seul). */
export function assignPhrasesToSlotCount(
  phrases: string[],
  slotCount: number,
): string[] {
  if (slotCount <= 0) return [];
  if (phrases.length === 0) {
    return Array.from({ length: slotCount }, () => '');
  }
  if (phrases.length === slotCount) {
    return phrases;
  }

  if (phrases.length < slotCount) {
    const result = [...phrases];
    while (result.length < slotCount) {
      result.push('');
    }
    return result;
  }

  const result = Array.from({ length: slotCount }, () => '');
  const total = phrases.reduce((sum, phrase) => sum + Math.max(phrase.length, 1), 0);
  let slot = 0;
  let consumed = 0;

  for (const phrase of phrases) {
    const nextBoundary = ((slot + 1) / slotCount) * total;
    if (
      slot < slotCount - 1 &&
      consumed >= nextBoundary &&
      result[slot]!.length > 0
    ) {
      slot += 1;
    }
    result[slot] = result[slot]
      ? `${result[slot]} ${phrase}`.trim()
      : phrase;
    consumed += Math.max(phrase.length, 1);
  }

  return result;
}
