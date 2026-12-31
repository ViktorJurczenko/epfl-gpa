import { describe, expect, it } from 'vitest';
import {
  failureToShow,
  hideFailures,
  recordResult,
  unresolvedFailures,
} from '../../../src/features/scenarios/scenarioFailures';
import type {
  ScenarioChange,
  ScenarioFailure,
} from '../../../src/features/scenarios/scenarioFailures';

function change(action: 'save' | 'delete', id: string, name = id): ScenarioChange {
  return { action, scenario: { id, name, bachelor: '', semesterEntries: [], createdAt: 1 } };
}

function failed(action: 'save' | 'delete', id: string, hidden = false): ScenarioFailure {
  return { ...change(action, id), hidden };
}

describe('recordResult', () => {
  // One slot for the last error used to lose the first failure here, and
  // sign-out then dropped scenario 1 without asking.
  it('keeps a failure when another scenario is saved', () => {
    expect(recordResult([failed('save', '1')], change('save', '2'), true)).toEqual([
      failed('save', '1'),
    ]);
  });

  it('adds a failure after the others, without changing the input', () => {
    const list = [failed('save', '1')];
    expect(recordResult(list, change('save', '2'), false)).toEqual([
      failed('save', '1'),
      failed('save', '2'),
    ]);
    expect(list).toEqual([failed('save', '1')]);
  });

  it.each(['save', 'delete'] as const)(
    'forgets every failure of a scenario once a %s of it succeeds',
    (action) => {
      const list = [failed('save', '1', true), failed('save', '2'), failed('delete', '1')];
      expect(recordResult(list, change(action, '1'), true)).toEqual([failed('save', '2')]);
    },
  );

  it('shows the newer version again when a retry fails', () => {
    const newer = change('save', '1', 'Renamed');
    expect(recordResult([failed('save', '1', true)], newer, false)).toEqual([
      { ...newer, hidden: false },
    ]);
  });

  it('still counts a scenario as unsaved when deleting it fails too', () => {
    const list = recordResult([failed('save', '1', true)], change('delete', '1'), false);
    expect(list).toEqual([failed('save', '1', true), failed('delete', '1')]);
  });

  it('replaces a failed deletion by a later failed save', () => {
    expect(recordResult([failed('delete', '1')], change('save', '1'), false)).toEqual([
      failed('save', '1'),
    ]);
  });
});

describe('failureToShow', () => {
  it('shows the latest failure, then the one before it once that is hidden', () => {
    const list = [failed('save', '1'), failed('save', '2')];
    expect(failureToShow(list)).toEqual(failed('save', '2'));
    expect(failureToShow(hideFailures(list, '2'))).toEqual(failed('save', '1'));
  });

  it('shows nothing when there is no visible failure', () => {
    expect(failureToShow([])).toBeNull();
    expect(failureToShow([failed('save', '1', true)])).toBeNull();
  });
});

describe('unresolvedFailures', () => {
  it('still has a save whose message was dismissed, and shows it again', () => {
    const dismissed = hideFailures([failed('save', '1')], '1');
    expect(unresolvedFailures(dismissed)).toEqual([failed('save', '1')]);
  });

  it('has a failed deletion until it is dismissed', () => {
    const list = [failed('delete', '1')];
    expect(unresolvedFailures(list)).toEqual(list);
    expect(unresolvedFailures(hideFailures(list, '1'))).toEqual([]);
  });
});
