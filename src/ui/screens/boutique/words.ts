/** The words of the Boutique's saving, wishing and painting (Catálogo, sheets, Pintar, Tito's Muebles, Zona de papás). */
import { pearlsAway, type WishRow } from '../../../core/catalogue';
import type { WishWhen } from '../../../core/wishes';
import { OUTFIT_MODELS, RIDE_MODELS } from '../../../data/modelKit';
import type { ItemDef } from '../../../core/types';
import { formatNumber } from '../../kit';
import { plural } from '../shop/parts';

/** "Te faltan 80 perlas: como 5 tareas." */
export function awayText(missing: number): string {
  const a = pearlsAway(missing);
  return `Te ${missing === 1 ? 'falta' : 'faltan'} ${plural(missing, 'perla', 'perlas')}: como ${'tasks' in a ? plural(a.tasks, 'tarea', 'tareas') : `${plural(a.days, 'día', 'días')} de tareas y juegos`}.`;
}

/** The same on a button: "Te faltan 30: como 2 tareas". */
export const shortText = (missing: number): string => awayText(missing).replace(/ perlas?:/, ':').replace(/\.$/, '');

const SHOP = { true: 'a la Boutique', false: 'a la Tiendita' } as const;

/** When a wished thing comes, plainly. */
export function whenText(w: WishWhen, clothes: boolean, level: number): string {
  if (w.when === 'here') return clothes ? '¡Ya está en la Boutique!' : '¡Ya está en la Tiendita!';
  if (w.when === 'level') return `Llega ${SHOP[`${clothes}`]} cuando alcances el nivel ${level}`;
  if (w.when === 'season') return 'Llega cuando vuelva su temporada';
  if (w.when === 'queue') return `Llega después de ${w.after.name}`;
  return `Mañana llega ${SHOP[`${clothes}`]}`;
}

/** The same in a few words, for the wish shelf. */
export function whenShort(w: WishWhen, level: number): string {
  return w.when === 'here' ? '¡Ya llegó!' : w.when === 'level' ? `Nivel ${level}` : w.when === 'season' ? 'En su temporada' : w.when === 'queue' ? (w.turn === 1 ? 'Es la siguiente' : 'Llega después') : 'Mañana llega';
}

/** For the grown-ups: "Vestido de Listones (220 perlas), Gorra de Mora (90 perlas)". */
export const wishLine = (list: readonly WishRow[]): string => list.map(w => `${w.name} (${formatNumber(w.price)} perlas)`).join(', ');

/** The name of each part of a piece: its shape's own names; a second one of the same is "Más flores", "Otra bola". */
export function partNames(def: ItemDef): string[] {
  const names = [...OUTFIT_MODELS, ...RIDE_MODELS].find(m => m.id === def.outfit?.model)?.colors ?? [];
  return (def.outfit?.colors ?? []).map((_, i) => {
    const n = names[i];
    if (!n) return `Parte ${i + 1}`;
    const again = /^(.*) (\d)$/.exec(n);
    if (!again) return n.charAt(0).toUpperCase() + n.slice(1);
    const w = again[1]!;
    return `${w.endsWith('s') ? 'Más' : w.endsWith('a') ? 'Otra' : 'Otro'} ${w}`;
  });
}
