import type { SemesterEntry } from './types';

// A saved snapshot of a calculation: which Bachelor, which semesters/courses/
// grades, and the name it was saved under. Kept in memory only for now (no
// localStorage or back end) — persistence is planned for when accounts are
// introduced, not before.
export interface Scenario {
  id: string;
  name: string;
  bachelor: string;
  semesterEntries: SemesterEntry[];
  createdAt: number;
}

// Generates a unique-enough id without pulling in a uuid dependency.
export function createScenarioId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// Default name for a newly saved scenario: "Scenario 1", "Scenario 2", ...
// Picks the smallest unused number rather than counting existing scenarios,
// so deleting "Scenario 1" and saving a new one doesn't produce a duplicate.
export function nextDefaultScenarioName(existingNames: string[]): string {
  const used = new Set(existingNames);
  let n = 1;
  while (used.has(`Scenario ${n}`)) n++;
  return `Scenario ${n}`;
}

/** Build a new Scenario with id and createdAt already filled in. */
export function createScenario(
  name: string,
  bachelor: string,
  semesterEntries: import('./types').SemesterEntry[],
): Scenario {
  return {
    id: createScenarioId(),
    name,
    bachelor,
    semesterEntries,
    createdAt: Date.now(),
  };
}
