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
import type { GameEvent, Profile, ProfileId, SaveFile } from '../../core/types';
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
  /** Read a word or sentence aloud (respects the voice setting). */
  say(text: string, lang?: 'es' | 'en'): void;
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
