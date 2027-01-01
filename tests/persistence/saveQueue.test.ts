import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_DELAY_MS, SaveQueue } from '../../src/persistence/saveQueue';
import type { SaveStatus } from '../../src/persistence/saveQueue';
import { GuestStorage } from '../../src/persistence/guestStorage';
import type { Result } from '../../src/persistence/gradeStorage';
import type { SemesterEntry } from '../../src/domain/types';

const BA1: SemesterEntry[] = [{ bachelor: 'Physics', semester: 'BA1', courses: [] }];
const BA2: SemesterEntry[] = [{ bachelor: 'Physics', semester: 'BA2', courses: [] }];
const BA3: SemesterEntry[] = [{ bachelor: 'Physics', semester: 'BA3', courses: [] }];

// A storage whose saves stay in progress until the test ends them.
class SlowStorage extends GuestStorage {
  /** What each save was asked to write, in order. */
  writes: SemesterEntry[][] = [];
  inProgress = 0;
  private finish: (result: Result<void>) => void = () => {};

  override saveMain(entries: SemesterEntry[]): Promise<Result<void>> {
    this.writes.push(entries);
    this.inProgress++;
    return new Promise((resolve) => {
      this.finish = resolve;
    });
  }

  async succeed() {
    await this.end({ ok: true, data: undefined });
  }

  async fail() {
    await this.end({ ok: false, error: new Error('offline') });
  }

  private async end(result: Result<void>) {
    this.inProgress--;
    this.finish(result);
    // Lets the queue react to the result, without moving the clock.
    await vi.advanceTimersByTimeAsync(0);
  }
}

let storage: SlowStorage;
let statuses: SaveStatus[];
let queue: SaveQueue;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  storage = new SlowStorage();
  statuses = [];
  queue = new SaveQueue(storage, (status) => statuses.push(status));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('SaveQueue after an edit', () => {
  it('saves once the delay after the last edit is over, with the newest state', async () => {
    queue.edit(BA1);
    await wait(SAVE_DELAY_MS - 1);
    queue.edit(BA2); // restarts the delay
    await wait(SAVE_DELAY_MS - 1);
    expect(storage.writes).toEqual([]);

    await wait(1);
    expect(storage.writes).toEqual([BA2]);
  });

  it('reports saving from the edit on, then saved', async () => {
    queue.edit(BA1);
    expect(statuses).toEqual(['saving']);

    await wait(SAVE_DELAY_MS);
    await storage.succeed();
    expect(statuses).toEqual(['saving', 'saved']);
  });

  it('saves an emptied calculation too', async () => {
    queue.edit([]);
    await wait(SAVE_DELAY_MS);
    expect(storage.writes).toEqual([[]]);
  });

  it('holds an edit made during a slow save until that save ends', async () => {
    queue.edit(BA1);
    await wait(SAVE_DELAY_MS);
    queue.edit(BA2);
    queue.edit(BA3);
    await wait(SAVE_DELAY_MS * 2);
    expect(storage.writes).toEqual([BA1]);

    await storage.succeed();
    expect(storage.writes).toEqual([BA1, BA3]);
    expect(storage.inProgress).toBe(1);
    // BA3 isn't saved yet, so the first success is not shown as "saved".
    expect(statuses).not.toContain('saved');

    await storage.succeed();
    expect(statuses.at(-1)).toBe('saved');
  });

  it('still waits for the full delay when the save ends sooner', async () => {
    queue.edit(BA1);
    await wait(SAVE_DELAY_MS);
    queue.edit(BA2);
    await storage.succeed();
    await wait(SAVE_DELAY_MS - 1);
    expect(storage.writes).toEqual([BA1]);

    await wait(1);
    expect(storage.writes).toEqual([BA1, BA2]);
  });
});

describe('SaveQueue after a failed save', () => {
  beforeEach(async () => {
    queue.edit(BA1);
    await wait(SAVE_DELAY_MS);
  });

  it('reports the error and does not retry by itself', async () => {
    await storage.fail();
    expect(statuses).toEqual(['saving', 'error']);
    await wait(SAVE_DELAY_MS * 10);
    expect(storage.writes).toEqual([BA1]);
  });

  it('saves the newest state at the next edit', async () => {
    await storage.fail();
    queue.edit(BA2);
    await wait(SAVE_DELAY_MS);
    await storage.succeed();
    expect(storage.writes).toEqual([BA1, BA2]);
    expect(statuses.at(-1)).toBe('saved');
  });

  it('keeps the data for saveNow', async () => {
    await storage.fail();
    const saved = queue.saveNow();
    await storage.succeed();
    expect(await saved).toBe(true);
    expect(storage.writes).toEqual([BA1, BA1]);
  });

  it('does not put the failed state back over an edit made meanwhile', async () => {
    queue.edit(BA2);
    await storage.fail();
    // BA2 is still on its way, so this is not shown as an error.
    expect(statuses.at(-1)).toBe('saving');
    await wait(SAVE_DELAY_MS);
    expect(storage.writes).toEqual([BA1, BA2]);
  });
});

describe('SaveQueue.saveNow', () => {
  it('writes nothing when nothing was edited', async () => {
    expect(await queue.saveNow()).toBe(true);
    expect(storage.writes).toEqual([]);
    expect(statuses).toEqual([]);
  });

  it('writes a waiting edit at once, and only once', async () => {
    queue.edit(BA1);
    const saved = queue.saveNow();
    expect(storage.writes).toEqual([BA1]);

    await storage.succeed();
    expect(await saved).toBe(true);
    await wait(SAVE_DELAY_MS * 2);
    expect(storage.writes).toEqual([BA1]);
  });

  it('waits for the save in progress', async () => {
    queue.edit(BA1);
    await wait(SAVE_DELAY_MS);
    let answer: boolean | undefined;
    void queue.saveNow().then((saved) => {
      answer = saved;
    });
    await wait(SAVE_DELAY_MS);
    expect(answer).toBeUndefined();

    await storage.succeed();
    expect(answer).toBe(true);
    expect(storage.writes).toEqual([BA1]);
  });

  it('writes the waiting edit after the save in progress, not beside it', async () => {
    queue.edit(BA1);
    await wait(SAVE_DELAY_MS);
    queue.edit(BA2);
    const saved = queue.saveNow();
    await wait(0);
    expect(storage.writes).toEqual([BA1]);

    await storage.succeed();
    expect(storage.writes).toEqual([BA1, BA2]);
    await storage.succeed();
    expect(await saved).toBe(true);
  });

  it('tries again when the save in progress fails', async () => {
    queue.edit(BA1);
    await wait(SAVE_DELAY_MS);
    const saved = queue.saveNow();
    await storage.fail();
    expect(storage.writes).toEqual([BA1, BA1]);
    await storage.succeed();
    expect(await saved).toBe(true);
  });

  it('answers false when its write fails, and keeps the data for another try', async () => {
    queue.edit(BA1);
    const first = queue.saveNow();
    await storage.fail();
    expect(await first).toBe(false);
    expect(statuses.at(-1)).toBe('error');

    const second = queue.saveNow();
    await storage.succeed();
    expect(await second).toBe(true);
    expect(storage.writes).toEqual([BA1, BA1]);
  });

  it('answers false when an edit arrives during its write, then saves that edit', async () => {
    queue.edit(BA1);
    const saved = queue.saveNow();
    queue.edit(BA2);
    await storage.succeed();
    expect(await saved).toBe(false);

    await wait(SAVE_DELAY_MS);
    expect(storage.writes).toEqual([BA1, BA2]);
  });

  // The edit is then no longer waiting but being written, which is not saved yet.
  it('answers false too when the delay of that edit ends during the write', async () => {
    queue.edit(BA1);
    const saved = queue.saveNow();
    queue.edit(BA2);
    await wait(SAVE_DELAY_MS);
    await storage.succeed();
    expect(await saved).toBe(false);
    expect(storage.writes).toEqual([BA1, BA2]);

    await storage.succeed();
    expect(await queue.saveNow()).toBe(true);
  });

  it('never runs two writes at once when called twice', async () => {
    queue.edit(BA1);
    const answers = Promise.all([queue.saveNow(), queue.saveNow()]);
    expect(storage.inProgress).toBe(1);
    await storage.succeed();
    expect(await answers).toEqual([true, true]);
    expect(storage.writes).toEqual([BA1]);
  });
});

describe('SaveQueue.close', () => {
  it('drops the waiting edit and ignores later ones', async () => {
    queue.edit(BA1);
    queue.close();
    queue.edit(BA2);
    await wait(SAVE_DELAY_MS * 2);
    expect(await queue.saveNow()).toBe(true);
    expect(storage.writes).toEqual([]);
  });

  it('does not save an edit made during the last save, nor report on that save', async () => {
    queue.edit(BA1);
    await wait(SAVE_DELAY_MS);
    queue.edit(BA2);
    statuses.length = 0;
    queue.close();
    await storage.fail();
    await wait(SAVE_DELAY_MS * 2);
    expect(storage.writes).toEqual([BA1]);
    expect(statuses).toEqual([]);
  });
});
