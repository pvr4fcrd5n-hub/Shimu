/**
 * Screen registry (lead-owned contract). Each file in src/ui/screens/ registers its screen(s):
 *
 *   defineScreen({ id: 'mail', layout: 'sheet', world: 'explore', component: MailScreen });
 *
 * `src/ui/screens/index.ts` loads every screen module, so adding a screen never touches shared files.
 */
import type { ComponentType } from 'preact';
import type { ViewInsets, WorldMode } from '../../engine/api';
import type { ScreenId, ScreenProps } from './uiState';

export interface ScreenComponentProps<K extends ScreenId> {
  props: ScreenProps[K];
  /** Close this screen. */
  close(): void;
}

export interface ScreenDef<K extends ScreenId = ScreenId> {
  id: K;
  /**
   * full   covers everything (opaque backdrop); the 3D world pauses unless `world` says otherwise
   * sheet  bottom sheet on phones / side panel on tablets: the world stays visible behind
   * modal  centred card over a dimmed world
   * bare   the screen draws its own layout over the live world (dialogue, wardrobe studio, creator)
   */
  layout: 'full' | 'sheet' | 'modal' | 'bare';
  /** What the 3D world does while this screen is on top. Default: 'paused' for full, 'explore' (input off) otherwise. */
  world?: WorldMode;
  /**
   * Screen area (CSS px) this screen covers, so the 3D subject is framed in the free part.
   * Default: sheet = bottom 56% in portrait / right 440 px in landscape; others none.
   */
  insets?: (w: number, h: number) => Partial<ViewInsets>;
  /**
   * This screen celebrates rewards itself (its own burst, counter or reveal): while it is on top the
   * shell shows no "¡Bien hecho! +N" toast for reward events. Moments still queue as usual.
   */
  ownsRewards?: boolean;
  component: ComponentType<ScreenComponentProps<K>>;
}

const registry = new Map<ScreenId, ScreenDef>();
const watchers = new Set<() => void>();
let notifyQueued = false;

export function defineScreen<K extends ScreenId>(def: ScreenDef<K>): void {
  registry.set(def.id, def as unknown as ScreenDef);
  // screen modules load lazily: tell whoever derives state from the registry (the bridge) once per batch
  if (notifyQueued || !watchers.size) return;
  notifyQueued = true;
  queueMicrotask(() => { notifyQueued = false; for (const fn of [...watchers]) fn(); });
}

/** Called (batched) whenever screens were registered after the app started. Returns the unsubscribe. */
export function onScreensDefined(fn: () => void): () => void { watchers.add(fn); return () => { watchers.delete(fn); }; }

export function screenDef(id: ScreenId): ScreenDef | undefined { return registry.get(id); }

export function registeredScreens(): ScreenId[] { return [...registry.keys()]; }
