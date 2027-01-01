// Lightweight, dependency-free fuzzy matching used by AutoCompleteField.
//
// Strategy:
//  1. Prefer an exact substring match (cheap, predictable, scores highest).
//  2. Fall back to an in-order subsequence match (classic "fuzzy finder"
//     behaviour: typing "mhsc" can still find "Mechanical Systems").
//  3. Score matches so that earlier, contiguous, word-boundary-aligned
//     matches rank above scattered ones, and shorter labels edge out
//     longer ones when both match equally well.

export interface FuzzyMatchResult {
  score: number;
  /** Indices into the (original-cased) text that were matched, for highlighting. */
  indices: number[];
}

export function fuzzyMatch(query: string, text: string): FuzzyMatchResult | null {
  const q = query.trim().toLowerCase();
  const t = text.toLowerCase();

  if (q.length === 0) {
    return { score: 0, indices: [] };
  }

  // 1) Exact substring match.
  const substringIndex = t.indexOf(q);
  if (substringIndex !== -1) {
    const indices = Array.from({ length: q.length }, (_, i) => substringIndex + i);
    let score = 100;
    if (substringIndex === 0) score += 50;
    else if (t[substringIndex - 1] === ' ') score += 25;
    score -= substringIndex * 0.5;
    score -= t.length * 0.05;
    return { score, indices };
  }

  // 2) In-order fuzzy subsequence match.
  const indices: number[] = [];
  let tIndex = 0;
  let consecutiveRun = 0;
  let score = 0;

  for (const ch of q) {
    const foundAt = t.indexOf(ch, tIndex);
    if (foundAt === -1) {
      return null;
    }
    if (foundAt === tIndex) {
      consecutiveRun += 1;
      score += 4 + consecutiveRun;
    } else {
      consecutiveRun = 0;
      score += 1;
    }
    if (foundAt === 0 || t[foundAt - 1] === ' ') {
      score += 3;
    }
    indices.push(foundAt);
    tIndex = foundAt + 1;
  }

  // Never empty here: the query has at least one letter, and each one was found.
  score -= (indices.at(-1)! - indices[0]) * 0.2;
  score -= t.length * 0.05;

  return { score, indices };
}

export interface FuzzySearchMatch<T> {
  item: T;
  indices: number[];
  score: number;
}

export function fuzzySearch<T>(
  query: string,
  items: T[],
  getLabel: (item: T) => string,
  maxResults = 8,
): FuzzySearchMatch<T>[] {
  if (query.trim().length === 0) {
    return items.slice(0, maxResults).map((item) => ({ item, indices: [], score: 0 }));
  }

  const matches: FuzzySearchMatch<T>[] = [];
  for (const item of items) {
    const result = fuzzyMatch(query, getLabel(item));
    if (result) matches.push({ item, indices: result.indices, score: result.score });
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, maxResults);
}
