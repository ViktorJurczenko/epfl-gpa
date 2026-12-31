// Remembers which scenario changes didn't reach the storage, so none is
// forgotten when another change succeeds. usePlans.ts keeps the list, ScenarioList.tsx
// shows one message at a time from it. Every function returns a new list.

import type { Scenario } from './scenarios';

export interface ScenarioChange {
  action: 'save' | 'delete';
  scenario: Scenario;
}

/** A change that failed, oldest first in the list. */
export interface ScenarioFailure extends ScenarioChange {
  /** The message was dismissed, or the scenario is being sent again. */
  hidden: boolean;
}

/** The list after `change` was sent, with `ok` telling whether it succeeded. */
export function recordResult(
  failures: ScenarioFailure[],
  change: ScenarioChange,
  ok: boolean,
): ScenarioFailure[] {
  const id = change.scenario.id;
  // After a success, saved or deleted, no earlier failure of it matters.
  if (ok) return failures.filter((f) => f.scenario.id !== id);

  // A failed deletion doesn't make an unsaved scenario saved, so that failure
  // stays. Any other earlier failure is replaced by this newer one.
  const kept = failures.filter(
    (f) => f.scenario.id !== id || (change.action === 'delete' && f.action === 'save'),
  );
  return [...kept, { ...change, hidden: false }];
}

/** Hides the messages about one scenario. It doesn't make the scenario saved. */
export function hideFailures(failures: ScenarioFailure[], scenarioId: string): ScenarioFailure[] {
  return failures.map((f) => (f.scenario.id === scenarioId ? { ...f, hidden: true } : f));
}

/** The failure to show: the latest one that isn't hidden, or null. */
export function failureToShow(failures: ScenarioFailure[]): ScenarioFailure | null {
  return failures.filter((f) => !f.hidden).at(-1) ?? null;
}

/**
 * The failures to ask about before signing out, all visible again. A dismissed
 * deletion is left out: the scenario is still stored, so nothing would be lost.
 */
export function unresolvedFailures(failures: ScenarioFailure[]): ScenarioFailure[] {
  return failures
    .filter((f) => f.action === 'save' || !f.hidden)
    .map((f) => ({ ...f, hidden: false }));
}
