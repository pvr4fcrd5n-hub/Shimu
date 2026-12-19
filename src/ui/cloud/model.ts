/**
 * Family cloud screens: the pure part (no DOM, no clock, no app). What the code box shows for typed
 * text, how long ago something happened in words, the quiet status line, and which blocks the
 * parents' "Familia" page shows for a client status. Tested in tests/ui/cloud_model.test.ts.
 */
import { CODE_ALPHABET, CODE_LENGTH, cloudErrorText, normalizeCode, type CloudClientStatus } from '../../core/cloud';
import type { Ms } from '../../core/types';
import type { Tone } from '../kit';

// ───────────── the code box ─────────────

/** What a parent typed (or pasted) in the code box, read forgivingly. */
export interface CodeEntry {
  /** Upper case letters and digits only (spaces, dashes and the rest dropped), at most 10. */
  chars: string;
  /** Ten characters typed. */
  complete: boolean;
  /** The normalized family code when the ten characters can be one (core's own check), else null. */
  code: string | null;
  /** Positions (0..9) of characters that never appear in a family code (O, I, L, U, 0, 1…). */
  badAt: number[];
}

/** "abcde-fghjk", " ABCDE FGHJK ", "ABCDEFGHJK" → the same entry. Paste of a longer text keeps the first 10. */
export function readCode(raw: string): CodeEntry {
  const chars = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
  const badAt: number[] = [];
  for (let i = 0; i < chars.length; i++) if (!CODE_ALPHABET.includes(chars[i])) badAt.push(i);
  const complete = chars.length === CODE_LENGTH;
  return { chars, complete, code: complete ? normalizeCode(chars) : null, badAt };
}

/** The ten boxes of the code: characters typed so far, '' for the empty ones. */
export function codeBoxes(chars: string): string[] {
  return Array.from({ length: CODE_LENGTH }, (_, i) => chars[i] ?? '');
}

// ───────────── time in words ─────────────

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/**
 * "hace un momento", "hace 2 min", "hace 3 h", "ayer", "hace 4 días", "hace más de un mes".
 * `now` and `at` on the same clock (this device's); a time in the future counts as now.
 */
export function agoText(now: Ms, at: Ms): string {
  const d = Math.max(0, now - at);
  if (!Number.isFinite(d) || d < MIN) return 'hace un momento';
  if (d < HOUR) return `hace ${Math.floor(d / MIN)} min`;
  if (d < DAY) return `hace ${Math.floor(d / HOUR)} h`;
  if (d < 2 * DAY) return 'ayer';
  if (d < 31 * DAY) return `hace ${Math.floor(d / DAY)} días`;
  return 'hace más de un mes';
}

/** "Actualizado hace 2 h" (a sibling who plays on another device). */
export const updatedText = (now: Ms, at: Ms): string => `Actualizado ${agoText(now, at)}`;

// ───────────── the quiet status line ─────────────

export type CloudLineKind = 'ok' | 'connecting' | 'syncing' | 'offline' | 'error' | 'update' | 'gone';
export interface CloudLine { kind: CloudLineKind; text: string; tone: Tone }

/** The small cloud's line in the parent area (never shown to children). Null when not linked. */
export function cloudLine(s: CloudClientStatus, now: Ms): CloudLine | null {
  if (!s.linked) return null;
  if (s.problem === 'gone') return { kind: 'gone', text: 'Esta familia ya no está en la nube.', tone: 'coral' };
  if (s.problem === 'update') return { kind: 'update', text: 'Actualiza Shimu en este dispositivo: ciérralo y ábrelo.', tone: 'honey' };
  if (s.state === 'syncing') return { kind: 'syncing', text: 'Sincronizando…', tone: 'sky' };
  if (s.state === 'offline') return { kind: 'offline', text: 'Sin conexión. Se intenta solo.', tone: 'honey' };
  if (s.state === 'error') {
    return { kind: 'error', text: s.lastError ? cloudErrorText(s.lastError, 'sync') : 'La nube tuvo un problema. Se intenta solo.', tone: 'honey' };
  }
  if (s.lastSyncAt !== null) return { kind: 'ok', text: `Al día · ${agoText(now, s.lastSyncAt)}`, tone: 'leaf' };
  return { kind: 'connecting', text: 'Conectando con la familia…', tone: 'sky' };
}

// ───────────── the "Familia" page ─────────────

/** Which blocks the parents' "Familia" page shows. */
export interface FamilyModel {
  /** The "Familia" tab exists: the site offers the cloud (ping said so) or this device is linked. */
  tab: boolean;
  /**
   * - `checking`  not linked and the ping has not answered yet
   * - `unavailable` not linked and the site does not offer the cloud
   * - `intro`    not linked, offered: "Crear código de familia" / "Tengo un código"
   * - `linked`   this device is in a family
   */
  view: 'checking' | 'unavailable' | 'intro' | 'linked';
  line: CloudLine | null;
  /** The code card (hidden while the family is gone: the old code is useless). */
  showCode: boolean;
  /** "Sincronizar ahora" (not while the family is gone). */
  canSync: boolean;
  /** The 'gone' card: "Subir la familia otra vez" / "Desconectar". */
  gone: boolean;
  /** The players block. */
  showPlayers: boolean;
  /** The folded "Más opciones" (unlink, delete the family). */
  showMore: boolean;
  /** The family can be deleted from the cloud (not when the server forgot it already). */
  canDeleteFamily: boolean;
  /** Messages waiting for other devices. */
  waiting: number;
}

export function familyModel(s: CloudClientStatus, now: Ms): FamilyModel {
  const linked = s.linked;
  const gone = linked && s.problem === 'gone';
  const view: FamilyModel['view'] = linked ? 'linked' : s.available === true ? 'intro' : s.available === false ? 'unavailable' : 'checking';
  return {
    tab: linked || s.available === true,
    view,
    line: cloudLine(s, now),
    showCode: linked && !gone,
    canSync: linked && !gone,
    gone,
    showPlayers: linked,
    showMore: linked,
    canDeleteFamily: linked && !gone,
    waiting: linked ? s.info.waiting : 0,
  };
}

// ───────────── saved progress: which copy is further along ─────────────

/** What a parent compares between two copies of one player ("avance guardado" and the family's). */
export interface ProgressFacts {
  level: number;
  /** Lifetime effort stars (never spent: they only grow while a child plays). */
  stars: number;
  /** The last day with anything in the player's history ('YYYY-MM-DD'), or null. */
  lastDay: string | null;
}

/** The facts of a player (a whole Profile, or a partial one read from another device). */
export function progressFacts(p: { level?: unknown; wallet?: { stars?: unknown } | null; history?: Record<string, unknown> | null } | null | undefined): ProgressFacts | null {
  if (!p) return null;
  const level = typeof p.level === 'number' && Number.isFinite(p.level) ? p.level : 0;
  const stars = typeof p.wallet?.stars === 'number' && Number.isFinite(p.wallet.stars) ? p.wallet.stars : 0;
  let lastDay: string | null = null;
  for (const k of Object.keys(p.history ?? {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && (lastDay === null || k > lastDay)) lastDay = k;
  return { level, stars, lastDay };
}

/** Which copy went further: higher level, then more stars, then played more recently; 'same' when nothing tells them apart. */
export function furtherAlong(a: ProgressFacts | null, b: ProgressFacts | null): 'a' | 'b' | 'same' {
  if (!a || !b) return 'same';
  if (a.level !== b.level) return a.level > b.level ? 'a' : 'b';
  if (a.stars !== b.stars) return a.stars > b.stars ? 'a' : 'b';
  if (a.lastDay !== b.lastDay) return (a.lastDay ?? '') > (b.lastDay ?? '') ? 'a' : 'b';
  return 'same';
}

/** "1 mensaje por entregar" / "2 mensajes por entregar". */
export const waitingText = (n: number): string => (n === 1 ? '1 mensaje por entregar' : `${n} mensajes por entregar`);

/** "Luna", "Luna y Sol", "Luna, Sol y Mar". */
export function namesText(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}
