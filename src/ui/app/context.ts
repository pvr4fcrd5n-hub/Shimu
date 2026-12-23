/**
 * What every screen gets (lead-owned contract): the game (core), the 3D world, audio and the UI state,
 * plus the hooks to read them. Screens read with `useSave`, change things with `app.actions.*`
 * (always through `app.ok(...)` so failures show a kind message) and navigate with `app.ui`.
 */
import { createContext } from 'preact';
import { useContext, useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import type { EventOf } from '../../core/events';
import type { Game, GameActions, Result } from '../../core/game';
import type { SelectorEnv } from '../../core/selectors';
import type { GameEvent, IslandId, Profile, ProfileId, SaveFile, SessionPlan } from '../../core/types';
import type { LearningEngine } from '../../core/learning';
import type { CloudClient } from '../../core/cloud';
import type { ThumbRequest, WorldApi } from '../../engine/api';
import type { audio } from '../../audio';
import type { UiApi, UiState } from './uiState';

export interface App {
  game: Game;
  /** Shortcut for `game.actions`. */
  actions: GameActions;
  world: WorldApi;
  audio: typeof audio;
  ui: UiApi;
  /**
   * Unwrap an action result. On failure it plays the soft error sound, shows the kind Spanish
   * message for the error code as a toast and returns null. An action with nothing to return
   * (`Result<void>`) gives `true`, so `if (!app.ok(...)) return;` is safe for every action.
   *   const loot = app.ok(app.actions.openBox(id)); if (!loot) return;
   */
  ok<T>(result: Result<T>): (T extends void ? true : T) | null;
  /**
   * Read a word or sentence aloud (respects the voice setting): its recording when there is one, else the
   * device's voice. `who`: the friend who says it; `plain`: the line without the player's name, when it has it.
   */
  say(text: string, lang?: 'es' | 'en', opts?: { who?: string; plain?: string }): void;
  /**
   * The learning engine (one per app; `src/app/content.ts` feeds it the packs). Lessons:
   * `buildSession`, `startRun`, `restoreRun`, `summarize`, `checkAnswer`; parent pages: `parentReport`,
   * `skillProgress`, `describeItem`, `lib.packs()`. Writes to a player's learning state go through
   * `app.actions.recordStudyAnswer / markTaught / finishStudy` (docs/LEARNING.md §12).
   */
  learning: LearningEngine;
  /** The family cloud client (status for the parent pages; an unlinked game never makes a request). */
  cloud: CloudClient;
  /** Study content (packs from `content/index.json`): status for the UI and a manual refresh. */
  content: ContentApi;
  /** Lesson drafts (UI-local, never in the save file): resume a lesson after the app was closed. */
  drafts: LessonDrafts;
  /** The photos of Modo foto: kept on this device only, never in the save file nor in the family cloud. */
  photos: PhotoShelf;
}

/** A photo on the shelf. The picture is asked for apart (`PhotoShelf.url`). */
export interface PhotoInfo {
  id: string;
  profile: ProfileId;
  /** When it was taken (ms), on which island and, when there was one near, by which place ("Muelle"). */
  at: number;
  island: IslandId;
  place: string | null;
  /** Who is in it besides the player, with the names they had that day. */
  who: string[];
}

export interface PhotoShelf {
  /** 'loading' until the device's shelf was read; 'memory' = nothing can be kept here (a private window): photos last until the game is closed. */
  state(): 'loading' | 'ready' | 'memory';
  /** How many each player can keep. */
  readonly max: number;
  /** A player's photos, the newest first. */
  list(profile: ProfileId): readonly PhotoInfo[];
  /** Keep a photo: `picture` (JPEG, 1080 px) and a `small` one for the pages (JPEG, 360 px). 'full' = the player has `max` already; 'space' = the device has no room. */
  add(photo: Omit<PhotoInfo, 'id'>, picture: Blob, small: Blob): Promise<{ ok: true; photo: PhotoInfo } | { ok: false; why: 'full' | 'space' }>;
  /** An address for an <img>, or null when the photo is gone. The shelf makes and forgets them. */
  url(id: string, size: 'small' | 'full'): Promise<string | null>;
  remove(id: string): Promise<void>;
  /** Called after every change. Returns the unsubscribe. */
  subscribe(fn: () => void): () => void;
}

/**
 * Study content status. 'loading' = the first load is running; 'ready' = fresh from the network;
 * 'offline' = showing stored copies after a failed request; 'empty' = no packs at all (the game
 * simply has no study quests). `packs` = how many packs are loaded; `updated` = the index's date.
 */
export interface ContentStatus {
  state: 'loading' | 'ready' | 'offline' | 'empty';
  packs: number;
  updated: string | null;
}

export interface ContentApi {
  get(): ContentStatus;
  /** Called after every status change. Returns the unsubscribe. */
  subscribe(fn: () => void): () => void;
  /** Load the index and packs again (quiet on failure; resolves when done). */
  refresh(): Promise<void>;
}

/** A lesson in progress: the plan it was built from and the run's `snapshot()`. */
export interface LessonDraft { plan: SessionPlan; snapshot: unknown }

/**
 * One draft per player, kept in local storage (never in the save file). `questKey`: the card's `key`
 * (`studyQuestKey(quest)`) for a quest, or `practice:<packId>` for extra practice. A draft for another
 * key, another game day, or older than 3 days is dropped on load.
 * Save after EVERY `run.answer()`, `run.next()` and `markTaught` (not only after `next()`), and
 * restore with the player's learning state, so an item answered just before the app closed is never
 * counted twice:
 *   const d = app.drafts.loadDraft(pid, card.key);
 *   const run = d && app.learning.restoreRun(d.plan, d.snapshot, Date.now(), { learning: profile.learning });   // null → start again
 */
export interface LessonDrafts {
  /** Keep (replace) the player's draft. Quiet when storage is full (kept in memory only). */
  saveDraft(profileId: ProfileId, questKey: string, draft: LessonDraft): void;
  /** The player's draft for this key, or null (none, another key, another day, older than 3 days). */
  loadDraft(profileId: ProfileId, questKey: string): LessonDraft | null;
  /** Forget the player's draft (after `finishStudy`). With `questKey`, only when it is that lesson's. */
  clearDraft(profileId: ProfileId, questKey?: string): void;
}

export const AppContext = createContext<App>(null as unknown as App);

export function useApp(): App { return useContext(AppContext); }

/**
 * Derived game data that re-renders when the save changes:
 *   const hudInfo = useSave((save, env) => pid ? hud(save, env, pid) : null, [pid]);
 */
export function useSave<T>(select: (save: SaveFile, env: SelectorEnv) => T, deps: readonly unknown[] = []): T {
  const app = useApp();
  const ref = useRef(select);
  ref.current = select;
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => app.game.store.subscribe(() => bump(0)), [app]);
  const save = app.game.store.get(), env = app.game.env();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ref.current(save, env), [save, env, ...deps]);
}

/** The profile that is playing (null on the title screen). */
export function useProfile(): Profile | null {
  return useSave(save => (save.activeProfile ? save.profiles[save.activeProfile] ?? null : null));
}

export function useProfileId(): ProfileId | null {
  return useSave(save => save.activeProfile);
}

export function useUi<T>(select: (s: UiState) => T): T {
  const app = useApp();
  const ref = useRef(select);
  ref.current = select;
  const [value, setValue] = useState(() => select(app.ui.get()));
  useEffect(() => {
    const sync = (s: UiState): void => setValue(() => ref.current(s));
    sync(app.ui.get());
    return app.ui.subscribe(sync);
  }, [app]);
  return value;
}

/** A player's photos, the newest first; draws again when the shelf changes. */
export function usePhotos(profile: ProfileId | null): readonly PhotoInfo[] {
  const { photos } = useApp();
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => photos.subscribe(() => bump(0)), [photos]);
  return profile ? photos.list(profile) : [];
}

/** Listen to a game event while the component is mounted. */
export function useGameEvent<T extends GameEvent['type']>(type: T, fn: (e: EventOf<T>) => void): void {
  const app = useApp();
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => app.game.bus.onType(type, e => ref.current(e)), [app, type]);
}

/** PNG thumbnail of an item / avatar / NPC rendered by the 3D engine (undefined while it renders). */
export function useThumb(req: ThumbRequest | null | undefined): string | undefined {
  const app = useApp();
  const key = req ? JSON.stringify(req) : '';
  const [url, setUrl] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    if (!req) return;
    let live = true;
    app.world.renderThumb(req).then(u => { if (live) setUrl({ key, url: u }); }).catch(() => { /* keep the placeholder */ });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app, key]);
  return url && url.key === key ? url.url : undefined;
}
