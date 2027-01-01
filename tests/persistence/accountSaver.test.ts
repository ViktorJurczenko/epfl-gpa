import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountSaver } from '../../src/persistence/accountSaver';
import { SAVE_DELAY_MS } from '../../src/persistence/saveQueue';
import type { SaveStatus } from '../../src/persistence/saveQueue';
import { GuestStorage } from '../../src/persistence/guestStorage';
import type { Result } from '../../src/persistence/gradeStorage';
import type { ScenarioFailure } from '../../src/features/scenarios/scenarioFailures';
import type { Scenario } from '../../src/features/scenarios/scenarios';
import type { SemesterEntry } from '../../src/domain/types';

const BA1: SemesterEntry[] = [{ bachelor: 'Physics', semester: 'BA1', courses: [] }];

function scenario(id: string): Scenario {
  return { id, name: `Scenario ${id}`, bachelor: 'Physics', semesterEntries: [], createdAt: 0 };
}
const A = scenario('a');
const B = scenario('b');

// A storage whose scenario changes stay in progress until the test ends them.
// The main calculation is saved at once, unless `mainFails` is set.
class SlowScenarioStorage extends GuestStorage {
  /** Every request, in the order it was sent. */
  requests: string[] = [];
  mainFails = false;
  private finish: (result: Result<void>) => void = () => {};

  override async saveMain(entries: SemesterEntry[]): Promise<Result<void>> {
    this.requests.push(`main ${entries.map((e) => e.semester).join()}`);
    return this.mainFails ? { ok: false, error: new Error('offline') } : super.saveMain(entries);
  }

  override saveScenario(saved: Scenario): Promise<Result<void>> {
    return this.start(`save ${saved.id}`);
  }

  override deleteScenario(id: string): Promise<Result<void>> {
    return this.start(`delete ${id}`);
  }

  async succeed() {
    await this.end({ ok: true, data: undefined });
  }

  async fail() {
    await this.end({ ok: false, error: new Error('offline') });
  }

  private start(request: string): Promise<Result<void>> {
    this.requests.push(request);
    return new Promise((resolve) => {
      this.finish = resolve;
    });
  }

  private async end(result: Result<void>) {
    this.finish(result);
    await settle();
  }
}

/** Lets the saver react to what just happened, without moving the clock. */
async function settle() {
  await vi.advanceTimersByTimeAsync(0);
}

let storage: SlowScenarioStorage;
let statuses: SaveStatus[];
/** The latest list reported. */
let failures: ScenarioFailure[];
let restored: Scenario[];
let onFailuresChange: ReturnType<typeof vi.fn<(list: ScenarioFailure[]) => void>>;
let saver: AccountSaver;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  storage = new SlowScenarioStorage();
  statuses = [];
  failures = [];
  restored = [];
  onFailuresChange = vi.fn((list: ScenarioFailure[]) => {
    failures = list;
  });
  saver = new AccountSaver(storage, {
    onStatusChange: (status) => statuses.push(status),
    onFailuresChange,
    onDeleteFailed: (kept) => restored.push(kept),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('AccountSaver scenario changes', () => {
  it('sends a deletion only once the save before it has ended', async () => {
    saver.saveScenario(A);
    saver.deleteScenario(A);
    await settle();
    expect(storage.requests).toEqual(['save a']);

    await storage.succeed();
    expect(storage.requests).toEqual(['save a', 'delete a']);
  });

  it('still sends the next change after one that failed', async () => {
    saver.saveScenario(A);
    saver.saveScenario(B);
    await settle();
    await storage.fail();
    expect(storage.requests).toEqual(['save a', 'save b']);

    await storage.succeed();
    expect(failures).toEqual([{ action: 'save', scenario: A, hidden: false }]);
  });

  it('reports a failed save without asking to put the scenario back', async () => {
    saver.saveScenario(A);
    await settle();
    await storage.fail();
    expect(failures).toEqual([{ action: 'save', scenario: A, hidden: false }]);
    expect(restored).toEqual([]);
  });

  it('reports a failed deletion and gives the scenario back', async () => {
    saver.deleteScenario(A);
    await settle();
    await storage.fail();
    expect(failures).toEqual([{ action: 'delete', scenario: A, hidden: false }]);
    expect(restored).toEqual([A]);
  });

  it('hides the failure while the scenario is sent again, then forgets it', async () => {
    saver.saveScenario(A);
    await settle();
    await storage.fail();

    saver.saveScenario(A);
    await settle();
    expect(failures).toEqual([{ action: 'save', scenario: A, hidden: true }]);
    await storage.succeed();
    expect(failures).toEqual([]);
  });
});

describe('AccountSaver.saveNow', () => {
  it('writes the waiting edit at once and reports its status', async () => {
    saver.editMain(BA1);
    expect(await saver.saveNow()).toBe(true);
    expect(storage.requests).toEqual(['main BA1']);
    expect(statuses).toEqual(['saving', 'saved']);
  });

  it('answers false when the main calculation could not be saved', async () => {
    storage.mainFails = true;
    saver.editMain(BA1);
    expect(await saver.saveNow()).toBe(false);
  });

  it('waits for every scenario change', async () => {
    saver.saveScenario(A);
    saver.saveScenario(B);
    let answer: boolean | undefined;
    void saver.saveNow().then((saved) => {
      answer = saved;
    });
    await settle();
    await storage.succeed();
    expect(answer).toBeUndefined();

    await storage.succeed();
    expect(answer).toBe(true);
  });

  it('answers false for an unsaved scenario, and shows its dismissed message again', async () => {
    saver.saveScenario(A);
    await settle();
    await storage.fail();
    saver.dismissFailure(A.id);
    expect(failures).toEqual([{ action: 'save', scenario: A, hidden: true }]);

    expect(await saver.saveNow()).toBe(false);
    expect(failures).toEqual([{ action: 'save', scenario: A, hidden: false }]);
  });
});

describe('AccountSaver.close', () => {
  it('never sends a scenario change that was waiting for its turn', async () => {
    saver.saveScenario(A);
    saver.saveScenario(B);
    await settle();
    saver.close();
    await storage.succeed();
    expect(storage.requests).toEqual(['save a']);
  });

  // Another account may be on screen by then.
  it('reports nothing about a request that was on its way', async () => {
    saver.deleteScenario(A);
    await settle();
    onFailuresChange.mockClear();
    saver.close();
    await storage.fail();
    expect(onFailuresChange).not.toHaveBeenCalled();
    expect(restored).toEqual([]);
  });

  it('answers true to a saveNow that was waiting, even if the request failed', async () => {
    saver.saveScenario(A);
    const saved = saver.saveNow();
    await settle();
    saver.close();
    await storage.fail();
    expect(await saved).toBe(true);
  });

  it('drops the waiting edit and ignores later changes', async () => {
    saver.editMain(BA1);
    saver.close();
    saver.editMain(BA1);
    saver.saveScenario(A);
    saver.dismissFailure(A.id);
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS * 2);
    expect(storage.requests).toEqual([]);
    expect(onFailuresChange).not.toHaveBeenCalled();
  });
});
