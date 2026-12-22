/**
 * The pop-up book: an open book whose pages stand up. It draws one story, page by page:
 *
 *   load(story, who)   the book closed, in the story's colours
 *   open(page)         the cover swings open and the first scene rises
 *   show(page)         the scene folds down, a leaf turns, the next one rises
 *   close()            everything folds and the cover comes back
 *
 * Every call is safe at any moment: while a leaf is turning the last page asked for waits its turn.
 * It only draws; what is read, asked and paid is the screen's business (src/ui/screens/Library.tsx).
 */
import * as THREE from 'three';
import { npcDef } from '../../data';
import { PROPS, type PropDef } from '../../data/stories/props';
import type { ActId, CastAt, CastLook, MoodId, PropAt, SceneFx, Story, StoryPage } from '../../data/stories/types';
import { SPECIES_WORDS } from '../../data/stories/words';
import type { AvatarSpec, CritterLook, EquippedOutfit } from '../../core/types';
import { Critter, type EmoteId } from '../critter/rig';
import { SPECIES_DEFS } from '../critter/species';
import { Geo } from '../kit/geo';
import { softMaterial } from '../kit/material';
import { Spring, clamp01, damp, easeInOut, hash01, lerp, smoothstep } from '../kit/math';
import { shade } from '../kit/palette';
import { buildModel, hasModel, modelObject } from '../models';
import { wearParts } from '../world/actor';
import type { Particles } from '../world/fx';
import { BOOK, coverFace } from './book';
import { Cutout, PAPER, TALL, WIDE, buildPaperProp, buildSet, groundHalf, type PageFormat, type PaperSet } from './paper';

/** How tall a character of one unit stands on the page. */
export const ACTOR = 0.5;

export interface Reader { avatar: AvatarSpec; outfit: EquippedOutfit }
export interface StoryCast { you: Reader | null; pet: { look: CritterLook; outfit: EquippedOutfit } | null }

// ───────────────────────────── characters ─────────────────────────────

/** A character of the story, whoever it is. */
interface StageActor {
  root: THREE.Object3D;
  /** Height at size 1. */
  h: number;
  es: string; en: string;
  play(act: ActId, mood?: MoodId): void;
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
  private act: ActId = 'idle'; private wait = 0; private n = 0;

  constructor(look: CritterLook, outfit: EquippedOutfit | undefined, readonly es: string, readonly en: string, seed: number) {
    this.critter = new Critter(look, { seed, detail: 0.75, blob: true, shadows: true });
    wearParts(this.critter, outfit);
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
  constructor(private cut: Cutout, readonly es: string, readonly en: string) { this.root = cut.root; this.h = cut.h; }
  play(act: ActId, mood?: MoodId): void { this.cut.play(act, mood); }
  react(): void { this.cut.react(); }
  update(dt: number, t: number): void { this.cut.update(dt, t); }
  dispose(): void { this.cut.dispose(); }
}

// ───────────────────────────── things in the air ─────────────────────────────

const FX_MAT = softMaterial({ wrap: 0.6, selfGlow: 0.55, side: THREE.DoubleSide });
const FX_N = 30;
const FX_COLORS: Record<SceneFx, string[]> = {
  stars: ['#FFE27A', '#FFF6CF', '#FFD25E'], snow: ['#FFFFFF', '#EEF5FF'], rain: ['#9ADCF7', '#C4EDFC'], bubbles: ['#D9F7FF', '#FFFFFF', '#B8ECF7'],
  petals: ['#FF9CC0', '#FFC4D8', '#FFE0EA'], leaves: ['#8FD67E', '#F7C35C', '#F59A6A'], fireflies: ['#FFF08A', '#E9FF9E'], sparkles: ['#FFFFFF', '#FFE98A', '#C9B4F4'],
  hearts: ['#FF8FB4', '#FFB8D2', '#F0606A'], notes: ['#8E7BC9', '#3FAFC0', '#E86A9E'], zzz: ['#FFFFFF', '#D9DCFF'],
  lights: ['#FFE27A', '#FFF3C4', '#FFC94F'], dust: ['#FFF6DA', '#FFE9B8'], mist: ['#FFFFFF', '#E3EAFF'],
};
const fxGeo = new Map<string, THREE.BufferGeometry>();
function shapeOf(kind: SceneFx): THREE.BufferGeometry {
  let geo = fxGeo.get(kind);
  if (geo) return geo;
  const g = new Geo(), c = '#FFFFFF';
  switch (kind) {
    case 'stars': g.star(0.05, 0.02, { c }); break;
    case 'sparkles': g.star(0.045, 0.012, { c }, 4, 0.3, 0.05); break;
    case 'rain': g.ball(1, { s: [0.007, 0.04, 0.007], c }, 6); break;
    case 'petals': g.ball(1, { s: [0.028, 0.005, 0.018], c }, 8); break;
    case 'leaves': g.blade([[-0.035, 0, 0], [0, 0.006, 0], [0.035, 0, 0]], t => 0.018 * Math.sin(Math.PI * Math.min(0.98, t + 0.02)), 0.004, { c }, 6); break;
    case 'hearts': g.heart(0.075, 0.02, { c }); break;
    case 'notes': g.ball(1, { at: [-0.012, 0, 0], s: [0.02, 0.015, 0.01], rot: [0, 0, 0.4], c }, 8); g.box(0.007, 0.07, 0.007, { at: [0.006, 0.035, 0], c }, 0); g.box(0.03, 0.012, 0.007, { at: [0.019, 0.064, 0], rot: [0, 0, -0.4], c }, 0); break;
    case 'zzz': for (const y of [0.032, -0.032]) g.box(0.06, 0.014, 0.012, { at: [0, y, 0], c }, 0.004); g.box(0.075, 0.014, 0.012, { rot: [0, 0, 0.82], c }, 0.004); break;
    default: g.ball(kind === 'bubbles' ? 0.022 : kind === 'fireflies' ? 0.016 : 0.014, { c }, 8);
  }
  geo = g.build();
  fxGeo.set(kind, geo);
  return geo;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** Snow, bubbles, notes… over the page: where each piece is depends only on the time. */
class PageFx {
  readonly mesh: THREE.InstancedMesh;
  private kind: SceneFx | null = null; private next: SceneFx | null = null; private k = 0;
  from: THREE.Vector3[] = [];

  constructor(private f: () => PageFormat) {
    this.mesh = new THREE.InstancedMesh(shapeOf('stars'), FX_MAT, FX_N);
    this.mesh.frustumCulled = false; this.mesh.visible = false;
    for (let i = 0; i < FX_N; i++) this.mesh.setColorAt(i, _c.set('#FFFFFF'));
  }

  set(kind: SceneFx | null): void { this.next = kind; }

  private swap(): void {
    this.kind = this.next;
    if (!this.kind) return;
    this.mesh.geometry = shapeOf(this.kind);
    const cs = FX_COLORS[this.kind];
    for (let i = 0; i < FX_N; i++) this.mesh.setColorAt(i, _c.set(cs[i % cs.length]));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number, t: number, up: boolean): void {
    const same = this.kind === this.next;
    this.k = damp(this.k, up && same && this.kind ? 1 : 0, up ? 3 : 9, dt);
    if (!same && this.k < 0.05) this.swap();
    this.mesh.visible = this.k > 0.02 && !!this.kind;
    if (!this.mesh.visible || !this.kind) return;
    const { hw, hd, back } = this.f(), kind = this.kind, W = hw * 0.9, D = hd * 0.86, H = back * 0.96;
    const n = kind === 'rain' || kind === 'snow' ? FX_N : kind === 'zzz' || kind === 'notes' || kind === 'hearts' ? 9 : kind === 'stars' ? 14 : 20;
    for (let i = 0; i < n; i++) {
      const a = hash01(i * 3.1 + 1), b = hash01(i * 5.7 + 2), c = hash01(i * 9.3 + 3);
      let x = (a * 2 - 1) * W, y = 0, z = lerp(-0.55, 0.9, b) * D, s = 1, rx = 0, ry = 0, rz = 0;
      const fall = (sp: number, sway: number): void => { const u = (t * sp + c) % 1; y = H * (1 - u); x += Math.sin(t * 1.3 + i) * sway * u; s *= smoothstep(0, 0.08, u) * smoothstep(1, 0.93, u); };
      const rise = (sp: number, sway: number, top = H * 0.9): void => { const u = (t * sp + c) % 1; y = 0.04 + top * u; x += Math.sin(t * 1.6 + i * 2) * sway; s *= smoothstep(0, 0.12, u) * smoothstep(1, 0.8, u); };
      switch (kind) {
        case 'snow': fall(0.13 + b * 0.06, 0.12); break;
        case 'rain': fall(0.75 + b * 0.3, 0); break;
        case 'petals': fall(0.1 + b * 0.05, 0.2); rx = t * 2 + i; rz = t * 1.4 + i; break;
        case 'leaves': fall(0.12 + b * 0.05, 0.22); rx = Math.sin(t * 2 + i) * 0.9; ry = t * 1.2 + i; break;
        case 'bubbles': rise(0.12 + b * 0.09, 0.04); s *= 0.6 + a * 1.1; break;
        case 'stars': y = H * lerp(0.42, 0.95, c); z = lerp(-0.6, 0.1, b) * D; s *= 0.55 + 0.5 * Math.abs(Math.sin(t * 1.4 + i * 1.7)); ry = Math.sin(t * 0.8 + i) * 0.7; break;
        case 'fireflies': x += Math.sin(t * 0.7 + i * 2.1) * 0.2; y = 0.12 + H * 0.55 * c + Math.sin(t * 0.9 + i) * 0.08; z += Math.cos(t * 0.6 + i * 1.3) * 0.12; s *= 0.5 + 0.8 * Math.max(0, Math.sin(t * 2.2 + i * 2.4)); break;
        case 'sparkles': { const u = (t * 0.55 + c) % 1, j = Math.floor(t * 0.55 + c); x = (hash01(i * 3.1 + j * 7.7) * 2 - 1) * W; y = 0.08 + H * 0.8 * hash01(i * 1.9 + j * 3.3); s *= Math.sin(u * Math.PI) * 1.2; rz = t + i; break; }
        case 'hearts': case 'notes': case 'zzz': {
          const from = this.from.length ? this.from[i % this.from.length] : null;
          rise(kind === 'zzz' ? 0.2 : 0.24, 0.035, 0.5);
          if (from) { const u = (t * (kind === 'zzz' ? 0.2 : 0.24) + c) % 1; x = from.x + (a - 0.5) * 0.1 + u * (kind === 'zzz' ? 0.16 : (a - 0.5) * 0.5) + Math.sin(t * 2 + i) * 0.02; y += from.y; z = from.z + 0.06; }
          rz = Math.sin(t * 1.6 + i) * 0.3; s *= kind === 'zzz' ? 0.6 + 0.7 * ((t * 0.2 + c) % 1) : 1;
          break;
        }
      }
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.setScalar(Math.max(0.0001, s * this.k)));
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void { this.mesh.dispose(); }
}

// ───────────────────────────── the pieces of a page ─────────────────────────────

/** What makes a prop with moving parts move (bubbles in the cauldron, flames…). */
type Moving = (dt: number, t: number) => void;

interface Piece {
  /** Hinge at the foot of the piece. */
  pivot: THREE.Group;
  kind: 'panel' | 'prop' | 'cast';
  spring: Spring; to: 0 | 1; delay: number;
  /** Seconds left before it rises. */
  wait?: number;
  x: number; y: number; z: number; yaw: number; size: number;
  es?: string; en?: string;
  /** Middle and radius for taps, on the page. */
  hy: number; r: number;
  poke: number;
  rock?: number;
  dyn?: Moving;
  actor?: StageActor;
  at?: CastAt;
}

interface PageBuilt { page: StoryPage; set: PaperSet; left: THREE.BufferGeometry; right: THREE.BufferGeometry; pieces: Piece[]; group: THREE.Group }

const LOOK_YAW = { front: 0, left: -1.12, right: 1.12, back: Math.PI } as const;

const FOLD = 0.3, TURN_AT = 0.2, TURN = 0.72, RISE_AT = 0.66;
type Phase = 'closed' | 'opening' | 'open' | 'turning' | 'closing';

export class PopupBook {
  readonly group = new THREE.Group();
  /** Everything that lies on the table: shifts sideways as the book opens. */
  private body = new THREE.Group();
  private f: PageFormat = TALL;
  private story: Story | null = null; private who: StoryCast = { you: null, pet: null };
  private pages = new Map<number, PageBuilt>();
  private actors = new Map<string, StageActor>();
  private propCache = new Map<string, { obj: THREE.Group; h: number; r: number }>();
  private geos: THREE.BufferGeometry[] = [];
  private leftHalf = new THREE.Group(); private rightHalf = new THREE.Group(); private leaf = new THREE.Group();
  private gl!: THREE.Mesh; private gr!: THREE.Mesh; private sa!: THREE.Mesh; private sb!: THREE.Mesh;
  private phase: Phase = 'closed'; private clock = 0; private dir: 1 | -1 = 1;
  private cur = 0; private want = 0; private shown: PageBuilt | null = null; private old: PageBuilt | null = null;
  private after: (() => void) | null = null;
  private fx = new PageFx(() => this.f);
  private idle = 0;
  private lightK = 0;
  /** The light over the page: warm by day, bluish at night. */
  readonly light = new THREE.Color('#FFF4DE'); lightPower = 0;
  /** Called with the moments worth a sound: a leaf turning, a scene standing up, the book opening or closing. */
  onSound: (what: 'open' | 'turn' | 'pop' | 'close') => void = () => {};

  constructor(private particles: Particles) {
    this.group.add(this.body);
    this.group.visible = false;
  }

  get format(): PageFormat { return this.f; }
  get isOpen(): boolean { return this.phase === 'open' || this.phase === 'turning'; }
  get busy(): boolean { return this.phase !== 'open' && this.phase !== 'closed'; }
  get page(): number { return this.cur; }

  /** Upright or wide pages; the scene on show is built again. */
  setFormat(wide: boolean): void {
    const f = wide ? WIDE : TALL;
    if (f === this.f) return;
    this.f = f;
    if (!this.story) return;
    const page = this.isOpen || this.phase === 'opening' ? Math.max(1, this.want || this.cur) : 0;
    this.dropPages();
    this.buildBody();
    if (page) this.jump(page); else this.lay(0);
  }

  // ───────── building ─────────

  load(story: Story, who: StoryCast): void {
    this.unload();
    this.story = story; this.who = who;
    this.buildBody();
    this.phase = 'closed'; this.cur = 0; this.want = 0; this.lay(0);
    this.group.visible = true;
    this.prepare(1);
  }

  unload(): void {
    this.dropPages();
    for (const a of this.actors.values()) a.dispose();
    this.actors.clear();
    for (const p of this.propCache.values()) p.obj.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    this.propCache.clear();
    this.dropBody();
    this.story = null; this.group.visible = false; this.phase = 'closed'; this.after = null;
    this.fx.set(null);
  }

  private dropPages(): void {
    for (const p of this.pages.values()) {
      p.left.dispose(); p.right.dispose();
      for (const q of p.pieces) { q.actor?.root.parent?.remove(q.actor.root); if (q.kind === 'panel') (q.pivot.children[0] as THREE.Mesh).geometry.dispose(); }
      p.group.parent?.remove(p.group);
    }
    this.pages.clear(); this.shown = this.old = null;
  }

  private dropBody(): void { for (const g of this.geos) g.dispose(); this.geos.length = 0; this.body.clear(); this.leftHalf.clear(); this.rightHalf.clear(); this.leaf.clear(); }

  private mesh(g: Geo | THREE.BufferGeometry, mat: THREE.Material, own = true): THREE.Mesh {
    const geo = g instanceof Geo ? g.build() : g;
    if (own) this.geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  /** The book itself: two thick halves with their covers, the spine, a leaf to turn and the ribbon. */
  private buildBody(): void {
    this.dropBody();
    const s = this.story!, { hw, hd } = this.f, T = 0.075, C = 0.035, look = s.cover, rim = 0.055;
    const build = (side: -1 | 1): Geo => {
      const g = new Geo();
      // pages: three stacked slabs, a bit smaller each, read as a thick block of leaves
      for (let i = 0; i < 3; i++) g.box(hw - 0.004 * i, T / 3 - 0.004, 2 * hd - 0.01 * i, { at: [side * (hw / 2 - 0.002 * i), -T + (i + 0.5) * (T / 3), 0], c: i % 2 ? '#EADCC0' : '#FFF8E6' }, 0.004);
      const f = new Geo(), w = hw + rim, h = 2 * (hd + rim);
      if (side < 0) coverFace(f, look, w, h, C); else f.box(w, h, C, { c: { y: [shade(look.color, 0.16), look.color] } }, C * 0.45);
      g.merge(f, { at: [side * w * 0.5, -T - C / 2, 0], rot: [Math.PI / 2, 0, Math.PI] });
      return g;
    };
    this.leftHalf.add(this.mesh(build(-1), BOOK));
    this.rightHalf.add(this.mesh(build(1), BOOK));
    const sp = new Geo();
    sp.box(0.11, C, 2 * (hd + rim), { at: [0, -T - C / 2, 0], c: shade(look.color, 0.24) }, C * 0.45);
    sp.box(0.034, 0.005, 0.2, { at: [0.16, 0.0, hd + 0.075], rot: [0.42, 0, 0.04], c: '#E8627A' }, 0);
    this.rightHalf.add(this.mesh(sp, BOOK));
    // the painted ground: two halves lie still, two are the faces of the turning leaf
    const blank = (): THREE.Mesh => { const m = new THREE.Mesh(new THREE.BufferGeometry(), PAPER); m.receiveShadow = true; m.position.y = 0.002; return m; };
    this.gl = blank(); this.gr = blank(); this.sa = blank(); this.sb = blank();
    this.leftHalf.add(this.gl); this.rightHalf.add(this.gr);
    const board = new Geo();
    board.box(hw, 0.012, 2 * hd, { at: [hw / 2, 0, 0], c: '#FFF8E6' }, 0.004);
    this.sa.position.y = 0.009; this.sb.position.y = -0.009; this.sb.rotation.z = Math.PI;
    this.leaf.add(this.mesh(board, PAPER), this.sa, this.sb);
    this.leaf.visible = false; this.leaf.position.y = 0.012;
    this.body.add(this.leftHalf, this.rightHalf, this.leaf, this.fx.mesh);
  }

  private propObj(def: PropDef, id: string, color?: string): { obj: THREE.Group; h: number; r: number; dyn?: Moving } {
    const key = `${id}:${color ?? ''}`;
    const have = this.propCache.get(key);
    if (have) return { obj: have.obj.clone(), h: have.h, r: have.r };
    let obj: THREE.Group, dyn: Moving | undefined, lift = 0;
    if (def.paper) obj = buildPaperProp(def.paper, color);
    else {
      const model = def.model && hasModel(def.model) ? buildModel(def.model, { ...def.params, ...(color ? { [def.tint ?? 'c0']: color } : {}) }, () => 0.5) : null;
      obj = model ? modelObject(model) : new THREE.Group();
      dyn = obj.userData.update as Moving | undefined;
    }
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
    if (box.min.y < -0.01 && box.min.y > -5) lift = -box.min.y;
    if (lift) for (const c of obj.children) c.position.y += lift;
    const h = size.y, r = Math.max(0.18, Math.min(0.8, Math.max(size.x, size.y) * 0.5));
    // an animated prop belongs to one page only: it is not shared
    if (dyn) return { obj, h, r, dyn };
    this.propCache.set(key, { obj, h, r });
    return { obj: obj.clone(), h, r };
  }

  private actorFor(who: string): StageActor | null {
    const key = who, have = this.actors.get(key);
    if (have) return have;
    const s = this.story!;
    let a: StageActor | null = null;
    const seed = 0.13 + hash01(this.actors.size * 3.7 + 1) * 0.8;
    const look: CastLook | undefined = s.cast?.[who];
    if (look) {
      if ('cutout' in look) a = new PaperActor(new Cutout(look.cutout, look.color, seed), look.es, look.en);
      else {
        const fur = look.fur ?? DEFAULT_FUR[look.critter] ?? '#F2B48A';
        a = new CritterActor({ species: look.critter, fur, belly: look.belly ?? '#FFF3E0', accent: look.accent ?? '#FF9CC0', eyes: look.eyes ?? 'oval' }, look.outfit, look.es, look.en, seed);
      }
    } else if (who === 'lumi') a = new PaperActor(new Cutout('lumi', '#FFD96B', seed), 'Lumi, la estrellita', 'little star');
    else if (who === 'you') { const y = this.who.you; if (y) a = new CritterActor(y.avatar, y.outfit, '¡Eres tú!', 'you', seed); }
    else if (who === 'pet') { const p = this.who.pet; if (p) a = new CritterActor(p.look, p.outfit, 'mascota', 'pet', seed); }
    else { const n = npcDef(who); if (n) { const w = SPECIES_WORDS[n.avatar.species]; a = new CritterActor(n.avatar, n.outfit, `${n.name}: ${w[0]}`, w[1], seed); } }
    if (a) this.actors.set(key, a);
    return a;
  }

  /** Builds a page's paper and things (once); its characters join when it is shown. */
  private prepare(n: number): PageBuilt | null {
    const s = this.story, page = s?.pages[n - 1];
    if (!s || !page) return null;
    const have = this.pages.get(n);
    if (have) return have;
    const { f } = this, sc = page.scene, set = buildSet(sc.set, sc.time ?? 'day', f, 1 + (hash01(s.id.length * 3.1 + s.title.length) * 40) % 40);
    const group = new THREE.Group(), pieces: Piece[] = [];
    const X = (x: number): number => x * f.hw * 0.84, Z = (z: number): number => lerp(-0.5, 0.84, (z + 1) / 2) * f.hd;
    set.panels.forEach((p, i) => {
      const pivot = new THREE.Group(), m = new THREE.Mesh(p.geo, p.mat ?? PAPER);
      m.castShadow = i > 0; m.receiveShadow = true;
      pivot.add(m);
      pieces.push({ pivot, kind: 'panel', spring: new Spring(0, 95, 11), to: 0, delay: i * 0.07, x: 0, y: 0.004, z: p.z * f.hd, yaw: 0, size: 1, hy: 0, r: 0, poke: 0, rock: p.rock });
    });
    (sc.props ?? []).forEach((p: PropAt, i) => {
      const def = PROPS[p.is];
      if (!def) return;
      const { obj, h, r, dyn } = this.propObj(def, p.is, p.color), size = def.s * (p.size ?? 1) * ACTOR, pivot = new THREE.Group();
      pivot.add(obj);
      pieces.push({ pivot, kind: 'prop', spring: new Spring(0, 150, 11), to: 0, delay: 0.16 + i * 0.05, x: X(p.x), y: 0.004 + (p.y ?? 0) * ACTOR, z: Z(p.z), yaw: ((p.turn ?? 0) * Math.PI) / 180, size, es: def.es, en: def.en, hy: h * size * 0.5, r: r * size, poke: 0, dyn });
    });
    (sc.cast ?? []).forEach((c, i) => {
      const look = s.cast?.[c.who], size = (c.size ?? 1) * (look?.size ?? 1) * ACTOR;
      pieces.push({ pivot: new THREE.Group(), kind: 'cast', spring: new Spring(0, 170, 11), to: 0, delay: 0.3 + i * 0.09, x: X(c.x), y: 0.004 + (c.y ?? 0) * ACTOR, z: Z(c.z), yaw: LOOK_YAW[c.look ?? 'front'] * (look && 'cutout' in look || c.who === 'lumi' ? 0.55 : 1), size, hy: 0.5 * size, r: 0.42 * size, poke: 0, at: c });
    });
    for (const p of pieces) { p.pivot.visible = false; group.add(p.pivot); }
    const built: PageBuilt = { page, set, left: groundHalf(set, f, -1), right: groundHalf(set, f, 1), pieces, group };
    this.pages.set(n, built);
    for (const c of sc.cast ?? []) this.actorFor(c.who); // made ahead of time, so turning the leaf does not stutter
    return built;
  }

  /** The characters come to this page and take their places. */
  private seat(b: PageBuilt): void {
    this.fx.from = [];
    for (const p of b.pieces) {
      if (p.kind !== 'cast' || !p.at) continue;
      const a = this.actorFor(p.at.who);
      if (!a) continue;
      p.actor = a; p.es = a.es; p.en = a.en; p.hy = a.h * p.size * 0.5; p.r = Math.max(0.3, a.h * 0.46) * p.size;
      p.pivot.add(a.root);
      a.root.position.set(0, 0, 0); a.root.rotation.set(0, 0, 0); a.root.scale.setScalar(1);
      a.play(p.at.does ?? 'idle', p.at.mood);
      const blob = a.root.children.find(o => (o as THREE.Mesh).isMesh && o.renderOrder !== undefined && (o as THREE.Mesh).material instanceof THREE.MeshBasicMaterial);
      if (blob) blob.visible = (p.at.y ?? 0) < 0.12;
      const sleepy = p.at.does === 'sleep' || p.at.mood === 'sleepy';
      if (b.page.scene.fx !== 'zzz' || sleepy) this.fx.from.push(new THREE.Vector3(p.x, p.y + a.h * p.size * 0.86, p.z));
    }
  }

  private paint(m: THREE.Mesh, geo: THREE.BufferGeometry | null): void { m.visible = !!geo; if (geo) m.geometry = geo; }

  /** Where the two halves are: k 0 = closed … 1 = open flat. */
  private lay(k: number): void {
    const e = easeInOut(clamp01(k));
    this.leftHalf.rotation.z = -Math.PI * (1 - e);
    // closed, the front half lies on top of the other one
    this.leftHalf.position.y = 0.012 * (1 - e);
    this.body.position.x = -this.f.hw * 0.5 * (1 - e);
  }

  // ───────── moments ─────────

  /** Straight to a page, without turning leaves. */
  private jump(n: number): void {
    const b = this.prepare(n);
    if (!b) return;
    this.cur = this.want = n; this.phase = 'open'; this.lay(1);
    this.paint(this.gl, b.left); this.paint(this.gr, b.right);
    this.leaf.visible = false;
    this.raise(b, 0);
  }

  private raise(b: PageBuilt, wait: number): void {
    this.shown = b;
    this.body.add(b.group);
    this.seat(b);
    this.fx.set(b.page.scene.fx ?? null);
    for (const p of b.pieces) { p.to = 1; p.spring.x = 0; p.spring.v = 0; p.wait = p.delay + wait; p.pivot.visible = false; }
    this.idle = 0;
  }

  private fold(b: PageBuilt | null): void { if (b) for (const p of b.pieces) p.to = 0; }

  open(n = 1): void {
    if (!this.story || this.phase !== 'closed') { this.show(n); return; }
    const b = this.prepare(n);
    if (!b) return;
    this.phase = 'opening'; this.clock = 0; this.cur = this.want = n;
    this.paint(this.gl, b.left); this.paint(this.gr, b.right);
    this.onSound('open');
  }

  show(n: number): void {
    if (!this.story || !this.story.pages[n - 1]) return;
    this.want = n;
    if (this.phase === 'closed') { this.open(n); return; }
    if (this.phase === 'open' && n !== this.cur) this.turnTo(n);
  }

  private turnTo(n: number): void {
    const b = this.prepare(n), was = this.pages.get(this.cur);
    if (!b || !was) return;
    this.phase = 'turning'; this.clock = 0; this.dir = n > this.cur ? 1 : -1;
    this.old = was; this.cur = n;
    this.fold(was);
    this.fx.set(null);
    // forward: the right page lifts (old on top, new left one underneath) and uncovers the new right page
    if (this.dir > 0) { this.paint(this.sa, was.right); this.paint(this.sb, b.left); }
    else { this.paint(this.sa, b.right); this.paint(this.sb, was.left); }
    this.onSound('turn');
  }

  close(then?: () => void): void {
    if (!this.story || this.phase === 'closed' || this.phase === 'closing') { then?.(); return; }
    this.after = then ?? null;
    this.phase = 'closing'; this.clock = 0;
    this.fold(this.shown); this.fx.set(null);
    this.leaf.visible = false;
    this.onSound('close');
  }

  /** A word was tapped in the text: whatever has that name on the page jumps. */
  point(en: string): boolean {
    let any = false;
    const w = en.toLowerCase();
    for (const p of this.shown?.pieces ?? []) if (p.en && (p.en.toLowerCase() === w || p.en.toLowerCase().split(' ').includes(w))) { this.touch(p); any = true; }
    return any;
  }

  /** Everybody on the page is happy (a right answer, the end of the story). */
  cheer(): void {
    for (const p of this.shown?.pieces ?? []) if (p.actor) { p.actor.play('cheer', 'happy'); p.poke = 1; }
    const w = this.group.localToWorld(_p.set(0, 0.5, 0.1));
    this.particles.sparkle(w.x, w.y, w.z, 14);
  }

  private touch(p: Piece): void {
    p.poke = 1; p.spring.v += 2.4;
    p.actor?.react();
    const w = this.body.localToWorld(_p.set(p.x, p.y + p.hy * 1.6, p.z));
    this.particles.sparkle(w.x, w.y, w.z, 5);
  }

  /** What the ray points at, and its little reaction. */
  tap(ray: THREE.Ray): { es: string; en: string } | null {
    if (this.phase !== 'open') return null;
    let best: Piece | null = null, bd = Infinity;
    const c = new THREE.Vector3(), q = new THREE.Vector3();
    for (const p of this.shown?.pieces ?? []) {
      if (!p.en || !p.es || p.spring.x < 0.6) continue;
      this.body.localToWorld(c.set(p.x, p.y + p.hy, p.z));
      const d = ray.closestPointToPoint(c, q).distanceTo(c) / (p.r + 0.05) + (p.kind === 'prop' ? 0.15 : 0);
      if (d < 1.15 && d < bd) { bd = d; best = p; }
    }
    if (!best) return null;
    this.touch(best);
    return { es: best.es!, en: best.en! };
  }

  // ───────── every frame ─────────

  update(dt: number, t: number): void {
    if (!this.group.visible || !this.story) return;
    this.clock += dt;
    const c = this.clock;
    if (this.phase === 'opening') {
      this.lay(c / 0.75);
      if (c >= 0.62 && !this.shown) { this.raise(this.pages.get(this.cur)!, 0); this.onSound('pop'); }
      if (c >= 0.8) { this.lay(1); this.phase = 'open'; if (this.want !== this.cur) this.turnTo(this.want); }
    } else if (this.phase === 'turning') {
      const u = clamp01((c - TURN_AT) / TURN), e = easeInOut(u), b = this.pages.get(this.cur)!;
      if (u > 0 && u < 1) {
        if (!this.leaf.visible) {
          this.leaf.visible = true;
          if (this.dir > 0) this.paint(this.gr, b.right); else this.paint(this.gl, b.left);
        }
        this.leaf.rotation.z = this.dir > 0 ? Math.PI * e : Math.PI * (1 - e);
      } else if (u >= 1 && this.leaf.visible) {
        this.leaf.visible = false;
        this.paint(this.gl, b.left); this.paint(this.gr, b.right);
      }
      if (c >= RISE_AT && this.shown !== b) { this.dropOld(); this.raise(b, 0.08); this.onSound('pop'); }
      if (c >= TURN_AT + TURN + 0.12) { this.phase = 'open'; if (this.want !== this.cur) this.turnTo(this.want); }
    } else if (this.phase === 'closing') {
      const k = clamp01((c - FOLD) / 0.7);
      if (k > 0) { this.dropShown(); this.lay(1 - k); }
      if (k >= 1) { this.phase = 'closed'; this.cur = 0; const f = this.after; this.after = null; f?.(); }
    } else if (this.phase === 'open') {
      // the neighbours are made while the child reads
      this.idle += dt;
      if (this.idle > 0.9) { this.idle = -1e9; this.prepare(this.cur + 1); }
    }
    for (const b of [this.old, this.shown]) if (b) this.animate(b, dt, t);
    this.fx.update(dt, t, this.phase === 'open' || (this.phase === 'turning' && this.shown === this.pages.get(this.cur)) || this.phase === 'opening');
    const set = this.shown?.set ?? this.pages.get(1)?.set;
    this.lightK = damp(this.lightK, this.isOpen || this.phase === 'opening' ? 1 : 0.55, 3, dt);
    if (set) { this.light.lerp(_c.set(set.light.color), 1 - Math.exp(-4 * dt)); this.lightPower = damp(this.lightPower, set.light.k * this.lightK, 4, dt); }
  }

  private dropOld(): void { const o = this.old; if (!o) return; for (const p of o.pieces) { p.pivot.visible = false; p.spring.x = 0; } o.group.parent?.remove(o.group); this.old = null; }
  private dropShown(): void { const o = this.shown; if (!o) return; for (const p of o.pieces) { p.pivot.visible = false; p.spring.x = 0; } o.group.parent?.remove(o.group); this.shown = null; }

  private animate(b: PageBuilt, dt: number, t: number): void {
    for (const p of b.pieces) {
      if (p.to && !p.pivot.visible) { p.wait = (p.wait ?? 0) - dt; if (p.wait > 0) continue; p.pivot.visible = true; }
      const s = p.spring;
      if (p.to) s.step(1, dt); else { s.x = damp(s.x, 0, 15, dt); s.v = 0; }
      const k = Math.max(0.001, s.x);
      if (!p.to && k < 0.03) { p.pivot.visible = false; continue; }
      p.poke = damp(p.poke, 0, 5, dt);
      const g = p.pivot;
      if (p.kind === 'panel') {
        const e = Math.min(1.12, k);
        g.position.set(p.rock ? Math.sin(t * 0.9 + p.z * 9) * 0.022 * p.rock : 0, p.y + (p.rock ? Math.sin(t * 1.4 + p.z * 5) * 0.007 * p.rock : 0), p.z);
        g.rotation.x = (1 - e) * 1.5;
        g.scale.set(1, Math.max(0.04, Math.min(1, k)), 1);
      } else {
        const wob = p.poke > 0.02 ? Math.sin(p.poke * 14) * 0.16 * p.poke : 0;
        g.position.set(p.x, p.y + (p.kind === 'cast' ? Math.max(0, Math.sin(Math.min(1, k) * Math.PI)) * 0.16 * (p.to ? 1 : 0.3) : 0) + (p.kind === 'prop' ? Math.sin(clamp01(p.poke) * Math.PI) * 0.07 : 0), p.z);
        g.rotation.set((1 - Math.min(1, k)) * 0.5, p.yaw + (p.kind === 'prop' ? wob : 0), p.kind === 'prop' ? wob * 0.5 : 0);
        g.scale.setScalar(p.size * k);
        p.dyn?.(dt, t);
        p.actor?.update(dt, t + p.x);
      }
    }
  }

  dispose(): void { this.unload(); this.fx.dispose(); this.group.parent?.remove(this.group); }
}

const DEFAULT_FUR: Partial<Record<string, string>> = {
  gatito: '#F7C08A', conejito: '#F3E3DA', osito: '#C99168', zorrito: '#F29A5C', ajolote: '#FFB8CE', perrito: '#E3B583', panda: '#FFFFFF', unicornio: '#FDEBFA',
  tortuga: '#9BD08A', castor: '#B4835C', petirrojo: '#A98B7B', capibara: '#C49A6C', mapache: '#A9A4B8', pelicano: '#FFFFFF', colibri: '#6FD3B8', borreguito: '#FFF8EE', zorrillo: '#5A4C6E',
  pollito: '#FFE27A', dragoncito: '#8FD6C0', pinguinito: '#5E7FB8', ranita: '#9BE08A',
};
