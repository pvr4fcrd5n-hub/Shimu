/**
 * What the secrets show over the island now (Secretos): nothing here is saved. The bridge writes it
 * (src/app/secretBridge.ts), the HUD draws it (SecretLayer.tsx); the title tells it that its song was played.
 */
import { useEffect, useState } from 'preact/hooks';
import type { Reward } from '../../../core/types';
import type { PressId } from '../../../data/secrets';

export interface SecretLineShown { key: number; who: string; text: string }
export type SecretCard =
  | { kind: 'secret'; id: string; title: string; line: string; reward: Reward; found: number; total: number }
  | { kind: 'duck'; id: string; name: string; costume: string; found: number; total: number; prize: string | null };

export interface SecretHud {
  /** The extra button of the place where the player stands. */
  near: PressId | null;
  /** Don Pulpo asks for a boot. */
  ask: boolean;
  say: SecretLineShown | null;
  /** A surprise is going on (the next-step card steps aside). */
  scene: boolean;
  cards: SecretCard[];
}

let state: SecretHud = { near: null, ask: false, say: null, scene: false, cards: [] };
const subs = new Set<(s: SecretHud) => void>();

export const secretHud = {
  get: (): SecretHud => state,
  set(patch: Partial<SecretHud>): void {
    if (Object.entries(patch).every(([k, v]) => state[k as keyof SecretHud] === v)) return;
    state = { ...state, ...patch };
    subs.forEach(f => f(state));
  },
  /** Everything away (another player, another island). */
  clear(): void { secretHud.set({ near: null, ask: false, say: null, scene: false }); },
};
export function useSecretHud(): SecretHud {
  const [s, set] = useState(state);
  useEffect(() => { set(state); subs.add(set); return () => { subs.delete(set); }; }, []);
  return s;
}

// ── the song of the title: played before anybody has entered, it waits for whoever enters next ──
let sung = false;
export const singTitle = (): void => { sung = true; };
export const takeTitleSong = (): boolean => { const was = sung; sung = false; return was; };
