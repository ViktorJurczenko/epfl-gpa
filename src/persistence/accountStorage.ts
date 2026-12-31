import type { SupabaseClient } from '@supabase/supabase-js';
import type { CourseWithGrade, SemesterEntry } from '../domain/types';
import type { Scenario } from '../features/scenarios/scenarios';
import type { Database, Json, Tables } from './database.types';
import { catchFailure } from './gradeStorage';
import type { GradeStorage, Result, SavedGrades } from './gradeStorage';

/**
 * Storage for signed-in users. Their grades are kept in the Supabase database,
 * so they find them again on any device. Guests have GuestStorage. The tables
 * are described in docs/database.md.
 */
export class AccountStorage implements GradeStorage {
  private readonly client: SupabaseClient<Database>;
  private readonly userId: string;

  /**
   * @param client passed in rather than imported, so the tests can use a fake one.
   * @param userId must be the user signed in on `client`.
   */
  constructor(client: SupabaseClient<Database>, userId: string) {
    this.client = client;
    this.userId = userId;
  }

  async load(): Promise<Result<SavedGrades>> {
    return catchFailure(async () => {
      // No user filter: row level security only returns the user's own rows.
      const [entries, scenarios] = await Promise.all([
        this.client.from('semester_entries').select('*').order('created_at', { ascending: true }),
        this.client.from('scenarios').select('*').order('created_at', { ascending: true }),
      ]);
      if (entries.error) return { ok: false, error: entries.error };
      if (scenarios.error) return { ok: false, error: scenarios.error };

      return {
        ok: true,
        data: { entries: entries.data.map(toEntry), scenarios: scenarios.data.map(toScenario) },
      };
    });
  }

  // Not atomic: if the insert fails after the delete, the saved semesters are
  // gone until the next successful save. A transactional database function
  // will replace this (.claude/PLAN.md).
  async saveMain(entries: SemesterEntry[]): Promise<Result<void>> {
    return catchFailure(async () => {
      const { error } = await this.client
        .from('semester_entries')
        .delete()
        .eq('user_id', this.userId);
      if (error) return { ok: false, error };
      if (entries.length === 0) return { ok: true, data: undefined };

      const inserted = await this.client.from('semester_entries').insert(
        entries.map((entry) => ({
          user_id: this.userId,
          bachelor: entry.bachelor,
          semester: entry.semester,
          courses: toJson(entry.courses),
        })),
      );
      return toResult(inserted.error);
    });
  }

  // An upsert, so a retry after a lost response doesn't fail on the duplicate id.
  async saveScenario(scenario: Scenario): Promise<Result<void>> {
    return catchFailure(async () => {
      const { error } = await this.client.from('scenarios').upsert({
        id: scenario.id,
        user_id: this.userId,
        name: scenario.name,
        bachelor: scenario.bachelor,
        semester_entries: toJson(scenario.semesterEntries),
      });
      return toResult(error);
    });
  }

  async deleteScenario(id: string): Promise<Result<void>> {
    return catchFailure(async () => {
      const { error } = await this.client
        .from('scenarios')
        .delete()
        .eq('id', id)
        .eq('user_id', this.userId);
      return toResult(error);
    });
  }
}

function toResult(error: unknown): Result<void> {
  return error ? { ok: false, error } : { ok: true, data: undefined };
}

function toEntry(row: Tables<'semester_entries'>): SemesterEntry {
  return {
    bachelor: row.bachelor,
    semester: row.semester,
    courses: fromJsonArray<CourseWithGrade>(row.courses),
  };
}

function toScenario(row: Tables<'scenarios'>): Scenario {
  return {
    id: row.id,
    name: row.name,
    bachelor: row.bachelor,
    semesterEntries: fromJsonArray<SemesterEntry>(row.semester_entries),
    createdAt: new Date(row.created_at).getTime(),
  };
}

// The database accepts any JSON in these columns, and anything but a list would
// crash the calculator. The items aren't checked, hence the cast: only the app
// writes them.
function fromJsonArray<T>(json: Json): T[] {
  if (!Array.isArray(json)) throw new Error('A saved row holds something other than a list');
  return json as unknown as T[];
}

// The cast is needed because an interface has no index signature, which `Json` requires.
function toJson(items: CourseWithGrade[] | SemesterEntry[]): Json {
  return items as unknown as Json;
}
