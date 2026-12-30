import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseRepository } from '../../src/persistence/supabaseRepository';
import type { PlanRepository } from '../../src/persistence/planRepository';
import type { Database, Json, Tables } from '../../src/persistence/database.types';
import type { SemesterEntry } from '../../src/domain/types';
import type { Scenario } from '../../src/features/scenarios/scenarios';

type Row = Record<string, unknown>;
type TableName = 'semester_entries' | 'scenarios';
type Operation = 'select' | 'insert' | 'upsert' | 'delete';
interface Store {
  semester_entries: Tables<'semester_entries'>[];
  scenarios: Tables<'scenarios'>[];
}
// 'error': Supabase answers with an error. 'throw': the request itself throws.
type Failures = Partial<Record<`${TableName}.${Operation}`, 'error' | 'throw'>>;

// What the fake database puts in created_at, as the column's default does.
const INSERTED_AT = '2026-12-04T10:00:00+00:00';
const ME = 'user-me';
const OTHER = 'user-other';

/**
 * An in-memory Supabase client over `store`, with the calls the repository uses.
 * Like the real one, a query only runs once it is awaited. It has no row level
 * security, so a write without its `user_id` filter does hit other users' rows.
 */
function fakeClient(store: Store, failures: Failures = {}): SupabaseClient<Database> {
  const tables = store as unknown as Record<TableName, Row[]>;

  function query(table: TableName, operation: Operation, run: (matches: Row[]) => Row[] | null) {
    const filters: ((row: Row) => boolean)[] = [];
    let orderColumn: string | null = null;
    let direction = 1;

    async function execute() {
      const failure = failures[`${table}.${operation}`];
      if (failure === 'throw') throw new Error(`${table}.${operation} threw`);
      if (failure === 'error') {
        return { data: null, error: { message: `${table}.${operation} failed` } };
      }
      const matches = tables[table].filter((row) => filters.every((matchesRow) => matchesRow(row)));
      const column = orderColumn;
      if (column) {
        matches.sort((a, b) => direction * String(a[column]).localeCompare(String(b[column])));
      }
      return { data: structuredClone(run(matches)), error: null };
    }

    const builder = {
      eq(column: string, value: unknown) {
        filters.push((row) => row[column] === value);
        return builder;
      },
      order(column: string, { ascending = true } = {}) {
        orderColumn = column;
        direction = ascending ? 1 : -1;
        return builder;
      },
      then(...handlers: Parameters<ReturnType<typeof execute>['then']>) {
        return execute().then(...handlers);
      },
    };
    return builder;
  }

  function insertRow(table: TableName, row: Row): void {
    const defaults = { id: crypto.randomUUID(), created_at: INSERTED_AT };
    tables[table].push({ ...defaults, ...structuredClone(row) });
  }

  const from = (table: TableName) => ({
    select: () => query(table, 'select', (matches) => matches),
    insert: (rows: Row[]) =>
      query(table, 'insert', () => {
        rows.forEach((row) => insertRow(table, row));
        return null;
      }),
    upsert: (row: Row) =>
      query(table, 'upsert', () => {
        const existing = tables[table].find((stored) => stored.id === row.id);
        if (existing) Object.assign(existing, structuredClone(row));
        else insertRow(table, row);
        return null;
      }),
    delete: () =>
      query(table, 'delete', (matches) => {
        tables[table] = tables[table].filter((row) => !matches.includes(row));
        return null;
      }),
  });

  return { from } as unknown as SupabaseClient<Database>;
}

const COURSES = [
  { name: 'Analysis I', credits: 6, grade: 4.5, disabled: false },
  { name: 'Chess', credits: 2, grade: 6, disabled: true, optional: true },
];

function semester(name: string): SemesterEntry {
  return { bachelor: 'Physics', semester: name, courses: structuredClone(COURSES) };
}

function scenario(id: string, name: string): Scenario {
  return { id, name, bachelor: 'Physics', semesterEntries: [semester('BA1')], createdAt: 1000 };
}

function entryRow(name: string, userId = ME, createdAt = INSERTED_AT) {
  return {
    id: `row-${userId}-${name}`,
    user_id: userId,
    bachelor: 'Physics',
    semester: name,
    courses: structuredClone(COURSES) as Json,
    created_at: createdAt,
  };
}

function scenarioRow(id: string, name: string, userId = ME, createdAt = INSERTED_AT) {
  return {
    id,
    user_id: userId,
    name,
    bachelor: 'Physics',
    semester_entries: [{ bachelor: 'Physics', semester: 'BA1', courses: COURSES }] as Json,
    created_at: createdAt,
  };
}

function setup(rows: Partial<Store> = {}, failures: Failures = {}) {
  const store: Store = { semester_entries: [], scenarios: [], ...rows };
  return { store, repository: createSupabaseRepository(fakeClient(store, failures), ME) };
}

const SAVED = { ok: true, data: undefined };

describe('load', () => {
  it('returns an empty plan for an empty account', async () => {
    expect(await setup().repository.load()).toEqual({
      ok: true,
      data: { entries: [], scenarios: [] },
    });
  });

  // Regression: a failed read taken for an empty account was then saved over
  // the user's semesters.
  it.each(['semester_entries', 'scenarios'] as const)(
    'fails when %s cannot be read, instead of looking empty',
    async (table) => {
      const { repository } = setup({}, { [`${table}.select`]: 'error' });

      expect(await repository.load()).toEqual({
        ok: false,
        error: { message: `${table}.select failed` },
      });
    },
  );

  it('maps the rows to entries and scenarios, oldest first', async () => {
    const { repository } = setup({
      semester_entries: [
        entryRow('BA2', ME, '2026-12-02T00:00:00+00:00'),
        entryRow('BA1', ME, '2026-12-01T00:00:00+00:00'),
      ],
      scenarios: [
        scenarioRow('b', 'Plan B', ME, '2026-12-02T00:00:00+00:00'),
        scenarioRow('a', 'Plan A', ME, '2026-12-01T00:00:00+00:00'),
      ],
    });

    expect(await repository.load()).toEqual({
      ok: true,
      data: {
        entries: [semester('BA1'), semester('BA2')],
        scenarios: [
          { ...scenario('a', 'Plan A'), createdAt: Date.UTC(2026, 11, 1) },
          { ...scenario('b', 'Plan B'), createdAt: Date.UTC(2026, 11, 2) },
        ],
      },
    });
  });

  it.each([
    ['courses', { semester_entries: [{ ...entryRow('BA1'), courses: null }] }],
    ['semester_entries', { scenarios: [{ ...scenarioRow('a', 'A'), semester_entries: {} }] }],
  ])('fails when the %s column of a row is not a list', async (_column, rows) => {
    expect(await setup(rows).repository.load()).toEqual({ ok: false, error: expect.any(Error) });
  });
});

describe('saveMain', () => {
  it("replaces the user's rows and leaves other users' rows alone", async () => {
    const { store, repository } = setup({
      semester_entries: [entryRow('BA1'), entryRow('BA1', OTHER)],
    });

    expect(await repository.saveMain([semester('BA2'), semester('BA3')])).toEqual(SAVED);

    expect(store.semester_entries).toEqual([
      entryRow('BA1', OTHER),
      { ...entryRow('BA2'), id: expect.any(String) },
      { ...entryRow('BA3'), id: expect.any(String) },
    ]);
  });

  it('inserts nothing when the delete fails', async () => {
    const { store, repository } = setup(
      { semester_entries: [entryRow('BA1')] },
      { 'semester_entries.delete': 'error' },
    );

    expect(await repository.saveMain([semester('BA2')])).toEqual({
      ok: false,
      error: { message: 'semester_entries.delete failed' },
    });
    expect(store.semester_entries).toEqual([entryRow('BA1')]);
  });

  it('reports a failed insert', async () => {
    const { repository } = setup({}, { 'semester_entries.insert': 'error' });

    expect(await repository.saveMain([semester('BA1')])).toEqual({
      ok: false,
      error: { message: 'semester_entries.insert failed' },
    });
  });

  it('erases the rows without sending an insert when there are no entries', async () => {
    // An insert would fail, so a success proves none was sent.
    const { store, repository } = setup(
      { semester_entries: [entryRow('BA1')] },
      { 'semester_entries.insert': 'error' },
    );

    expect(await repository.saveMain([])).toEqual(SAVED);
    expect(store.semester_entries).toEqual([]);
  });
});

describe('saveScenario', () => {
  it('creates the scenario, then overwrites it when saved again', async () => {
    const { store, repository } = setup();

    expect(await repository.saveScenario(scenario('a', 'Plan A'))).toEqual(SAVED);
    expect(store.scenarios).toEqual([scenarioRow('a', 'Plan A')]);

    expect(await repository.saveScenario(scenario('a', 'Renamed'))).toEqual(SAVED);
    expect(store.scenarios).toEqual([scenarioRow('a', 'Renamed')]);
  });

  it('reports a failed upsert', async () => {
    const { repository } = setup({}, { 'scenarios.upsert': 'error' });

    expect(await repository.saveScenario(scenario('a', 'Plan A'))).toEqual({
      ok: false,
      error: { message: 'scenarios.upsert failed' },
    });
  });
});

describe('deleteScenario', () => {
  it('deletes only the scenario with the given id', async () => {
    const { store, repository } = setup({
      scenarios: [scenarioRow('a', 'Plan A'), scenarioRow('b', 'Plan B')],
    });

    expect(await repository.deleteScenario('a')).toEqual(SAVED);
    expect(store.scenarios).toEqual([scenarioRow('b', 'Plan B')]);
  });

  it("leaves another user's scenario alone", async () => {
    const { store, repository } = setup({ scenarios: [scenarioRow('a', 'Plan A', OTHER)] });

    await repository.deleteScenario('a');

    expect(store.scenarios).toEqual([scenarioRow('a', 'Plan A', OTHER)]);
  });

  it('reports a failed delete', async () => {
    const { repository } = setup({}, { 'scenarios.delete': 'error' });

    expect(await repository.deleteScenario('a')).toEqual({
      ok: false,
      error: { message: 'scenarios.delete failed' },
    });
  });
});

describe('every method', () => {
  it.each<[string, keyof Failures, (repository: PlanRepository) => Promise<unknown>]>([
    ['load', 'scenarios.select', (r) => r.load()],
    ['saveMain', 'semester_entries.insert', (r) => r.saveMain([semester('BA1')])],
    ['saveScenario', 'scenarios.upsert', (r) => r.saveScenario(scenario('a', 'Plan A'))],
    ['deleteScenario', 'scenarios.delete', (r) => r.deleteScenario('a')],
  ])('%s returns an exception as a failure', async (_method, operation, call) => {
    const { repository } = setup({}, { [operation]: 'throw' });

    expect(await call(repository)).toEqual({ ok: false, error: new Error(`${operation} threw`) });
  });

  it('leaves its input unchanged', async () => {
    const { repository } = setup();
    const entries = [semester('BA1')];
    const toSave = scenario('a', 'Plan A');

    await repository.saveMain(entries);
    await repository.saveScenario(toSave);

    expect(entries).toEqual([semester('BA1')]);
    expect(toSave).toEqual(scenario('a', 'Plan A'));
  });
});
