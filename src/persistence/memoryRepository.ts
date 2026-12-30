// Keeps a guest's plan in memory: it is gone when the page is closed.

import { catchFailure } from './planRepository';
import type { PlanRepository, SavedPlan } from './planRepository';

/**
 * A repository starting from `initial`. Everything is copied on the way in and
 * out, so later changes by the caller never reach the saved data.
 */
export function createMemoryRepository(
  initial: SavedPlan = { entries: [], scenarios: [] },
): PlanRepository {
  let saved = structuredClone(initial);

  return {
    load: () => catchFailure(async () => ({ ok: true, data: structuredClone(saved) })),

    saveMain: (entries) =>
      catchFailure(async () => {
        saved = { ...saved, entries: structuredClone(entries) };
        return { ok: true, data: undefined };
      }),

    saveScenario: (scenario) =>
      catchFailure(async () => {
        const copy = structuredClone(scenario);
        const exists = saved.scenarios.some((s) => s.id === copy.id);
        const scenarios = exists
          ? saved.scenarios.map((s) => (s.id === copy.id ? copy : s))
          : [...saved.scenarios, copy];
        saved = { ...saved, scenarios };
        return { ok: true, data: undefined };
      }),

    deleteScenario: (id) =>
      catchFailure(async () => {
        saved = { ...saved, scenarios: saved.scenarios.filter((s) => s.id !== id) };
        return { ok: true, data: undefined };
      }),
  };
}
