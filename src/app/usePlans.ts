// The student's grades as App.tsx shows them: the main calculation, the saved
// scenarios, and whether they are loaded and saved. Signed-in users go through
// AccountStorage, guests through GuestStorage; the rest is the same for both.

import { useEffect, useRef, useState } from 'react';
import type { SemesterEntry } from '../domain/types';
import { failureToShow } from '../features/scenarios/scenarioFailures';
import type { ScenarioFailure } from '../features/scenarios/scenarioFailures';
import { putScenario, restoreScenario } from '../features/scenarios/scenarios';
import type { Scenario } from '../features/scenarios/scenarios';
import { AccountSaver } from '../persistence/accountSaver';
import { AccountStorage } from '../persistence/accountStorage';
import { GuestStorage } from '../persistence/guestStorage';
import type { SaveStatus } from '../persistence/saveQueue';
import { supabase } from '../persistence/supabaseClient';

type LoadState = 'loading' | 'ready' | 'failed';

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
  const [semesterEntries, setSemesterEntries] = useState<SemesterEntry[]>([]);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [scenarioFailures, setScenarioFailures] = useState<ScenarioFailure[]>([]);
  /** Null until the load has succeeded, so nothing can be saved before that. */
  const saver = useRef<AccountSaver | null>(null);

  // Clear during the render rather than in an effect, so one account's data is
  // never on screen under another account, not even for a moment.
  const [shownUserId, setShownUserId] = useState(userId);
  if (shownUserId !== userId) {
    setShownUserId(userId);
    setLoadState('loading');
    setSelectedBachelor('');
    setSemesterEntries([]);
    setScenarios([]);
    setSaveStatus('idle');
    setScenarioFailures([]);
  }

  // A retry keeps 'failed', and so the error message, until the answer arrives.
  useEffect(() => {
    const storage = userId ? new AccountStorage(supabase, userId) : new GuestStorage();
    const accountSaver = new AccountSaver(storage, {
      onStatusChange: setSaveStatus,
      onFailuresChange: setScenarioFailures,
      onDeleteFailed: (scenario) => setScenarios((list) => restoreScenario(list, scenario)),
    });
    let cancelled = false;

    // `load` never rejects: a failure arrives as `ok: false`.
    void storage.load().then((result) => {
      if (cancelled) return;
      // Stop without a saver, so nothing can be saved: a failed load must
      // not be taken for an empty account and overwrite what the user has.
      if (!result.ok) {
        console.error('Loading saved data failed:', result.error);
        setLoadState('failed');
        return;
      }
      saver.current = accountSaver;
      setSemesterEntries(result.data.entries);
      setSelectedBachelor(result.data.entries[0]?.bachelor ?? '');
      setScenarios(result.data.scenarios);
      setLoadState('ready');
    });

    return () => {
      cancelled = true;
      accountSaver.close();
      saver.current = null;
    };
  }, [userId, loadAttempt]);

  // "Saved" disappears by itself. An error stays until the next change.
  useEffect(() => {
    if (saveStatus !== 'saved') return;
    const timer = setTimeout(() => setSaveStatus('idle'), 2000);
    return () => clearTimeout(timer);
  }, [saveStatus]);

  /** Shows the new main calculation and saves it. */
  function editSemesterEntries(entries: SemesterEntry[]) {
    setSemesterEntries(entries);
    saver.current?.editMain(entries);
  }

  /** Adds the scenario, or replaces the one with the same id. */
  function saveScenario(scenario: Scenario) {
    setScenarios((list) => putScenario(list, scenario));
    saver.current?.saveScenario(scenario);
  }

  /** Removes the scenario at once. It comes back if the storage can't delete it. */
  function deleteScenario(scenario: Scenario) {
    setScenarios((list) => list.filter((s) => s.id !== scenario.id));
    saver.current?.deleteScenario(scenario);
  }

  const scenarioError = failureToShow(scenarioFailures);

  /** Sends the change behind `scenarioError` again. */
  function retryScenarioChange() {
    // The version on screen, which may be newer than the one that failed.
    const newest = scenarios.find((s) => s.id === scenarioError?.scenario.id);
    if (!newest) return;
    if (scenarioError?.action === 'delete') deleteScenario(newest);
    else saveScenario(newest);
  }

  /** Hides the message. An unsaved scenario still counts as unsaved in `saveNow`. */
  function dismissScenarioError() {
    if (scenarioError) saver.current?.dismissFailure(scenarioError.scenario.id);
  }

  /** Saves what is pending. Resolves to false when something could not be saved. */
  async function saveNow(): Promise<boolean> {
    // Without a saver nothing was loaded, so there is nothing to save.
    return saver.current ? saver.current.saveNow() : true;
  }

  /** Loads again after a failure. */
  function retryLoad() {
    setLoadAttempt((attempt) => attempt + 1);
  }

  return {
    selectedBachelor,
    setSelectedBachelor,
    semesterEntries,
    setSemesterEntries: editSemesterEntries,
    scenarios,
    saveScenario,
    deleteScenario,
    scenarioError,
    retryScenarioChange,
    dismissScenarioError,
    loadState,
    retryLoad,
    saveStatus,
    saveNow,
  };
}
