/**
 * Persistence: localStorage-like storage with a rolling backup, and backup text codes.
 * Every storage call is wrapped: if storage is unavailable the game still runs in memory.
 */
import { CONFIG } from '../config';
import { fail, ok, type Result } from '../ctx';
import type { Ms, SaveFile } from '../types';
import { hashString, createRng } from '../util/rng';
import { packText, unpackText } from '../util/codec';
import { uid } from '../util/id';
import { migrate } from './migrations';
import { newSave } from './defaults';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type LoadStatus = 'new' | 'loaded' | 'recovered' | 'memory';

export function newDeviceId(now: Ms): string {
  return uid('dev', createRng(`device|${now}`), 10);
}

function tryParse(raw: string | null, now: Ms): SaveFile | null {
  if (raw === null || raw === undefined) return null;
  return migrate(raw, now);
}

/**
 * Load the save. Main key first; if it is corrupt, the backup ('recovered'). A corrupt main value
 * is copied aside (never silently lost). If storage throws, a fresh in-memory save ('memory').
 */
export function loadSave(storage: StorageLike | null | undefined, now: Ms): { save: SaveFile; status: LoadStatus } {
  const { mainKey, backupKey, corruptKey } = CONFIG.persist;
  let main: string | null;
  try {
    if (!storage) throw new Error('no storage');
    main = storage.getItem(mainKey);
  } catch {
    return { save: newSave(now, newDeviceId(now)), status: 'memory' };
  }
  const parsed = tryParse(main, now);
  if (parsed) return { save: parsed, status: 'loaded' };

  let backup: string | null = null;
  try { backup = storage.getItem(backupKey); } catch { backup = null; }
  const fromBackup = tryParse(backup, now);
  if (main !== null) {
    try { storage.setItem(corruptKey, main); } catch { /* best effort */ }
  }
  if (fromBackup) return { save: fromBackup, status: 'recovered' };
  return { save: newSave(now, newDeviceId(now)), status: main !== null ? 'recovered' : 'new' };
}

export interface WriteOptions {
  /**
   * Refuse to overwrite a main save that belongs to another game (a different `deviceId`), or one
   * that cannot be read back to check. The game always guards, except for the one write right after
   * the parents chose to replace everything (reset, backup code).
   */
  guard?: boolean;
}

/** The `deviceId` of a stored save, '' when the raw value is not a readable save. */
function storedDeviceId(raw: string): string {
  try {
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === 'object' && typeof (v as { deviceId?: unknown }).deviceId === 'string' ? (v as { deviceId: string }).deviceId : '';
  } catch {
    return '';
  }
}

/**
 * Write the save to the main key. At most every `backupEveryMs` the previous good main value is
 * rotated into the backup key first. On a quota error the backup is dropped to make room and the
 * write retried. Returns false if the save could not be written (the game keeps running).
 * With `guard`, a stored save of another game is never replaced (returns false).
 */
export function writeSave(storage: StorageLike | null | undefined, save: SaveFile, now: Ms = save.updatedAt, opts: WriteOptions = {}): boolean {
  if (!storage) return false;
  const { mainKey, backupKey, backupAtKey, backupEveryMs } = CONFIG.persist;
  let json: string;
  try { json = JSON.stringify(save); } catch { return false; }

  if (opts.guard) {
    let prev: string | null;
    try { prev = storage.getItem(mainKey); } catch { return false; }
    const other = prev ? storedDeviceId(prev) : '';
    if (other && other !== save.deviceId) return false;
  }

  try {
    const lastRaw = storage.getItem(backupAtKey);
    const last = lastRaw ? Number(lastRaw) : NaN;
    const due = !Number.isFinite(last) || now - last >= backupEveryMs || now < last;
    if (due) {
      const prev = storage.getItem(mainKey);
      if (prev && prev !== json && migrate(prev, now)) {
        storage.setItem(backupKey, prev);
        storage.setItem(backupAtKey, String(now));
      } else if (!prev) {
        storage.setItem(backupAtKey, String(now));
      }
    }
  } catch { /* backup is best effort */ }

  try {
    storage.setItem(mainKey, json);
    return true;
  } catch {
    try {
      storage.removeItem(backupKey);
      storage.setItem(mainKey, json);
      return true;
    } catch {
      return false;
    }
  }
}

// ───────────── backup codes ─────────────

const checksum = (s: string): string => hashString(s).toString(36).padStart(7, '0');

/** "SHIMU1.<packed>.<checksum>" — whitespace and line breaks inside are ignored on import. */
export function exportCode(save: SaveFile): string {
  // the family-cloud link never leaves the device (docs/FAMILY_CLOUD.md §3)
  const { cloud: _cloud, ...rest } = save;
  const payload = packText(JSON.stringify(rest));
  return `${CONFIG.persist.codePrefix}.${payload}.${checksum(payload)}`;
}

export function importCode(code: string, now: Ms = 0): Result<SaveFile> {
  try {
    if (typeof code !== 'string') return fail('invalid');
    const clean = code.replace(/\s+/g, '');
    const parts = clean.split('.');
    if (parts.length !== 3 || parts[0] !== CONFIG.persist.codePrefix) return fail('invalid');
    const [, payload, sum] = parts;
    if (!payload || checksum(payload) !== sum) return fail('invalid');
    const text = unpackText(payload);
    if (text === null) return fail('invalid');
    const save = migrate(text, now);
    if (save) delete save.cloud; // a backup gives an unlinked save
    return save ? ok(save) : fail('invalid');
  } catch {
    return fail('invalid');
  }
}
