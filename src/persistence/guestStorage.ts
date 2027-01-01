import type { SemesterEntry } from '../domain/types';
import type { Scenario } from '../features/scenarios/scenarios';
import { catchFailure } from './gradeStorage';
import type { GradeStorage, Result, SavedGrades } from './gradeStorage';

/**
 * Storage for guests, who use the app without signing in. Their grades stay in
 * this object, so they are gone when the page is closed. Signed-in users have
 * AccountStorage.
 *
 * Everything is copied on the way in and out, so later changes by the caller
 * never reach the saved data.
 */
export class GuestStorage implements GradeStorage {
  private saved: SavedGrades;

  constructor(initial?: SavedGrades) {
    this.saved = structuredClone(initial ?? { entries: [], scenarios: [] });
  }

  async load(): Promise<Result<SavedGrades>> {
    return catchFailure(async () => ({ ok: true, data: structuredClone(this.saved) }));
  }

  async saveMain(entries: SemesterEntry[]): Promise<Result<void>> {
    return catchFailure(async () => {
      this.saved = { ...this.saved, entries: structuredClone(entries) };
      return { ok: true, data: undefined };
    });
  }

  async saveScenario(scenario: Scenario): Promise<Result<void>> {
    return catchFailure(async () => {
      const copy = structuredClone(scenario);
      const exists = this.saved.scenarios.some((s) => s.id === copy.id);
      const scenarios = exists
        ? this.saved.scenarios.map((s) => (s.id === copy.id ? copy : s))
        : [...this.saved.scenarios, copy];
      this.saved = { ...this.saved, scenarios };
      return { ok: true, data: undefined };
    });
  }

  async deleteScenario(id: string): Promise<Result<void>> {
    return catchFailure(async () => {
      const scenarios = this.saved.scenarios.filter((s) => s.id !== id);
      this.saved = { ...this.saved, scenarios };
      return { ok: true, data: undefined };
    });
  }
}
