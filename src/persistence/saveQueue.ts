// Decides when the main calculation is written to the storage.
// AccountSaver creates one queue per account and hands it every edit.

import type { SemesterEntry } from '../domain/types';
import type { GradeStorage } from './gradeStorage';

/** 'saving' starts at the edit itself, so it includes the wait before the write. */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

// Long enough to skip a write for every click while the user is typing grades.
export const SAVE_DELAY_MS = 1500;

/**
 * Saves the main calculation shortly after the last edit, one save at a time.
 * After a failure the data is kept, and the next edit or `saveNow` tries again.
 *
 * A queue belongs to one account, through its storage. When the account
 * changes, close it and create another: pending edits then can't reach the
 * wrong account.
 */
export class SaveQueue {
  private readonly storage: GradeStorage;
  private readonly onStatusChange: (status: SaveStatus) => void;
  /** The newest entries not saved yet, or null when there is nothing to save. */
  private pending: SemesterEntry[] | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** The save in progress. It never rejects, so `void` can start one without waiting. */
  private running: Promise<void> | null = null;
  private closed = false;

  constructor(storage: GradeStorage, onStatusChange: (status: SaveStatus) => void) {
    this.storage = storage;
    this.onStatusChange = onStatusChange;
  }

  /** Plans a save of `entries`, replacing any edit that is still waiting. */
  edit(entries: SemesterEntry[]): void {
    if (this.closed) return;
    this.pending = entries;
    this.onStatusChange('saving');
    this.stopTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      // During a save, `save` itself starts the next one when it finishes.
      if (this.pending && !this.running) void this.startSave(this.pending);
    }, SAVE_DELAY_MS);
  }

  /**
   * Saves without waiting for the delay, after any save in progress.
   *
   * @returns whether everything is saved. False after a failure, or when an
   * edit arrived during the last write.
   */
  async saveNow(): Promise<boolean> {
    this.stopTimer();
    while (this.running) await this.running;
    if (this.pending) await this.startSave(this.pending);
    // An edit made during that write is either still waiting or being saved now.
    return this.pending === null && this.running === null;
  }

  /**
   * Drops the pending edit and ignores later ones. A save in progress can't be
   * stopped, but it no longer reports its status.
   */
  close(): void {
    this.closed = true;
    this.pending = null;
    this.stopTimer();
  }

  private startSave(entries: SemesterEntry[]): Promise<void> {
    this.pending = null;
    this.running = this.save(entries);
    return this.running;
  }

  private async save(entries: SemesterEntry[]): Promise<void> {
    const result = await this.storage.saveMain(entries);
    this.running = null;
    if (!result.ok) console.error('Saving semester entries failed:', result.error);
    if (this.closed) return;

    // An edit made during the save is newer than what was just written. The
    // status stays 'saving' until that edit is saved too.
    if (this.pending) {
      if (!this.timer) void this.startSave(this.pending);
      return;
    }
    if (!result.ok) this.pending = entries;
    this.onStatusChange(result.ok ? 'saved' : 'error');
  }

  private stopTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
