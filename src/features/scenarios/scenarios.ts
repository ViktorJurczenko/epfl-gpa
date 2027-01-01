import type { SemesterEntry } from '../../domain/types';

// A saved snapshot of a calculation: which Bachelor, which semesters/courses/
// grades, and the name it was saved under. Stored in the Supabase `scenarios`
// table for signed-in users, in memory only for guests.
export interface Scenario {
  id: string;
  name: string;
  bachelor: string;
  semesterEntries: SemesterEntry[];
  createdAt: number;
}

// Generates a unique id for a scenario. Must be a valid UUID -- the
// Supabase `scenarios.id` column is typed `uuid`, and a non-UUID string
// (the previous Date.now()-based scheme) makes every insert/update to that
// table fail with "invalid input syntax for type uuid", silently for guests
// (who never hit the DB) but breaking persistence for signed-in users.
// crypto.randomUUID() is available in all supported browsers in a secure
// context (https or localhost), so no extra dependency is needed.
export function createScenarioId(): string {
  return crypto.randomUUID();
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

/** A new list with `scenario` in place of the one with the same id, or added last. */
export function putScenario(scenarios: Scenario[], scenario: Scenario): Scenario[] {
  const exists = scenarios.some((s) => s.id === scenario.id);
  if (!exists) return [...scenarios, scenario];
  return scenarios.map((s) => (s.id === scenario.id ? scenario : s));
}

/** A new list with a removed scenario back in its place, oldest first. */
export function restoreScenario(scenarios: Scenario[], removed: Scenario): Scenario[] {
  return [...scenarios, removed].sort((a, b) => a.createdAt - b.createdAt);
}

/** Build a new Scenario with id and createdAt already filled in. */
export function createScenario(
  name: string,
  bachelor: string,
  semesterEntries: SemesterEntry[],
): Scenario {
  return {
    id: createScenarioId(),
    name,
    bachelor,
    semesterEntries,
    createdAt: Date.now(),
  };
}
