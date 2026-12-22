/** Small helpers shared by the Mi día screens (Quests, Lighthouse, Map, Friends, Premios). */
import type { Result } from '../../../core/game';
import type { Reward } from '../../../core/types';
import { useApp, useSave, type App } from '../../app/context';
import { isIconName, rewardBurst, type FxPoint, type IconName, type QuestReward, type Tone } from '../../kit';

/** A catalogue icon id, or the fallback when the id is not one of ours. */
export function iconOr(name: string | undefined, fallback: IconName): IconName {
  return name && isIconName(name) ? name : fallback;
}

/** What the picture of a quest reads aloud, for `QuestCard onSpeak`. Nothing while the voice is off. */
export function useReader(): (...parts: (string | undefined)[]) => (() => void) | undefined {
  const app = useApp();
  const on = useSave(s => s.settings.voice);
  return (...parts) => (on ? () => app.say(parts.map(p => p?.trim()).filter(Boolean).map(p => (/[.!?…]$/.test(p!) ? p : `${p}.`)).join(' ')) : undefined);
}

/** Reward chips for a QuestCard (pearls, stars, xp in that order). */
export function rewardChips(r: Reward | undefined): QuestReward[] {
  if (!r) return [];
  const out: QuestReward[] = [];
  if (r.pearls) out.push({ icon: 'pearl', amount: r.pearls, label: 'perlas' });
  if (r.stars) out.push({ icon: 'star', amount: r.stars, label: 'estrellas' });
  if (r.xp) out.push({ icon: 'xp', amount: r.xp, label: 'experiencia' });
  return out;
}

/** Centre of an element now (before it re-renders away). */
export function centerOf(el: Element | null | undefined): FxPoint | undefined {
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return undefined;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Pearls fly to the Perlas chip, stars (a moment later) to the Estrellas chip. */
export function burstReward(from: FxPoint | undefined, r: Reward | null | undefined): void {
  if (!from || !r) return;
  if (r.pearls) rewardBurst({ from, to: 'pearl', icon: 'pearl', amount: r.pearls });
  if (r.stars) {
    const stars = r.stars;
    setTimeout(() => rewardBurst({ from: { x: from.x, y: from.y - 10 }, to: 'star', icon: 'star', amount: stars }), r.pearls ? 260 : 0);
  }
}

/** Icon tone for each task category (the tile colour on the quest card). */
export const CATEGORY_TONE: Record<string, Tone> = {
  hogar: 'peach', estudio: 'sky', lectura: 'lilac', cuerpo: 'leaf', familia: 'berry', creatividad: 'coral', habito: 'honey', otro: 'sky',
};

export const BOX_ICON: Record<string, IconName> = { small: 'boxSmall', medium: 'boxMedium', big: 'boxBig' };
export const BOX_NAME: Record<string, string> = { small: 'Cajita', medium: 'Caja', big: 'Cajota' };

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "12-16" (MM-DD) → "16 de diciembre". */
export function monthDay(mmdd: string): string {
  const [m, d] = mmdd.split('-').map(Number);
  if (!m || !d) return mmdd;
  return `${d} de ${MONTHS[m - 1] ?? ''}`;
}

/**
 * For actions that return `Result<void>` (travel, passQuest…): `app.ok()` hands back `undefined` on
 * success, so a truthiness check would read it as a failure. True when the action worked; on failure
 * the kind error toast is shown and false comes back.
 */
export function worked(app: App, result: Result<unknown>): boolean {
  if (result.ok) return true;
  app.ok(result);
  return false;
}
