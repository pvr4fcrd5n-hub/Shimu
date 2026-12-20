/**
 * Mi mascota: what the screens say and how a pet's summary (`PetInfo`, src/core/selectors.ts)
 * becomes the look the 3D world draws. No rules here: those are in src/core/pet.ts.
 */
import type { PetInfo } from '../../../core/selectors';
import type { PetNeed, PetSpeciesId } from '../../../core/types';
import type { PetLook } from '../../../engine/api';
import type { IconName, Tone } from '../../kit';

/** The pet or the egg as the world shows it (null: this player has none yet). */
export function petLookOf(info: PetInfo | null | undefined): PetLook | null {
  if (!info || info.state === 'none' || !info.species) return null;
  return {
    stage: info.state === 'egg' ? 'egg' : 'pet', species: info.species, variant: info.variant, grow: info.grow,
    outfit: info.outfit, asks: info.state === 'pet' ? info.asks : null,
  };
}

/** An egg nobody chose yet, as it sits on the cushion while the player looks at it. */
export const eggLook = (species: PetSpeciesId): PetLook => ({ stage: 'egg', species, variant: 0, grow: 0, outfit: {}, asks: null });

/** The name on screen (a pet without a name yet is "Tu mascota"). */
export const petName = (info: Pick<PetInfo, 'name'>): string => info.name || 'Tu mascota';

export const NEED_LOOK: Record<PetNeed, { icon: IconName; tone: Tone }> = {
  food: { icon: 'dish', tone: 'peach' },
  clean: { icon: 'shower', tone: 'sky' },
  fun: { icon: 'ball', tone: 'lilac' },
};

/** What the pet says when it would like something, and at rest. Never gendered: it fits every pet. */
export const ASKS: Record<PetNeed, string> = {
  food: '¡Tengo hambre!',
  clean: 'Quiero un baño.',
  fun: '¿Jugamos?',
};
export const IDLE_HAPPY = ['¡Me gusta estar contigo!', '¡Qué bonito día!', '¡Estoy feliz!', '¡Hola, hola!'] as const;
export const IDLE_OK = ['¿Qué hacemos hoy?', 'Hola, hola.', 'Aquí estoy.'] as const;

export const SAYS = {
  yum: '¡Qué rico!',
  love: '¡Mi comida favorita!',
  bathIn: '¡Al agua!',
  bathing: '¡Frota, frota!',
  scrub: '¡Cuánta espuma!',
  rinsed: '¡Quedé brillando!',
  play: '¡Otra vez, otra vez!',
  pat: ['¡Ji, ji!', '¡Qué cosquillas!', '¡Más, más!'],
  trick: '¡Mira lo que sé hacer!',
  gift: '¡Te traje algo!',
  dress: '¿Cómo me veo?',
} as const;

/** Slots a pet wears, as the accessories tray names them. */
export const SLOT_NAME: Record<string, string> = { head: 'Cabeza', face: 'Cara', neck: 'Cuello' };
