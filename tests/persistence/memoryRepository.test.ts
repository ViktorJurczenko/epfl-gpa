import { describe, expect, it } from 'vitest';
import { createMemoryRepository } from '../../src/persistence/memoryRepository';
import type { SavedPlan } from '../../src/persistence/planRepository';
import type { SemesterEntry } from '../../src/domain/types';
import type { Scenario } from '../../src/features/scenarios/scenarios';

function semester(name: string, grade = 5): SemesterEntry {
  const courses = [{ name: 'Analysis I', credits: 6, grade, disabled: false }];
  return { bachelor: 'Physics', semester: name, courses };
}

function scenario(id: string, name: string): Scenario {
  return { id, name, bachelor: 'Physics', semesterEntries: [semester('BA1')], createdAt: 1000 };
}

describe('createMemoryRepository', () => {
  it('starts empty without initial data', async () => {
    expect(await createMemoryRepository().load()).toEqual({
      ok: true,
      data: { entries: [], scenarios: [] },
    });
  });

  it('replaces the main calculation and keeps the scenarios', async () => {
    const scenarios = [scenario('a', 'Plan A')];
    const repository = createMemoryRepository({ entries: [semester('BA1')], scenarios });

    expect(await repository.saveMain([semester('BA2')])).toEqual({ ok: true, data: undefined });

    expect(await repository.load()).toEqual({
      ok: true,
      data: { entries: [semester('BA2')], scenarios },
    });
  });

  it('adds a new scenario last and overwrites an existing one in place', async () => {
    const repository = createMemoryRepository();
    await repository.saveScenario(scenario('a', 'Plan A'));
    await repository.saveScenario(scenario('b', 'Plan B'));
    await repository.saveScenario(scenario('a', 'Renamed'));

    expect(await repository.load()).toEqual({
      ok: true,
      data: { entries: [], scenarios: [scenario('a', 'Renamed'), scenario('b', 'Plan B')] },
    });
  });

  it('deletes only the scenario with the given id', async () => {
    const repository = createMemoryRepository({
      entries: [semester('BA1')],
      scenarios: [scenario('a', 'Plan A'), scenario('b', 'Plan B')],
    });

    await repository.deleteScenario('a');

    expect(await repository.load()).toEqual({
      ok: true,
      data: { entries: [semester('BA1')], scenarios: [scenario('b', 'Plan B')] },
    });
  });

  it('is not affected when the caller changes what it passed in or got back', async () => {
    const initial: SavedPlan = { entries: [semester('BA1')], scenarios: [scenario('a', 'Plan A')] };
    const repository = createMemoryRepository(initial);
    initial.scenarios[0].name = 'Changed';

    const entries = [semester('BA2')];
    await repository.saveMain(entries);
    entries[0].courses[0].grade = 1;

    const added = scenario('b', 'Plan B');
    await repository.saveScenario(added);
    added.semesterEntries[0].courses[0].grade = 1;

    const loaded = await repository.load();
    if (loaded.ok) loaded.data.entries[0].courses[0].grade = 1;

    expect(await repository.load()).toEqual({
      ok: true,
      data: {
        entries: [semester('BA2')],
        scenarios: [scenario('a', 'Plan A'), scenario('b', 'Plan B')],
      },
    });
  });

  it('reports data it cannot copy as a failure and keeps what was saved', async () => {
    const repository = createMemoryRepository({ entries: [semester('BA1')], scenarios: [] });
    // Functions can't be cloned, so this stands for any unexpected exception.
    const uncopyable = { ...semester('BA2'), onChange: () => {} };

    expect(await repository.saveMain([uncopyable])).toMatchObject({ ok: false });
    expect(await repository.load()).toMatchObject({ data: { entries: [semester('BA1')] } });
  });
});
