/**
 * Study content for the learning engine (docs/LEARNING.md, docs/CONTENT_FORMAT.md):
 *
 *  - `createContentLoader` downloads `content/index.json` and the packs it lists, keeps the last
 *    good copies in local storage, feeds the engine (`learning.setPacks`) and offers the packs to the
 *    players (`game.actions.offerPacks`). Then it applies `remote/tasks.json` (parents' tasks and
 *    letters). Every failure is quiet: no network → stored copies; nothing stored → no packs, and the
 *    game simply has no study quests.
 *  - `createLessonDrafts` keeps one lesson in progress per player (UI-local, never in the save file).
 *
 * Paths are relative: the app is served from any sub-path (and from sandboxed frames where fetch fails).
 */
import type { Game } from '../core/game';
import type { ContentIndex, ContentPack, ProfileId } from '../core/types';
import { validateIndex, validatePack, type LearningEngine } from '../core/learning';
import { PACK_NAMES } from '../data/lessonNames';
import type { ContentApi, ContentStatus, LessonDraft, LessonDrafts } from '../ui/app/context';

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export interface ResponseLike { ok: boolean; status: number; text(): Promise<string> }
export type ContentFetch = (url: string, init: { cache: 'no-store'; signal?: AbortSignal }) => Promise<ResponseLike>;
export interface ContentTimers { set(fn: () => void, ms: number): unknown; clear(handle: unknown): void }

export const CONTENT_KEYS = {
  index: 'shimu.content.index',
  pack: (id: string): string => `shimu.pack.${id}`,
  draft: (pid: string): string => `shimu.lesson.${pid}`,
} as const;

/** Numbers of the loader (app layer, not game rules). */
export const CONTENT_TIMING = {
  /** Give up on one request after this long. */
  requestTimeoutMs: 6000,
  /** Coming back to the app after this long refreshes the content. */
  staleAfterMs: 30 * 60 * 1000,
  /** A lesson draft older than this is dropped. */
  draftMaxAgeMs: 3 * 24 * 60 * 60 * 1000,
} as const;

// ───────────── storage that survives quota errors ─────────────

/** Local storage with an in-memory layer: a write that fails (quota, private mode) stays in memory. */
export interface SafeStore { get(k: string): string | null; set(k: string, v: string): boolean; remove(k: string): void }

export function safeStore(storage: StorageLike | null): SafeStore {
  const mem = new Map<string, string>();
  return {
    get(k) {
      if (mem.has(k)) return mem.get(k)!;
      try { return storage ? storage.getItem(k) : null; } catch { return null; }
    },
    set(k, v) {
      try {
        if (!storage) throw new Error('no storage');
        storage.setItem(k, v);
        mem.delete(k);
        return true;
      } catch {
        mem.set(k, v);
        return false;
      }
    },
    remove(k) {
      mem.delete(k);
      try { storage?.removeItem(k); } catch { /* nothing to do */ }
    },
  };
}

const parseJson = (text: string | null): unknown => {
  if (typeof text !== 'string' || !text) return null;
  try { return JSON.parse(text); } catch { return null; }
};

// ───────────── the loader ─────────────

export interface ContentLoaderOptions {
  game: Game;
  learning: LearningEngine;
  fetch: ContentFetch | null;
  storage: StorageLike | null;
  /** Wall clock (ms) for the "stale after 30 minutes" rule. */
  now(): number;
  /** Prefix of the relative paths (default '': `content/index.json` next to the page). */
  base?: string;
  timers?: ContentTimers;
  /**
   * Study quests a child is playing right now (`lessonsOnScreen(ui.get().stack)`): every offer keeps
   * them even when a load took their content away (`game.actions.offerPacks({ inUse })`).
   */
  inUse?(): readonly string[];
}

export interface ContentLoader extends ContentApi {
  status: { get(): ContentStatus; subscribe(fn: () => void): () => void };
  /** First load, then refresh whenever the game day changes. Call once. */
  start(): Promise<void>;
  /** The page became visible again: refresh when the last load is 30 minutes old or more. */
  wake(): void;
  /** Stop listening to the game. */
  dispose(): void;
  /**
   * Offer the loaded packs again, now (no download): call it when a lesson screen closes, so a lesson
   * kept only because it was on screen goes now instead of staying as a card nobody can play.
   * Changes nothing when every open lesson can be played.
   */
  offer(): void;
}

type IndexEntry = ContentIndex['packs'][number];

/** `packs/<id>.json`-style relative file of an index entry (never a URL, an absolute path or `..`). */
function packPath(e: IndexEntry): string {
  const f = typeof e.file === 'string' ? e.file.trim() : '';
  if (f && !/^[a-z][a-z0-9+.-]*:/i.test(f) && !f.startsWith('/') && !f.split('/').includes('..') && !f.includes('\\')) return f;
  return `packs/${e.id}.json`;
}

export function createContentLoader(opts: ContentLoaderOptions): ContentLoader {
  const { game, learning } = opts;
  const store = safeStore(opts.storage);
  const base = opts.base ?? '';
  const timers: ContentTimers | null = opts.timers ?? (typeof setTimeout === 'function'
    ? { set: (fn, ms) => setTimeout(fn, ms), clear: h => clearTimeout(h as ReturnType<typeof setTimeout>) }
    : null);

  let status: ContentStatus = { state: 'loading', packs: 0, updated: null };
  const subs = new Set<() => void>();
  const setStatus = (next: ContentStatus): void => {
    if (next.state === status.state && next.packs === status.packs && next.updated === status.updated) return;
    status = next;
    for (const fn of [...subs]) { try { fn(); } catch (err) { console.error('[content] listener failed', err); } }
  };

  let inFlight: Promise<void> | null = null;
  let again = false;
  let lastLoadAt = -Infinity;
  let loadedSig = '';
  let lastFeed: string | null = null;
  let lastDay = '';
  let unsub: (() => void) | null = null;

  const inUse = (): string[] => {
    try {
      const ids = opts.inUse?.();
      return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
    } catch { return []; }
  };
  const offer = (): void => {
    try { game.actions.offerPacks({ inUse: inUse() }); } catch (err) { console.warn('[content] offerPacks failed', err); }
  };

  /** GET a relative path as text; null on any failure (no network, timeout, HTTP error, sandbox). */
  async function get(path: string): Promise<string | null> {
    const f = opts.fetch;
    if (!f) return null;
    let handle: unknown = null;
    let ctrl: AbortController | null = null;
    try { ctrl = typeof AbortController === 'function' ? new AbortController() : null; } catch { ctrl = null; }
    try {
      const timeout = new Promise<null>(resolve => {
        if (!timers) return;
        handle = timers.set(() => { try { ctrl?.abort(); } catch { /* ignore */ } resolve(null); }, CONTENT_TIMING.requestTimeoutMs);
      });
      const request = (async () => {
        const res = await f(base + path, { cache: 'no-store', ...(ctrl ? { signal: ctrl.signal } : {}) });
        if (!res || !res.ok) return null;
        return await res.text();
      })();
      return await Promise.race([request, timeout]);
    } catch {
      return null;
    } finally {
      if (handle !== null && timers) timers.clear(handle);
    }
  }

  function storedIndex(): ContentIndex | null {
    const v = validateIndex(parseJson(store.get(CONTENT_KEYS.index)));
    return v.ok ? v.index : null;
  }

  function storedPack(id: string): ContentPack | null {
    const v = validatePack(parseJson(store.get(CONTENT_KEYS.pack(id))), PACK_NAMES);
    return v.ok && v.pack.id === id ? v.pack : null;
  }

  async function load(): Promise<void> {
    let failed = false;
    let index: ContentIndex | null = null;
    const indexText = await get('content/index.json');
    if (indexText !== null) {
      const v = validateIndex(parseJson(indexText));
      if (v.ok) {
        index = v.index;
        store.set(CONTENT_KEYS.index, JSON.stringify(v.index));
      } else {
        console.warn('[content] content/index.json is not valid; using the stored copy', v.errors.slice(0, 5));
        failed = true;
      }
    } else {
      failed = true;
    }
    if (!index) index = storedIndex();

    const packs: ContentPack[] = [];
    // listed by the index but not loaded this time (request failed, no usable stored copy): not gone
    const missing: string[] = [];
    for (const entry of index?.packs ?? []) {
      const stored = storedPack(entry.id);
      if (stored && stored.version === entry.version) { packs.push(stored); continue; }
      let pack: ContentPack | null = null;
      if (!failed || indexText !== null) {
        const text = await get(`content/${packPath(entry)}`);
        if (text === null) {
          failed = true;
        } else {
          const v = validatePack(parseJson(text), PACK_NAMES);
          if (v.ok && v.pack.id === entry.id) {
            pack = v.pack;
            if (pack.version !== entry.version) console.warn(`[content] pack ${entry.id}: version ${pack.version}, the index says ${entry.version}`);
            store.set(CONTENT_KEYS.pack(entry.id), JSON.stringify(pack));
          } else {
            console.warn(`[content] pack ${entry.id} is not valid and was left out`, v.ok ? ['its id does not match the index'] : v.errors.slice(0, 5));
          }
        }
      }
      // a pack that could not be fetched (or came back broken) keeps its older stored copy
      if (!pack && stored) { pack = stored; failed = true; }
      if (pack) packs.push(pack);
      else if (!missing.includes(entry.id)) missing.push(entry.id);
    }

    const sig = packs.map(p => `${p.id}@${p.version}`).join(',') + '|' + missing.slice().sort().join(',');
    if (sig !== loadedSig) {
      try { learning.setPacks(packs, { missing }); } catch (err) { console.warn('[content] the learning engine refused the packs', err); }
      loadedSig = sig;
    }
    offer();
    lastLoadAt = opts.now();
    setStatus({
      state: packs.length === 0 ? 'empty' : failed ? 'offline' : 'ready',
      packs: packs.length,
      updated: index?.updated ?? null,
    });

    // the parents' remote feed: applied when it parses (the action itself is idempotent by id)
    const feedText = await get('remote/tasks.json');
    const feedSig = `${game.env().day}|${feedText}`; // (a new day brings the news that waited)
    if (feedText !== null && feedSig !== lastFeed) {
      const feed = parseJson(feedText);
      if (feed && typeof feed === 'object' && !Array.isArray(feed)) {
        try {
          const r = game.actions.applyRemoteFeed(feed);
          if (r.ok) lastFeed = feedSig;
        } catch (err) { console.warn('[content] the remote feed could not be applied', err); }
      }
    }
  }

  function refresh(): Promise<void> {
    if (inFlight) { again = true; return inFlight; }
    inFlight = (async () => {
      try {
        do {
          again = false;
          await load();
        } while (again);
      } catch (err) {
        console.warn('[content] load failed', err);
        if (status.state === 'loading') setStatus({ state: 'empty', packs: 0, updated: null });
      } finally {
        inFlight = null;
      }
    })();
    return inFlight;
  }

  const api: ContentLoader = {
    get: () => status,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    status: {
      get: () => status,
      subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    },
    refresh,
    start() {
      if (!unsub) {
        lastDay = game.env().day;
        unsub = game.store.subscribe(() => {
          const day = game.env().day;
          if (day === lastDay) return;
          lastDay = day;
          void refresh();
        });
      }
      return refresh();
    },
    wake() {
      if (opts.now() - lastLoadAt >= CONTENT_TIMING.staleAfterMs) void refresh();
    },
    dispose() { unsub?.(); unsub = null; },
    offer,
  };
  return api;
}

// ───────────── lessons on screen ─────────────

interface StackLike { id: string; props?: unknown }

/** The study quests of the lesson screens open in a UI stack (`ui.get().stack`). */
export function lessonsOnScreen(stack: readonly StackLike[]): string[] {
  const out: string[] = [];
  for (const e of Array.isArray(stack) ? stack : []) {
    if (e?.id !== 'lesson') continue;
    const quest = (e.props as { quest?: unknown } | undefined)?.quest;
    if (typeof quest === 'string' && quest && !out.includes(quest)) out.push(quest);
  }
  return out;
}

/**
 * Call `onLeft` once each time a lesson screen of a study quest closes (back, the leave dialog,
 * Android back, home, a replaced screen): the loader then offers again without it
 * (`ContentLoader.offer`). Returns the unsubscribe.
 */
export function onLessonLeft(
  ui: { get(): { stack: readonly StackLike[] }; subscribe(fn: (s: { stack: readonly StackLike[] }) => void): () => void },
  onLeft: () => void,
): () => void {
  let open = lessonsOnScreen(ui.get().stack);
  return ui.subscribe(s => {
    const now = lessonsOnScreen(s.stack);
    const left = open.some(id => !now.includes(id));
    open = now;
    if (left) { try { onLeft(); } catch (err) { console.warn('[content] a lesson closed: offer failed', err); } }
  });
}

// ───────────── lesson drafts ─────────────

interface StoredDraft { v: 1; key: string; day: string; at: number; plan: unknown; snapshot: unknown }

export interface LessonDraftOptions {
  storage: StorageLike | null;
  /** Wall clock (ms). */
  now(): number;
  /** The current game day (`game.env().day`). */
  today(): string;
}

/** A quest key without the number of questions an earlier version put in it (skill refs never look like a number). */
const bare = (key: string): string => key.replace(/^([^|]*\|[^|]*\|[^|]*)\|\d+\|/, '$1|');

export function createLessonDrafts(opts: LessonDraftOptions): LessonDrafts {
  const store = safeStore(opts.storage);
  const read = (pid: ProfileId): StoredDraft | null => {
    const raw = parseJson(store.get(CONTENT_KEYS.draft(pid)));
    if (!raw || typeof raw !== 'object') return null;
    const d = raw as Partial<StoredDraft>;
    if (d.v !== 1 || typeof d.key !== 'string' || typeof d.day !== 'string' || typeof d.at !== 'number' || !d.plan || typeof d.plan !== 'object') return null;
    return d as StoredDraft;
  };
  // A quest key written by an earlier version held the number of questions (`id|pack|mode|8|skills`):
  // compare without it, so a lesson begun before an update is still found after it.
  const sameKey = (a: string, b: string): boolean => a === b || bare(a) === bare(b);
  const fresh = (d: StoredDraft): boolean => {
    const age = opts.now() - d.at;
    return d.day === opts.today() && age >= 0 && age <= CONTENT_TIMING.draftMaxAgeMs;
  };
  return {
    saveDraft(pid, questKey, draft: LessonDraft) {
      if (typeof pid !== 'string' || !pid || typeof questKey !== 'string' || !draft || !draft.plan) return;
      const body: StoredDraft = { v: 1, key: questKey, day: opts.today(), at: opts.now(), plan: draft.plan, snapshot: draft.snapshot ?? null };
      let text: string;
      try { text = JSON.stringify(body); } catch { return; }
      store.set(CONTENT_KEYS.draft(pid), text);
    },
    loadDraft(pid, questKey) {
      if (typeof pid !== 'string' || !pid) return null;
      const d = read(pid);
      if (!d) { store.remove(CONTENT_KEYS.draft(pid)); return null; }
      if (!fresh(d)) { store.remove(CONTENT_KEYS.draft(pid)); return null; }
      if (!sameKey(d.key, questKey)) return null;
      return { plan: d.plan as LessonDraft['plan'], snapshot: d.snapshot };
    },
    clearDraft(pid, questKey) {
      if (typeof pid !== 'string' || !pid) return;
      if (questKey !== undefined) {
        const d = read(pid);
        if (d && !sameKey(d.key, questKey)) return;
      }
      store.remove(CONTENT_KEYS.draft(pid));
    },
  };
}
