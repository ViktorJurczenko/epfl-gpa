import { describe, expect, it } from 'vitest';
import { fuzzyMatch, fuzzySearch } from '../../src/lib/fuzzyMatch';

describe('fuzzyMatch', () => {
  it('matches an empty or blank query with a zero score', () => {
    expect(fuzzyMatch('', 'Analysis')).toEqual({ score: 0, indices: [] });
    expect(fuzzyMatch('   ', 'Analysis')).toEqual({ score: 0, indices: [] });
  });

  it('scores a prefix substring highest, ignoring case', () => {
    // 100 + 50 (at index 0) - 0 * 0.5 - 8 (length of "analysis") * 0.05 = 149.6
    const result = fuzzyMatch('ANA', 'Analysis')!;
    expect(result.indices).toEqual([0, 1, 2]);
    expect(result.score).toBeCloseTo(149.6, 10); // float rounding after a few operations
  });

  it('gives a substring at a word start a smaller bonus', () => {
    // "linear algebra", "alg" at index 7, after a space:
    // 100 + 25 - 7 * 0.5 - 14 * 0.05 = 125 - 3.5 - 0.7 = 120.8
    const result = fuzzyMatch('alg', 'Linear algebra')!;
    expect(result.indices).toEqual([7, 8, 9]);
    expect(result.score).toBeCloseTo(120.8, 10);
  });

  it('gives a substring inside a word no bonus', () => {
    // "analysis", "lys" at index 3: 100 - 3 * 0.5 - 8 * 0.05 = 100 - 1.5 - 0.4 = 98.1
    expect(fuzzyMatch('lys', 'Analysis')!.score).toBeCloseTo(98.1, 10);
  });

  it('falls back to an in-order subsequence', () => {
    // "mechanical systems" (18 chars), query "mcs" (not a substring):
    // m at 0: consecutive run 1 -> 4 + 1 = 5, word start +3 -> 8
    // c at 2: gap -> +1 -> 9
    // s at 11 ("systems"): gap -> +1, word start +3 -> 13
    // spread (11 - 0) * 0.2 = 2.2, length 18 * 0.05 = 0.9: 13 - 2.2 - 0.9 = 9.9
    const result = fuzzyMatch('mcs', 'Mechanical Systems')!;
    expect(result.indices).toEqual([0, 2, 11]);
    expect(result.score).toBeCloseTo(9.9, 10);
  });

  it('returns null when the letters do not appear in order', () => {
    expect(fuzzyMatch('sm', 'Mechanical')).toBeNull();
    expect(fuzzyMatch('xyz', 'Analysis')).toBeNull();
  });
});

describe('fuzzySearch', () => {
  const label = (s: string) => s;

  it('returns the first items unranked for an empty query', () => {
    expect(fuzzySearch(' ', ['a', 'b', 'c'], label, 2)).toEqual([
      { item: 'a', indices: [], score: 0 },
      { item: 'b', indices: [], score: 0 },
    ]);
  });

  it('ranks a prefix above a word start, and an earlier word start first', () => {
    const items = ['Mechanical systems', 'Systems programming', 'Embedded systems'];
    // "Systems programming": 100 + 50 - 19 * 0.05 = 149.05 (prefix)
    // "Embedded systems": 100 + 25 - 9 * 0.5 - 16 * 0.05 = 119.7 (word start)
    // "Mechanical systems": 100 + 25 - 11 * 0.5 - 18 * 0.05 = 118.6
    expect(fuzzySearch('sys', items, label).map((m) => m.item)).toEqual([
      'Systems programming',
      'Embedded systems',
      'Mechanical systems',
    ]);
  });

  it('ranks any substring above any subsequence', () => {
    // "alg" is a substring of "Algebra" (>= 100) and only a subsequence of
    // "Analog circuit design" (a, l, then g), which scores far below 100.
    expect(fuzzySearch('alg', ['Analog circuit design', 'Algebra'], label)[0].item).toBe('Algebra');
  });

  it('keeps at most maxResults matches and drops non-matches', () => {
    const items = ['ab', 'abc', 'abcd', 'xyz'];
    const matches = fuzzySearch('ab', items, label, 2);
    // All three "ab..." are prefix matches; shorter labels lose less to the
    // length penalty, so "ab" then "abc".
    expect(matches.map((m) => m.item)).toEqual(['ab', 'abc']);
  });

  it('matches against the label of each item', () => {
    const items = [{ name: 'Physics' }, { name: 'Analysis' }];
    expect(fuzzySearch('phy', items, (i) => i.name).map((m) => m.item)).toEqual([
      { name: 'Physics' },
    ]);
  });
});
