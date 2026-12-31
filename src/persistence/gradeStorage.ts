// How the app loads and saves a student's grades (main calculation and
// scenarios). Two classes implement it: AccountStorage for signed-in users,
// GuestStorage for guests. The app only relies on what is declared here, so it
// works the same with both.

import type { SemesterEntry } from '../domain/types';
import type { Scenario } from '../features/scenarios/scenarios';

/** A failure carries no data, so it can't be mistaken for an empty account. */
export type Result<T> = { ok: true; data: T } | { ok: false; error: unknown };

export interface SavedGrades {
  entries: SemesterEntry[];
  scenarios: Scenario[];
}

/** No method throws, rejects or changes its input: every failure is `ok: false`. */
export interface GradeStorage {
  load(): Promise<Result<SavedGrades>>;
  /**
   * Replaces the whole main calculation, so an empty list erases it. Wait for
   * one save to finish before starting the next: two at once can mix their rows.
   */
  saveMain(entries: SemesterEntry[]): Promise<Result<void>>;
  /** Creates the scenario, or overwrites the saved one with the same id. */
  saveScenario(scenario: Scenario): Promise<Result<void>>;
  /** Succeeds too when no scenario has this id. */
  deleteScenario(id: string): Promise<Result<void>>;
}

/** Runs a storage operation, turning an exception into `ok: false`. */
export async function catchFailure<T>(operation: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await operation();
  } catch (error) {
    return { ok: false, error };
  }
}
