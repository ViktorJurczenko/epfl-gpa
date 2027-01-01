import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createScenario,
  createScenarioId,
  nextDefaultScenarioName,
  putScenario,
  restoreScenario,
} from '../../../src/features/scenarios/scenarios';
import type { Scenario } from '../../../src/features/scenarios/scenarios';
import type { SemesterEntry } from '../../../src/domain/types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('nextDefaultScenarioName', () => {
  it('starts at Scenario 1', () => {
    expect(nextDefaultScenarioName([])).toBe('Scenario 1');
  });

  it('takes the next number after the existing ones', () => {
    expect(nextDefaultScenarioName(['Scenario 1', 'Scenario 2'])).toBe('Scenario 3');
  });

  it('reuses the smallest number freed by a deletion', () => {
    // "Scenario 1" was deleted: counting the 2 left would give a duplicate 3.
    expect(nextDefaultScenarioName(['Scenario 2', 'Scenario 3'])).toBe('Scenario 1');
    expect(nextDefaultScenarioName(['Scenario 1', 'Scenario 3'])).toBe('Scenario 2');
  });

  it('ignores names that are not default names', () => {
    expect(nextDefaultScenarioName(['Plan B', 'scenario 1', 'Scenario 1 copy'])).toBe('Scenario 1');
  });
});

describe('createScenarioId', () => {
  it('returns a UUID, as the uuid column of scenarios requires', () => {
    expect(createScenarioId()).toMatch(UUID_RE);
  });
});

describe('createScenario', () => {
  it('fills in the id and the creation time', () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue('11111111-2222-3333-4444-555555555555');
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T10:00:00Z'));
    const entries: SemesterEntry[] = [{ bachelor: 'Physics', semester: 'BA1', courses: [] }];

    expect(createScenario('Plan B', 'Physics', entries)).toEqual({
      id: '11111111-2222-3333-4444-555555555555',
      name: 'Plan B',
      bachelor: 'Physics',
      semesterEntries: entries,
      createdAt: Date.parse('2026-12-04T10:00:00Z'),
    });
  });

  it('gives each scenario its own id', () => {
    expect(createScenario('A', 'Physics', []).id).not.toBe(createScenario('B', 'Physics', []).id);
  });
});

function scenario(id: string, createdAt: number, name = id): Scenario {
  return { id, name, bachelor: 'Physics', semesterEntries: [], createdAt };
}

describe('putScenario', () => {
  it('adds a new scenario last', () => {
    const list = [scenario('a', 1)];
    expect(putScenario(list, scenario('b', 2))).toEqual([scenario('a', 1), scenario('b', 2)]);
    expect(list).toEqual([scenario('a', 1)]); // the input was not changed in place
  });

  it('replaces the scenario with the same id, at the same place', () => {
    const list = [scenario('a', 1), scenario('b', 2)];
    const before = structuredClone(list);
    expect(putScenario(list, scenario('a', 1, 'Renamed'))).toEqual([
      scenario('a', 1, 'Renamed'),
      scenario('b', 2),
    ]);
    expect(list).toEqual(before);
  });
});

describe('restoreScenario', () => {
  it('puts a removed scenario back between the older and the newer ones', () => {
    const list = [scenario('a', 1), scenario('c', 3)];
    const before = structuredClone(list);
    expect(restoreScenario(list, scenario('b', 2)).map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect(list).toEqual(before);
  });
});
