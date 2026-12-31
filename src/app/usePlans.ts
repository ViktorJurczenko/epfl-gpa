// The student's grades as App.tsx shows them: the main calculation, the saved
// scenarios, and whether they are loaded and saved. Signed-in users go through
// AccountStorage, guests through GuestStorage; the rest is the same for both.

import { useEffect, useRef, useState } from 'react';
import type { SemesterEntry } from '../domain/types';
import {
  failureToShow,
  hideFailures,
  recordResult,
  unresolvedFailures,
} from '../features/scenarios/scenarioFailures';
import type { ScenarioChange, ScenarioFailure } from '../features/scenarios/scenarioFailures';
import { putScenario, restoreScenario } from '../features/scenarios/scenarios';
import type { Scenario } from '../features/scenarios/scenarios';
import { AccountStorage } from '../persistence/accountStorage';
import type { GradeStorage } from '../persistence/gradeStorage';
import { GuestStorage } from '../persistence/guestStorage';
import { SaveQueue } from '../persistence/saveQueue';
import type { SaveStatus } from '../persistence/saveQueue';
import { supabase } from '../persistence/supabaseClient';

type LoadState = 'loading' | 'ready' | 'failed';

/** What is needed to save for one account. It exists only once the load succeeded. */
interface Connection {
  storage: GradeStorage;
  queue: SaveQueue;
  /** Resolves once every scenario change so far was sent. It never rejects. */
  scenarioWrites: Promise<void>;
  /** Kept here as well as in the state, so that saveNow reads the newest list. */
  scenarioFailures: ScenarioFailure[];
}

/**
 * Loads the grades of `userId` (null for a guest) and saves every change.
 * When `userId` changes, everything is cleared and loaded again.
 *
 * Show the calculator only when `loadState` is 'ready': changes made before
 * that are not saved.
 */
export function usePlans(userId: string | null) {
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedBachelor, setSelectedBachelor] = useState('');
  const [semesterEntries, setEntries] = useState<SemesterEntry[]>([]);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [scenarioFailures, setScenarioFailures] = useState<ScenarioFailure[]>([]);
  const connection = useRef<Connection | null>(null);

  // Clear during the render rather than in an effect, so one account's data is
  // never on screen under another account, not even for a moment.
  const [shownUserId, setShownUserId] = useState(userId);
  if (shownUserId !== userId) {
    setShownUserId(userId);
    setLoadState('loading');
    setSelectedBachelor('');
    setEntries([]);
    setScenarios([]);
    setSaveStatus('idle');
    setScenarioFailures([]);
  }

  // A retry keeps 'failed', and so the error message, until the answer arrives.
  useEffect(() => {
    const storage = userId ? new AccountStorage(supabase, userId) : new GuestStorage();
    const queue = new SaveQueue(storage, setSaveStatus);
    let cancelled = false;

    storage.load().then((result) => {
      if (cancelled) return;
      // Stop without a connection, so nothing can be saved: a failed load must
      // not be taken for an empty account and overwrite what the user has.
      if (!result.ok) {
        console.error('Loading saved data failed:', result.error);
        setLoadState('failed');
        return;
      }
      connection.current = {
        storage,
        queue,
        scenarioWrites: Promise.resolve(),
        scenarioFailures: [],
      };
      setEntries(result.data.entries);
      setSelectedBachelor(result.data.entries[0]?.bachelor ?? '');
      setScenarios(result.data.scenarios);
      setLoadState('ready');
    });

    return () => {
      cancelled = true;
      queue.close();
      connection.current = null;
    };
  }, [userId, loadAttempt]);

  // "Saved" disappears by itself. An error stays until the next change.
  useEffect(() => {
    if (saveStatus !== 'saved') return;
    const timer = setTimeout(() => setSaveStatus('idle'), 2000);
    return () => clearTimeout(timer);
  }, [saveStatus]);

  const setSemesterEntries = (entries: SemesterEntry[]) => {
    setEntries(entries);
    connection.current?.queue.edit(entries);
  };

  const updateFailures = (current: Connection, failures: ScenarioFailure[]) => {
    current.scenarioFailures = failures;
    setScenarioFailures(failures);
  };

  const sendScenario = async (current: Connection, { action, scenario }: ScenarioChange) => {
    // The account changed while this change was waiting for its turn.
    if (connection.current !== current) return;
    const result =
      action === 'save'
        ? await current.storage.saveScenario(scenario)
        : await current.storage.deleteScenario(scenario.id);
    if (connection.current !== current) return;

    updateFailures(
      current,
      recordResult(current.scenarioFailures, { action, scenario }, result.ok),
    );
    if (result.ok) return;
    console.error(`Scenario ${action} failed:`, result.error);
    // The storage still has it. A failed save stays on screen, to be retried.
    if (action === 'delete') setScenarios((list) => restoreScenario(list, scenario));
  };

  // Scenario changes are sent one after the other. Side by side, a save could
  // arrive after the deletion that followed it, and bring the scenario back.
  const queueScenario = (change: ScenarioChange) => {
    const current = connection.current;
    if (!current) return;
    updateFailures(current, hideFailures(current.scenarioFailures, change.scenario.id));
    current.scenarioWrites = current.scenarioWrites.then(() => sendScenario(current, change));
  };

  /** Adds the scenario, or replaces the one with the same id. */
  const saveScenario = (scenario: Scenario) => {
    setScenarios((list) => putScenario(list, scenario));
    queueScenario({ action: 'save', scenario });
  };

  const deleteScenario = (scenario: Scenario) => {
    setScenarios((list) => list.filter((s) => s.id !== scenario.id));
    queueScenario({ action: 'delete', scenario });
  };

  const scenarioError = failureToShow(scenarioFailures);

  const retryScenarioChange = () => {
    // The version on screen, which may be newer than the one that failed.
    const newest = scenarios.find((s) => s.id === scenarioError?.scenario.id);
    if (!newest) return;
    if (scenarioError?.action === 'delete') deleteScenario(newest);
    else saveScenario(newest);
  };

  /** Hides the message. An unsaved scenario still counts as unsaved in `saveNow`. */
  const dismissScenarioError = () => {
    const current = connection.current;
    if (!current || !scenarioError) return;
    updateFailures(current, hideFailures(current.scenarioFailures, scenarioError.scenario.id));
  };

  /**
   * Saves the pending edit at once and waits for the scenario changes on their way.
   *
   * @returns false when something could not be saved. Dismissed messages about
   * unsaved scenarios are then shown again.
   */
  const saveNow = async (): Promise<boolean> => {
    const current = connection.current;
    if (!current) return true;
    const mainSaved = await current.queue.saveNow();
    await current.scenarioWrites;
    // Signed out from another tab meanwhile: there is nothing left to save here.
    if (connection.current !== current) return true;

    const unresolved = unresolvedFailures(current.scenarioFailures);
    updateFailures(current, unresolved);
    return mainSaved && unresolved.length === 0;
  };

  return {
    selectedBachelor,
    setSelectedBachelor,
    semesterEntries,
    setSemesterEntries,
    scenarios,
    saveScenario,
    deleteScenario,
    scenarioError,
    retryScenarioChange,
    dismissScenarioError,
    loadState,
    retryLoad: () => setLoadAttempt((attempt) => attempt + 1),
    saveStatus,
    saveNow,
  };
}
