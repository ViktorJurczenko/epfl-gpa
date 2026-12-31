// Saves everything one account changes: the main calculation, through a
// SaveQueue, and the scenarios, one after the other. usePlans.ts creates one per
// account and shows what it reports.

import type { SemesterEntry } from '../domain/types';
import {
  hideFailures,
  recordResult,
  unresolvedFailures,
} from '../features/scenarios/scenarioFailures';
import type { ScenarioChange, ScenarioFailure } from '../features/scenarios/scenarioFailures';
import type { Scenario } from '../features/scenarios/scenarios';
import type { GradeStorage } from './gradeStorage';
import { SaveQueue } from './saveQueue';
import type { SaveStatus } from './saveQueue';

/** How the saver tells the screen what happened. None is called after `close`. */
export interface SaverEvents {
  /** The main calculation's status. Scenarios only report failures. */
  onStatusChange: (status: SaveStatus) => void;
  /** Receives the whole new list, not only the latest failure. */
  onFailuresChange: (failures: ScenarioFailure[]) => void;
  /** The storage still has this scenario, so it belongs back in the list. */
  onDeleteFailed: (scenario: Scenario) => void;
}

/**
 * Saves the changes of one account, or of one guest.
 *
 * Create it with that account's storage, and use it only once the load has
 * succeeded: saving over an account that failed to load would erase its grades.
 * When the account changes, close it and create another.
 */
export class AccountSaver {
  private readonly storage: GradeStorage;
  private readonly events: SaverEvents;
  private readonly mainQueue: SaveQueue;
  /** Resolves once every scenario change so far was sent. It never rejects. */
  private scenarioWrites: Promise<void> = Promise.resolve();
  private failures: ScenarioFailure[] = [];
  private closed = false;

  constructor(storage: GradeStorage, events: SaverEvents) {
    this.storage = storage;
    this.events = events;
    this.mainQueue = new SaveQueue(storage, events.onStatusChange);
  }

  /** Saves the main calculation shortly after the last edit. */
  editMain(entries: SemesterEntry[]): void {
    this.mainQueue.edit(entries);
  }

  /** Creates the scenario, or overwrites the saved one with the same id. */
  saveScenario(scenario: Scenario): void {
    this.queueScenario({ action: 'save', scenario });
  }

  /** Takes the whole scenario, to give it back if the deletion fails. */
  deleteScenario(scenario: Scenario): void {
    this.queueScenario({ action: 'delete', scenario });
  }

  /** Hides the messages about a scenario. If unsaved, it still counts as such in `saveNow`. */
  dismissFailure(scenarioId: string): void {
    if (this.closed) return;
    this.updateFailures(hideFailures(this.failures, scenarioId));
  }

  /**
   * Saves the pending edit at once and waits for the scenario changes on their way.
   *
   * @returns false when something could not be saved. Dismissed messages about
   * unsaved scenarios are then shown again. True once closed, since nothing is
   * left to save here.
   */
  async saveNow(): Promise<boolean> {
    const mainSaved = await this.mainQueue.saveNow();
    await this.scenarioWrites;
    if (this.closed) return true;

    const unresolved = unresolvedFailures(this.failures);
    this.updateFailures(unresolved);
    return mainSaved && unresolved.length === 0;
  }

  /**
   * Drops the changes not sent yet and ignores later ones. A request on its way
   * can't be stopped, but its result is no longer reported.
   */
  close(): void {
    this.closed = true;
    this.mainQueue.close();
  }

  /**
   * Sends scenario changes one after the other. Side by side, a save could
   * arrive after the deletion that followed it, and bring the scenario back.
   */
  private queueScenario(change: ScenarioChange): void {
    if (this.closed) return;
    this.updateFailures(hideFailures(this.failures, change.scenario.id));
    this.scenarioWrites = this.scenarioWrites.then(() => this.sendScenario(change));
  }

  private async sendScenario(change: ScenarioChange): Promise<void> {
    // Closed while this change was waiting for its turn: don't send it.
    if (this.closed) return;
    const { action, scenario } = change;
    const result =
      action === 'save'
        ? await this.storage.saveScenario(scenario)
        : await this.storage.deleteScenario(scenario.id);
    // Closed during the request: the screen may now show another account.
    if (this.closed) return;

    this.updateFailures(recordResult(this.failures, change, result.ok));
    if (result.ok) return;
    console.error(`Scenario ${action} failed:`, result.error);
    if (action === 'delete') this.events.onDeleteFailed(scenario);
  }

  private updateFailures(failures: ScenarioFailure[]): void {
    this.failures = failures;
    this.events.onFailuresChange(failures);
  }
}
