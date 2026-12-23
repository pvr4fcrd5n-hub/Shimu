/**
 * Who stands on a page of the pop-up book: critters (island friends, the player, the family of the
 * Cuentos de Lunaria, a story's own characters) and paper characters with a face.
 */
import * as THREE from 'three';
import { itemColors, itemModel, npcDef } from '../../data';
import { BOOK_NAMES, type FamilyCast, type RoleId, type RoleLook } from '../../data/stories/family';
import type { ActId, CastLook, MoodId, Story } from '../../data/stories/types';
import { SPECIES_WORDS } from '../../data/stories/words';
import type { AvatarSpec, CritterLook, EquippedOutfit, Hex } from '../../core/types';
import { outfitParts } from '../critter/outfits';
import { Critter, type EmoteId } from '../critter/rig';
import { SPECIES_DEFS } from '../critter/species';
import { Geo, withDetail } from '../kit/geo';
import { hash01 } from '../kit/math';
import { lighten, mix } from '../kit/palette';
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
  /** Its tail beats that many times, rests, and does it again (0 = no more). */
  taps?(n: number): void;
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
  private beats = 0; private beatT = 0;

  constructor(look: CritterLook, wear: (c: Critter) => void, readonly es: string, readonly en: string, seed: number, readonly size = 1, skin?: 'crystal' | 'clouded') {
    this.critter = new Critter(look, { seed, detail: skin ? 0.42 : 0.75, blob: true, shadows: !skin, bare: true });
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

  taps(n: number): void { this.beats = n; this.beatT = -0.9; this.critter.tailBeat = 0; }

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
    if (this.beats) {
      // up, and down at once
      this.beatT += dt;
      const each = 0.46, u = this.beatT / each, k = u % 1;
      if (this.beatT > this.beats * each + 1.5) this.beatT = 0;
      this.critter.tailBeat = u > 0 && u < this.beats ? 0.95 * (k < 0.62 ? Math.sin((k / 0.62) * Math.PI * 0.5) : Math.max(0, 1 - (k - 0.62) / 0.2)) : 0;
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

/**
 * Clothes that only exist in stories, next to the ones of the wardrobe. Over somebody's own `outfit` they take
 * nothing off: where both use one place (a braid and a scarf), what goes on the body is worn together.
 */
const dress = (c: Critter, costume: Readonly<Record<string, Hex[]>>, outfit: EquippedOutfit = {}): void => c.setOutfit(withDetail(c.detail, () => {
  const own: Record<string, string[] | undefined> = {};
  for (const id of Object.values(outfit)) { const model = id && itemModel(id); if (model) own[model] = itemColors(id); }
  const parts = outfitParts(own, c.def), extra = outfitParts({ ...costume }, c.def);
  for (const slot of Object.keys(extra) as (keyof typeof extra)[]) {
    const mine = parts[slot], more = extra[slot]!;
    parts[slot] = mine && more.torso ? { ...mine, torso: new Geo().merge(mine.torso ?? new Geo()).merge(more.torso) } : mine ?? more;
  }
  return parts;
}));

const hex = (c: { getHexString(): string }): Hex => `#${c.getHexString().toUpperCase()}`;

const HSL = { h: 0, s: 0, l: 0 };
/**
 * A relative's fur, from a girl's: `deep` 0 … 1 = how much darker a coat of the same family it is. Skin and
 * wood colours go to caramel (never to grey), fancy ones keep their hue and get richer, and white stays white
 * with a warm (or, for a grandmother, silver) breath.
 */
function kinFur(fur: Hex, deep: number, to: Hex): Hex {
  const c = lighten(fur, 0); c.getHSL(HSL, THREE.SRGBColorSpace);
  const { h, s, l } = HSL;
  if (l > 0.955 || (s < 0.14 && l > 0.7)) return hex(mix(fur, to, 0.05 + deep * 0.1));
  const warm = h < 0.18 || h > 0.9;
  if (l < 0.46) return hex(mix(fur, to, 0.12 + deep * 0.2)); // already dark: the grown-up is the lighter one
  const out = c.setHSL(h, Math.min(0.92, s * (warm ? 0.96 : 0.82)), l * (1 - deep * (warm ? 0.12 : 0.2)), THREE.SRGBColorSpace);
  return hex(warm && l > 0.5 ? mix(out, to, 0.24 + deep * 0.22) : out);
}
/** The hair of somebody with that fur: the same colour, a bit darker. */
const hairOf = (fur: Hex): Hex => {
  const c = lighten(fur, 0); c.getHSL(HSL, THREE.SRGBColorSpace);
  const { h, s, l } = HSL;
  return hex(c.setHSL(h, l > 0.955 || s < 0.05 ? 0.3 : Math.min(0.8, s), l * (l > 0.5 ? 0.8 : 0.72), THREE.SRGBColorSpace));
};
/** A coat that has gone silver with the years, with a breath of the colour it had. */
const silver = (c: Hex, k = 0.68): Hex => hex(mix(lighten(c, 0.3), '#E4E1EE', k));

/**
 * The family round the heroines: each relative takes after one of them (papá after the first twin, mamá and
 * the grandmother after the second, the brother after the cousin), so everybody looks like one family.
 */
function roleLook(role: RoleId, f: FamilyCast): RoleLook {
  const kin = (who: 'a' | 'b' | 'c', fur: (c: Hex) => Hex, eyes: AvatarSpec['eyes'], costume: RoleLook['costume'], size: number, es: string, en: string, accent: (c: Hex) => Hex = c => c): RoleLook => {
    const av = f[who].avatar;
    return { avatar: { ...av, fur: fur(av.fur), accent: accent(av.accent), eyes, marking: undefined, blush: undefined } as AvatarSpec, outfit: {}, costume, size, es, en };
  };
  const cap = (s: string): string => s.charAt(0).toLocaleUpperCase('es-MX') + s.slice(1);
  switch (role) {
    case 'a': case 'b': return { avatar: f[role].avatar, outfit: f[role].outfit, size: 0.92, es: f[role].name, en: 'girl' };
    case 'c': return { avatar: f.c.avatar, outfit: f.c.outfit, costume: { long_braid: [hairOf(f.c.avatar.fur), '#F2768F'] }, size: 1.08, es: f.c.name, en: 'cousin' };
    case 'bro': return kin('c', c => kinFur(c, 0.45, '#D9A87C'), 'oval', { hat_headphones: ['#4E5A8E', '#7FDCE6'], sweater: ['#4FA596', '#FFF3D6'] }, 1.2, f.bro || BOOK_NAMES.bro, 'brother');
    case 'papa': return kin('a', c => kinFur(c, 0.9, '#C98D62'), 'dot', { mustache: [lighten(f.a.avatar.fur, 0).getHSL(HSL, THREE.SRGBColorSpace).l < 0.5 ? '#4F3026' : '#6B4A3C'], vest: ['#4F6BB0', '#FFD978'] }, 1.4, cap(f.pa ? `papá ${f.pa}` : 'papá'), 'dad');
    case 'mama': return kin('b', c => kinFur(c, 0.3, '#EBA070'), 'sparkle', { apron: ['#F2899F', '#FFF6E4'], necklace: ['#FFD25E'] }, 1.29, cap(f.ma ? `mamá ${f.ma}` : 'mamá'), 'mom');
    case 'abuela': return kin('b', c => silver(c), 'oval', { hair_bun: ['#F1EEF7', '#E86A8E'], glasses_round: ['#B08A3C'], granny_shawl: ['#8E7BC9', '#F7D9EC'] }, 1.05, 'La abuela', 'grandmother', c => silver(c, 0.35));
  }
}

const DEFAULT_FUR: Partial<Record<string, string>> = {
  gatito: '#F7C08A', conejito: '#F3E3DA', osito: '#C99168', zorrito: '#F29A5C', ajolote: '#FFB8CE', perrito: '#E3B583', panda: '#FFFFFF', unicornio: '#FDEBFA',
  tortuga: '#9BD08A', castor: '#B4835C', petirrojo: '#A98B7B', capibara: '#C49A6C', mapache: '#A9A4B8', pelicano: '#FFFFFF', colibri: '#6FD3B8', borreguito: '#FFF8EE', zorrillo: '#5A4C6E', armadillo: '#F1CDB0',
  pollito: '#FFE27A', dragoncito: '#8FD6C0', pinguinito: '#5E7FB8', ranita: '#9BE08A',
};

const ROLE_SET: ReadonlySet<string> = new Set<RoleId>(['a', 'b', 'c', 'bro', 'papa', 'mama', 'abuela']);

/** Makes whoever a scene calls `who`; null when there is nobody by that name (a guest without a player). */
export function makeActor(who: string, story: Story, cast: StoryCast, seed: number): StageActor | null {
  const look: CastLook | undefined = story.cast?.[who];
  const outfit = (o: EquippedOutfit | undefined) => (c: Critter): void => wearParts(c, o);
  if (look && 'friend' in look) {
    const n = npcDef(look.friend), w = n && SPECIES_WORDS[n.avatar.species], wear = look.wear ?? n?.outfit;
    if (!n || !w) return null;
    return new CritterActor(n.avatar, look.costume ? c => dress(c, look.costume!, wear) : outfit(wear), look.es ?? `${n.name}: ${w[0]}`, look.en ?? w[1], seed, look.size ?? 1);
  }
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
    return new CritterActor(r.avatar, r.costume ? c => dress(c, r.costume!, r.outfit) : outfit(r.outfit), r.es, r.en, seed, r.size);
  }
  const n = npcDef(who);
  if (!n) return null;
  const w = SPECIES_WORDS[n.avatar.species];
  return new CritterActor(n.avatar, outfit(n.outfit), `${n.name}: ${w[0]}`, w[1], seed);
}
