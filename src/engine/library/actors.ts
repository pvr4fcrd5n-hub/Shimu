/**
 * Who stands on a page of the pop-up book: critters (island friends, the player, the family of the
 * Cuentos de Lunaria, a story's own characters) and paper characters with a face.
 */
import * as THREE from 'three';
import { npcDef } from '../../data';
import { BOOK_NAMES, type FamilyCast, type RoleId, type RoleLook } from '../../data/stories/family';
import type { ActId, CastLook, MoodId, Story } from '../../data/stories/types';
import { SPECIES_WORDS } from '../../data/stories/words';
import type { AvatarSpec, CritterLook, EquippedOutfit, Hex } from '../../core/types';
import { outfitParts } from '../critter/outfits';
import { Critter, type EmoteId } from '../critter/rig';
import { SPECIES_DEFS } from '../critter/species';
import { withDetail } from '../kit/geo';
import { hash01 } from '../kit/math';
import { lighten, mix, shade } from '../kit/palette';
import { wearParts } from '../world/actor';
import { CLOUDED, CRYSTAL } from './lunaria';
import { Cutout } from './paper';

export interface Reader { avatar: AvatarSpec; outfit: EquippedOutfit }
export interface StoryCast { you: Reader | null; pet: { look: CritterLook; outfit: EquippedOutfit } | null; family?: FamilyCast }

/** A character of the story, whoever it is. */
export interface StageActor {
  root: THREE.Object3D;
  /** Height at size 1. */
  h: number;
  es: string; en: string;
  /** Its size in every scene, on top of the scene's own. */
  size: number;
  /** A paper character turns its face to a side less than a body does. */
  paper: boolean;
  play(act: ActId, mood?: MoodId): void;
  /** On the way to another place: how fast (own units a second), 0 = there. */
  walk(speed: number): void;
  react(): void;
  update(dt: number, t: number): void;
  dispose(): void;
}

/** Poses that end by themselves are played again after a pause. */
const ONE_SHOT: Partial<Record<ActId, [EmoteId, number]>> = {
  wave: ['wave', 3.4], cheer: ['cheer', 2.2], surprise: ['surprise', 3], nod: ['nod', 2.2], eat: ['eat', 1.9], hop: ['hop', 1.1], spin: ['spin', 2.4], give: ['give', 3], push: ['push', 1.6],
};
const HELD: Partial<Record<ActId, EmoteId>> = { sit: 'sit', sleep: 'sleep', dance: 'dance', think: 'think', sad: 'sad', talk: 'talk' };
const MOOD_POSE: Record<MoodId, ActId> = { happy: 'idle', sad: 'sad', sleepy: 'sleep', surprise: 'surprise', angry: 'think' };

class CritterActor implements StageActor {
  readonly critter: Critter;
  readonly root: THREE.Object3D;
  readonly h: number;
  readonly paper = false;
  private act: ActId = 'idle'; private wait = 0; private n = 0;

  constructor(look: CritterLook, wear: (c: Critter) => void, readonly es: string, readonly en: string, seed: number, readonly size = 1, skin?: 'crystal' | 'clouded') {
    this.critter = new Critter(look, { seed, detail: skin ? 0.42 : 0.75, blob: true, shadows: !skin });
    if (skin) this.critter.setSkin(skin === 'crystal' ? CRYSTAL : CLOUDED);
    wear(this.critter);
    this.root = this.critter.root;
    this.h = SPECIES_DEFS[look.species].scale * 1.02;
  }

  play(act: ActId, mood?: MoodId): void {
    this.act = act === 'idle' && mood ? MOOD_POSE[mood] : act;
    this.wait = 0.25 + hash01(this.h * 9 + this.n++) * 0.6;
    this.critter.happy = mood === 'happy' || act === 'cheer' || act === 'dance' ? 1 : 0;
    const held = HELD[this.act];
    if (held) this.critter.play(held, { hold: true });
    else this.critter.stop();
  }

  walk(speed: number): void { this.critter.speed = speed; }

  react(): void {
    if (this.act === 'sleep') { this.critter.boing(0.1); return; }
    this.critter.play((['hop', 'cheer', 'wave', 'spin'] as EmoteId[])[this.n++ % 4], { hold: false, onEnd: () => { const held = HELD[this.act]; if (held) this.critter.play(held, { hold: true }); } });
    this.critter.boing();
    this.wait = 2;
  }

  update(dt: number, t: number): void {
    const once = ONE_SHOT[this.act];
    if (once && !this.critter.emoting) {
      this.wait -= dt;
      if (this.wait < 0) { this.critter.play(once[0], { hold: false }); this.wait = once[1] * (0.8 + hash01(t) * 0.5); }
    }
    this.critter.update(dt, t);
  }

  dispose(): void { this.critter.dispose(); }
}

class PaperActor implements StageActor {
  readonly root: THREE.Object3D; readonly h: number;
  readonly paper = true;
  constructor(private cut: Cutout, readonly es: string, readonly en: string, readonly size = 1) { this.root = cut.root; this.h = cut.h; }
  play(act: ActId, mood?: MoodId): void { this.cut.play(act, mood); }
  walk(speed: number): void { this.cut.glide = speed > 0.05 ? 1 : 0; }
  react(): void { this.cut.react(); }
  update(dt: number, t: number): void { this.cut.update(dt, t); }
  dispose(): void { this.cut.dispose(); }
}

/** Clothes that only exist in stories, next to the ones of the wardrobe. */
const dress = (c: Critter, costume: Readonly<Record<string, Hex[]>>): void => c.setOutfit(withDetail(c.detail, () => outfitParts({ ...costume }, c.def)));

const hex = (c: { getHexString(): string }): Hex => `#${c.getHexString().toUpperCase()}`;

/**
 * The family round the heroines: each relative takes after one of them (papá after the first twin, mamá and
 * the grandmother after the second, the brother after the cousin), so everybody looks like one family.
 */
function roleLook(role: RoleId, f: FamilyCast): RoleLook {
  const kin = (who: 'a' | 'b' | 'c', fur: (c: Hex) => Hex, eyes: AvatarSpec['eyes'], costume: RoleLook['costume'], size: number, es: string, en: string): RoleLook => {
    const av = f[who].avatar;
    return { avatar: { ...av, fur: fur(av.fur), eyes, marking: undefined, blush: undefined } as AvatarSpec, outfit: {}, costume, size, es, en };
  };
  const cap = (s: string): string => s.charAt(0).toLocaleUpperCase('es-MX') + s.slice(1);
  switch (role) {
    case 'a': case 'b': return { avatar: f[role].avatar, outfit: f[role].outfit, size: 0.92, es: f[role].name, en: 'girl' };
    case 'c': return { avatar: f.c.avatar, outfit: f.c.outfit, size: 1.12, es: f.c.name, en: 'cousin' };
    case 'bro': return kin('c', c => hex(shade(c, 0.2)), 'oval', { hat_headphones: ['#4E5A8E', '#7FDCE6'], sweater: ['#5FA8A0', '#F4F0E4'] }, 1.24, f.bro || BOOK_NAMES.bro, 'brother');
    case 'papa': return kin('a', c => hex(shade(c, 0.26)), 'dot', { mustache: ['#6B4A3C'], vest: ['#5A6FA8', '#FFE27A'] }, 1.34, cap(f.pa ? `papá ${f.pa}` : 'papá'), 'dad');
    case 'mama': return kin('b', c => hex(mix(c, '#E8A07A', 0.32)), 'sparkle', { apron: ['#F28CA8', '#FFF6E4'], necklace: ['#FFD25E'] }, 1.26, cap(f.ma ? `mamá ${f.ma}` : 'mamá'), 'mom');
    case 'abuela': return kin('b', c => hex(lighten(mix(c, '#D9D6E6', 0.6), 0.45)), 'oval', { hair_bun: ['#F4F2FA', '#E86A8E'], glasses_round: ['#B08A3C'], granny_shawl: ['#8E7BC9', '#F7D9EC'] }, 1.08, 'La abuela', 'grandmother');
  }
}

const DEFAULT_FUR: Partial<Record<string, string>> = {
  gatito: '#F7C08A', conejito: '#F3E3DA', osito: '#C99168', zorrito: '#F29A5C', ajolote: '#FFB8CE', perrito: '#E3B583', panda: '#FFFFFF', unicornio: '#FDEBFA',
  tortuga: '#9BD08A', castor: '#B4835C', petirrojo: '#A98B7B', capibara: '#C49A6C', mapache: '#A9A4B8', pelicano: '#FFFFFF', colibri: '#6FD3B8', borreguito: '#FFF8EE', zorrillo: '#5A4C6E',
  pollito: '#FFE27A', dragoncito: '#8FD6C0', pinguinito: '#5E7FB8', ranita: '#9BE08A',
};

const ROLE_SET: ReadonlySet<string> = new Set<RoleId>(['a', 'b', 'c', 'bro', 'papa', 'mama', 'abuela']);

/** Makes whoever a scene calls `who`; null when there is nobody by that name (a guest without a player). */
export function makeActor(who: string, story: Story, cast: StoryCast, seed: number): StageActor | null {
  const look: CastLook | undefined = story.cast?.[who];
  const outfit = (o: EquippedOutfit | undefined) => (c: Critter): void => wearParts(c, o);
  if (look) {
    const size = look.size ?? 1;
    if ('cutout' in look) return new PaperActor(new Cutout(look.cutout, look.color, seed), look.es, look.en, size);
    const fur = look.fur ?? DEFAULT_FUR[look.critter] ?? '#F2B48A';
    return new CritterActor({ species: look.critter, fur, belly: look.belly ?? '#FFF3E0', accent: look.accent ?? '#FF9CC0', eyes: look.eyes ?? 'oval' },
      look.costume ? c => dress(c, look.costume!) : outfit(look.outfit), look.es, look.en, seed, size, look.skin);
  }
  if (who === 'lumi') return new PaperActor(new Cutout('lumi', '#FFD96B', seed), 'Lumi, la estrellita', 'little star');
  if (who === 'you') return cast.you ? new CritterActor(cast.you.avatar, outfit(cast.you.outfit), '¡Eres tú!', 'you', seed) : null;
  if (who === 'pet') return cast.pet ? new CritterActor(cast.pet.look, outfit(cast.pet.outfit), 'mascota', 'pet', seed) : null;
  if (cast.family && ROLE_SET.has(who)) {
    const r = roleLook(who as RoleId, cast.family);
    return new CritterActor(r.avatar, r.costume ? c => dress(c, r.costume!) : outfit(r.outfit), r.es, r.en, seed, r.size);
  }
  const n = npcDef(who);
  if (!n) return null;
  const w = SPECIES_WORDS[n.avatar.species];
  return new CritterActor(n.avatar, outfit(n.outfit), `${n.name}: ${w[0]}`, w[1], seed);
}
