/**
 * The pop-up book: an open book whose pages stand up. It draws one story, page by page:
 *
 *   load(story, who)   the book closed, in the story's colours
 *   open(page)         the cover swings open and the first scene rises
 *   show(page)         the scene folds down, a leaf turns, the next one rises
 *   close()            everything folds and the cover comes back
 *
 * A story with `theatre` is played like a puppet theatre: when the next page is in the same place no
 * leaf turns; the paper stays up and what changed happens there (whoever moved walks, whoever is new
 * stands up or comes in, whatever is gone folds down).
 *
 * Every call is safe at any moment: while a leaf is turning the last page asked for waits its turn.
 * It only draws; what is read, asked and paid is the screen's business (src/ui/screens/Library.tsx).
 */
import * as THREE from 'three';
import { PROPS, type PropDef } from '../../data/stories/props';
import type { CastAt, PropAt, SceneSpec, Story, StoryPage } from '../../data/stories/types';
import { Geo } from '../kit/geo';
import { Spring, clamp01, damp, easeInOut, hash01, lerp, smoothstep } from '../kit/math';
import { shade } from '../kit/palette';
import { buildModel, hasModel, modelObject } from '../models';
import type { Particles } from '../world/fx';
import { makeActor, type StageActor, type StoryCast } from './actors';
import { BOOK, coverFace } from './book';
import { PageFx } from './pageFx';
import { PAPER, TALL, WIDE, buildPaperProp, buildSet, groundHalf, type PageFormat, type PaperSet } from './paper';

export type { Reader, StoryCast } from './actors';

/** How tall a character of one unit stands on the page. In a theatre there is more round them, and more of them. */
export const ACTOR = 0.5;

// ───────────────────────────── the pieces of a page ─────────────────────────────

/** What makes a prop with moving parts move (bubbles in the cauldron, flames…). */
type Moving = (dt: number, t: number) => void;

/** On the way from where it was to where it goes. */
interface Trip { t: number; T: number; x: number; y: number; z: number; yaw: number; size: number; arc: number; /** Aside, towards the front or the back, while it crosses the stage. */ lane: number; fall?: true }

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
  /** What it is, to know it again on the next page of a theatre: 'moon_mirror', and how it looks right now. */
  id?: string; look?: string;
  trip?: Trip; yawNow: number;
}

/** A place: the painted ground and what stands behind. Pages in the same place share it. */
interface Stage { key: string; set: PaperSet; left: THREE.BufferGeometry; right: THREE.BufferGeometry; pieces: Piece[]; group: THREE.Group }
interface PageBuilt { page: StoryPage; stage: Stage; pieces: Piece[]; group: THREE.Group }

const LOOK_YAW = { front: 0, left: -1.12, right: 1.12, back: Math.PI } as const;

const FOLD = 0.3, TURN_AT = 0.2, TURN = 0.72, RISE_AT = 0.66;
/** Page units a second, for somebody who walks to another place; and the longest and shortest walk. */
const WALK = 0.62, WALK_MAX = 1.9, WALK_MIN = 0.4;
/** The short way round from one heading to another. */
const headingTo = (from: number, to: number): number => { const d = to - from; return Math.atan2(Math.sin(d), Math.cos(d)); };
type Phase = 'closed' | 'opening' | 'open' | 'turning' | 'closing';

const _p = new THREE.Vector3(), _c = new THREE.Color();

/** Something wonderful is happening: the mirror's glass wakes, or little lights fly (stars and names set free). */
const magical = (page: StoryPage): boolean => page.scene.fx === 'lights' || !!page.scene.props?.some(p => p.with?.ripple);

/** What tells a thing apart in its English name: "the little boats" → little, boat. */
const nameWords = (t: string): string[] => t.toLowerCase().split(/[^a-zé]+/).filter(w => w.length > 2 && w !== 'the' && w !== 'and').map(w => w.replace(/([^s])s$/, '$1'));

export class PopupBook {
  readonly group = new THREE.Group();
  /** Everything that lies on the table: shifts sideways as the book opens. */
  private body = new THREE.Group();
  private f: PageFormat = TALL;
  /** The size of the scenery. On the bare stage it is wider and taller than a page, and as tall in both formats: its edges stay behind the frame of the cinema. */
  get scenery(): PageFormat { return this.bare ? { hw: this.f.hw * (this.f === WIDE ? 1.2 : 1.12), hd: this.f.hd, back: TALL.back * 1.12 } : this.f; }
  private story: Story | null = null; private who: StoryCast = { you: null, pet: null };
  private pages = new Map<number, PageBuilt>();
  private stages = new Map<string, Stage>();
  private crowd = new Map<string, number>();
  /** Whoever crosses the stage keeps to the front or to the back of the way, in turns, so nobody walks through anybody. */
  private lanes = 0;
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
  onSound: (what: 'open' | 'turn' | 'pop' | 'close' | 'magic') => void = () => {};

  /** `bare`: only the painted ground and what stands on it, without the book round it (the stage of the cinema). */
  constructor(private particles: Particles, private bare = false) {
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
    this.propCache.clear(); this.crowd.clear();
    this.dropBody();
    this.story = null; this.group.visible = false; this.phase = 'closed'; this.after = null;
    this.fx.set(null);
  }

  private dropPages(): void {
    for (const p of this.pages.values()) {
      for (const q of p.pieces) q.actor?.root.parent?.remove(q.actor.root);
      p.group.parent?.remove(p.group);
    }
    for (const s of this.stages.values()) {
      s.left.dispose(); s.right.dispose();
      for (const q of s.pieces) (q.pivot.children[0] as THREE.Mesh).geometry.dispose();
      s.group.parent?.remove(s.group);
    }
    this.pages.clear(); this.stages.clear(); this.shown = this.old = null;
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
    if (this.bare) {
      const half = (): THREE.Mesh => { const m = new THREE.Mesh(new THREE.BufferGeometry(), PAPER); m.receiveShadow = true; m.position.y = 0.002; return m; };
      this.gl = half(); this.gr = half(); this.sa = half(); this.sb = half();
      this.leftHalf.add(this.gl); this.rightHalf.add(this.gr);
      this.body.add(this.leftHalf, this.rightHalf, this.fx.mesh);
      return;
    }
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

  private propObj(def: PropDef, p: PropAt, key: string): { obj: THREE.Group; h: number; r: number; dyn?: Moving } {
    const color = p.color;
    const have = this.propCache.get(key);
    if (have) return { obj: have.obj.clone(), h: have.h, r: have.r };
    let obj: THREE.Group, dyn: Moving | undefined, lift = 0;
    if (def.paper) { obj = buildPaperProp(def.paper, color, p.with); dyn = obj.userData.update as Moving | undefined; }
    else {
      const model = def.model && hasModel(def.model) ? buildModel(def.model, { ...def.params, ...(color ? { [def.tint ?? 'c0']: color } : {}) }, () => 0.5) : null;
      obj = model ? modelObject(model) : new THREE.Group();
      dyn = obj.userData.update as Moving | undefined;
    }
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
    if (box.min.y < -0.01 && box.min.y > -5) lift = -box.min.y;
    if (lift && !(def.paper && dyn)) for (const c of obj.children) c.position.y += lift; // (a moving paper prop places its own parts)
    const h = size.y, r = Math.max(0.18, Math.min(0.8, Math.max(size.x, size.y) * 0.5));
    // an animated prop belongs to one page only: it is not shared
    if (dyn) return { obj, h, r, dyn };
    this.propCache.set(key, { obj, h, r });
    return { obj: obj.clone(), h, r };
  }

  private actorFor(who: string): StageActor | null {
    const have = this.actors.get(who);
    if (have) return have;
    const a = makeActor(who, this.story!, this.who, 0.13 + hash01(this.actors.size * 3.7 + 1) * 0.8);
    if (a) this.actors.set(who, a);
    return a;
  }

  /** A place's paper, built once. */
  private stageFor(sc: SceneSpec): Stage {
    const key = `${sc.set}:${sc.time ?? 'day'}`, have = this.stages.get(key);
    if (have) return have;
    const f = this.scenery, s = this.story!, set = buildSet(sc.set, sc.time ?? 'day', f, 1 + (hash01(s.id.length * 3.1 + s.title.length) * 40) % 40);
    const group = new THREE.Group();
    const pieces = set.panels.map((p, i): Piece => {
      const pivot = new THREE.Group(), m = new THREE.Mesh(p.geo, p.mat ?? PAPER);
      m.castShadow = i > 0 && !p.mat?.transparent; m.receiveShadow = true;
      if (p.mat?.transparent) m.renderOrder = 3;
      pivot.add(m); pivot.visible = false; group.add(pivot);
      return { pivot, kind: 'panel', spring: new Spring(0, 95, 11), to: 0, delay: i * 0.07, x: 0, y: 0.004, z: p.z * f.hd, yaw: 0, yawNow: 0, size: 1, hy: 0, r: 0, poke: 0, rock: p.rock };
    });
    const st: Stage = { key, set, left: groundHalf(set, f, -1, this.bare), right: groundHalf(set, f, 1, this.bare), pieces, group };
    this.stages.set(key, st);
    return st;
  }

  /** In a theatre everybody keeps one size while the place is the same: bigger when they are few. */
  private scaleIn(sc: SceneSpec): number {
    const key = (q: SceneSpec): string => `${q.set}:${q.time ?? 'day'}`, k = key(sc), have = this.crowd.get(k);
    if (have) return have;
    const n = Math.max(...this.story!.pages.filter(p => key(p.scene) === k).map(p => p.scene.cast?.length ?? 0));
    const v = Math.max(0.82, Math.min(1.08, 1.08 - (n - 3) * 0.065));
    this.crowd.set(k, v);
    return v;
  }

  /** Builds a page's things (once); its characters join when it is shown. */
  private prepare(n: number): PageBuilt | null {
    const s = this.story, page = s?.pages[n - 1];
    if (!s || !page) return null;
    const have = this.pages.get(n);
    if (have) return have;
    const { f } = this, sc = page.scene, unit = ACTOR * (s.theatre ? this.scaleIn(sc) : 1);
    const group = new THREE.Group(), pieces: Piece[] = [];
    const X = (x: number): number => x * f.hw * 0.84, Z = (z: number): number => lerp(-0.5, 0.84, (z + 1) / 2) * f.hd;
    (sc.props ?? []).forEach((p: PropAt, i) => {
      const def = PROPS[p.is];
      if (!def) return;
      const look = `${p.is}:${p.color ?? ''}:${p.with ? JSON.stringify(p.with) : ''}`;
      const { obj, h, r, dyn } = this.propObj(def, p, look), size = def.s * (p.size ?? 1) * unit, pivot = new THREE.Group();
      if (p.tilt) { obj.rotation.z = (-p.tilt * Math.PI) / 180; obj.position.set(Math.sin(obj.rotation.z) * h * 0.5, (1 - Math.cos(obj.rotation.z)) * h * 0.5, 0); }
      pivot.add(obj);
      const yaw = ((p.turn ?? 0) * Math.PI) / 180;
      pieces.push({ pivot, kind: 'prop', spring: new Spring(0, 150, 11), to: 0, delay: 0.16 + i * 0.05, x: X(p.x), y: 0.004 + (p.y ?? 0) * unit, z: Z(p.z), yaw, yawNow: yaw, size, es: def.es, en: def.en, hy: h * size * 0.5, r: r * size, poke: 0, dyn, id: p.is, look });
    });
    (sc.cast ?? []).forEach((c, i) => {
      const a = this.actorFor(c.who); // made ahead of time, so turning the leaf does not stutter
      const size = (c.size ?? 1) * (a?.size ?? 1) * unit, yaw = LOOK_YAW[c.look ?? 'front'] * (a?.paper ? 0.55 : 1);
      pieces.push({ pivot: new THREE.Group(), kind: 'cast', spring: new Spring(0, 170, 11), to: 0, delay: 0.3 + i * 0.09, x: X(c.x), y: 0.004 + (c.y ?? 0) * unit, z: Z(c.z), yaw, yawNow: yaw, size, hy: 0.5 * size, r: 0.42 * size, poke: 0, at: c, id: c.who });
    });
    for (const p of pieces) { p.pivot.visible = false; group.add(p.pivot); }
    const built: PageBuilt = { page, stage: this.stageFor(sc), pieces, group };
    this.pages.set(n, built);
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
      const lean = (-(p.at.tilt ?? 0) * Math.PI) / 180;
      a.root.position.set(Math.sin(lean) * a.h * 0.5, (1 - Math.cos(lean)) * a.h * 0.5, 0); a.root.rotation.set(0, 0, lean); a.root.scale.setScalar(1);
      a.taps?.(p.at.taps ?? 0);
      if (!p.trip) this.act(p);
      const blob = a.root.children.find(o => (o as THREE.Mesh).isMesh && o.renderOrder !== undefined && (o as THREE.Mesh).material instanceof THREE.MeshBasicMaterial);
      if (blob) blob.visible = (p.at.y ?? 0) < 0.12 && !p.at.tilt;
      const sleepy = p.at.does === 'sleep' || p.at.mood === 'sleepy';
      if (b.page.scene.fx !== 'zzz' || sleepy) this.fx.from.push(new THREE.Vector3(p.x, p.y + a.h * p.size * 0.86, p.z));
    }
  }

  /** What the scene says a character does, once it is in its place. */
  private act(p: Piece): void { p.actor?.walk(0); p.actor?.play(p.at?.does ?? 'idle', p.at?.mood); }

  /** From another place to its own: characters walk, things glide with a little hop. */
  private send(p: Piece, from: { x: number; y: number; z: number; yaw: number; size: number }, fall = false): void {
    const d = Math.hypot(p.x - from.x, p.z - from.z), dy = Math.abs(p.y - from.y), walks = p.kind === 'cast';
    p.yawNow = from.yaw;
    if (d < 0.02 && dy < 0.02 && Math.abs(p.size - from.size) < 0.01) { p.trip = undefined; if (walks) this.act(p); return; }
    const T = fall ? 0.7 : walks && d > 0.05 ? Math.min(WALK_MAX, Math.max(WALK_MIN, d / WALK)) : 0.55;
    p.trip = { t: 0, T, ...from, arc: fall ? 0 : walks ? (dy > 0.06 ? 0.16 : 0) : d > 0.12 ? 0.1 : 0, lane: walks && !fall && Math.abs(p.x - from.x) > 0.3 ? (this.lanes++ % 2 ? 0.13 : -0.13) : 0, ...(fall ? { fall: true as const } : {}) };
    if (walks) p.actor?.play('idle');
  }

  /** Where somebody who comes in starts from. */
  private wings(p: Piece): { x: number; y: number; z: number; yaw: number; size: number } | null {
    const from = p.at?.from, { hw, back } = this.f;
    if (!from) return null;
    if (from === 'above' || from === 'below') return { x: p.x, y: from === 'above' ? back * 0.98 : -0.3, z: p.z, yaw: p.yaw, size: p.size };
    const side = from === 'left' ? -1 : 1;
    return { x: side * hw * 0.93, y: p.y, z: p.z, yaw: -side * 1.4, size: p.size };
  }

  /** Whoever comes in from the wings does it one after the other; who goes farthest is first. */
  private enter(pieces: Piece[], wait: number): void {
    const all = pieces.flatMap(p => { const w = this.wings(p); return w ? [{ p, w }] : []; }).sort((a, b) => Math.abs(b.p.x - b.w.x) - Math.abs(a.p.x - a.w.x));
    all.forEach(({ p, w }, i) => { const fall = p.at?.from === 'above'; this.send(p, w, fall); p.wait = wait + (fall ? 0.2 : 0) + i * 0.3; });
  }

  private paint(m: THREE.Mesh, geo: THREE.BufferGeometry | null): void { m.visible = !!geo; if (geo) m.geometry = geo; }

  /** Where the two halves are: k 0 = closed … 1 = open flat. */
  private lay(k: number): void {
    const e = this.bare ? 1 : easeInOut(clamp01(k));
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
    this.paint(this.gl, b.stage.left); this.paint(this.gr, b.stage.right);
    this.leaf.visible = false;
    this.raise(b, 0);
  }

  private raise(b: PageBuilt, wait: number): void {
    this.shown = b;
    this.body.add(b.stage.group, b.group);
    for (const p of b.pieces) { p.trip = undefined; p.yawNow = p.yaw; }
    this.seat(b);
    this.fx.set(b.page.scene.fx ?? null);
    for (const p of [...b.stage.pieces, ...b.pieces]) { p.to = 1; p.spring.x = 0; p.spring.v = 0; p.wait = p.delay + wait; p.pivot.visible = false; }
    this.enter(b.pieces, 0.3 + wait);
    this.idle = 0;
  }

  private rise(b: PageBuilt, wait: number): void { this.raise(b, wait); this.onSound(magical(b.page) ? 'magic' : 'pop'); }

  private fold(b: PageBuilt | null): void { if (b) for (const p of [...b.stage.pieces, ...b.pieces]) p.to = 0; }

  /** The next page of a theatre, in the same place: nothing folds but what is gone. */
  private play(n: number): void {
    const b = this.prepare(n), was = this.shown;
    if (!b || !was) return;
    this.dropOld();
    this.cur = this.want = n;
    this.shown = b; this.old = was;
    this.body.add(b.group);
    const left = was.pieces.filter(p => p.to && p.pivot.visible), fresh: Piece[] = [];
    for (const p of b.pieces) {
      p.trip = undefined;
      // the same character; or the same thing, better if it looks the same, and then the nearest one
      let best: Piece | null = null, bd = Infinity;
      for (const q of left) {
        if (q.kind !== p.kind || q.id !== p.id) continue;
        const d = Math.hypot(q.pivot.position.x - p.x, q.pivot.position.z - p.z) + (q.look === p.look ? 0 : 10);
        if (d < bd) { bd = d; best = q; }
      }
      p.to = 1;
      if (!best) { fresh.push(p); p.spring.x = 0; p.spring.v = 0; p.wait = 0.1 + fresh.length * 0.08; p.pivot.visible = false; continue; }
      left.splice(left.indexOf(best), 1);
      const g = best.pivot, k = Math.max(0.001, best.spring.x), same = best.look === p.look || (p.kind === 'prop' && !!PROPS[p.id as keyof typeof PROPS]?.calm);
      p.spring.x = best.spring.x; p.spring.v = best.spring.v + (same ? 0 : 3.2); p.wait = 0; p.pivot.visible = true;
      p.poke = same ? best.poke : 0.6;
      if (best.actor) { p.actor = best.actor; best.actor = undefined; }
      best.pivot.visible = false; best.to = 0; best.spring.x = 0;
      this.send(p, { x: g.position.x, y: best.trip ? g.position.y : best.y, z: g.position.z, yaw: best.yawNow, size: g.scale.x / k });
    }
    // all the rest leave, also those still waiting to stand up (a quick finger turns the page before they do)
    for (const q of was.pieces) q.to = 0;
    this.seat(b);
    this.enter(fresh, 0.05);
    this.fx.set(b.page.scene.fx ?? null);
    this.idle = 0;
    this.onSound(magical(b.page) && !magical(was.page) ? 'magic' : fresh.length ? 'pop' : 'turn');
  }

  open(n = 1): void {
    if (!this.story || this.phase !== 'closed') { this.show(n); return; }
    const b = this.prepare(n);
    if (!b) return;
    this.phase = 'opening'; this.clock = 0; this.cur = this.want = n;
    this.paint(this.gl, b.stage.left); this.paint(this.gr, b.stage.right);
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
    if (this.story!.theatre && b.stage === was.stage && this.shown === was) { this.play(n); return; }
    this.dropOld();
    this.phase = 'turning'; this.clock = 0; this.dir = n > this.cur ? 1 : -1;
    this.cur = n;
    this.fold(this.shown);
    this.fx.set(null);
    // forward: the right page lifts (old on top, new left one underneath) and uncovers the new right page
    if (this.dir > 0) { this.paint(this.sa, was.stage.right); this.paint(this.sb, b.stage.left); }
    else { this.paint(this.sa, b.stage.right); this.paint(this.sb, was.stage.left); }
    this.onSound('turn');
  }

  close(then?: () => void): void {
    if (!this.story || this.phase === 'closed' || this.phase === 'closing') { then?.(); return; }
    this.after = then ?? null;
    this.phase = 'closing'; this.clock = 0;
    this.dropOld(); this.fold(this.shown); this.fx.set(null);
    this.leaf.visible = false;
    this.onSound('close');
  }

  /** A word of the text was tapped (`en`: in English): whatever has that name on the page jumps ("boats" is every boat, "the pink skunk" the skunk, "tub" the bathtub). */
  point(en: string): boolean {
    let any = false;
    const asked = nameWords(en);
    for (const p of this.shown?.pieces ?? []) if (p.en && nameWords(p.en).some(w => asked.some(a => w.endsWith(a) || a.endsWith(w)))) { this.touch(p); any = true; }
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
      if (c >= (this.bare ? 0.02 : 0.62) && !this.shown) { this.rise(this.pages.get(this.cur)!, 0); }
      if (c >= 0.8) { this.lay(1); this.phase = 'open'; if (this.want !== this.cur) this.turnTo(this.want); }
    } else if (this.phase === 'turning' && this.bare) {
      // no leaf to turn: the old scene folds, the ground is painted again and the next one stands up
      const b = this.pages.get(this.cur)!;
      if (c >= FOLD && this.shown !== b) { this.dropShown(); this.paint(this.gl, b.stage.left); this.paint(this.gr, b.stage.right); this.rise(b, 0); }
      if (c >= FOLD + 0.3) { this.phase = 'open'; if (this.want !== this.cur) this.turnTo(this.want); }
    } else if (this.phase === 'turning') {
      const u = clamp01((c - TURN_AT) / TURN), e = easeInOut(u), b = this.pages.get(this.cur)!;
      if (u > 0 && u < 1) {
        if (!this.leaf.visible) {
          this.leaf.visible = true;
          if (this.dir > 0) this.paint(this.gr, b.stage.right); else this.paint(this.gl, b.stage.left);
        }
        this.leaf.rotation.z = this.dir > 0 ? Math.PI * e : Math.PI * (1 - e);
      } else if (u >= 1 && this.leaf.visible) {
        this.leaf.visible = false;
        this.paint(this.gl, b.stage.left); this.paint(this.gr, b.stage.right);
      }
      if (c >= RISE_AT && this.shown !== b) { this.dropShown(); this.rise(b, 0.08); }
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
    if (this.old) { this.animate(this.old.pieces, dt, t); if (!this.old.pieces.some(p => p.pivot.visible)) this.dropOld(); }
    if (this.shown) { this.animate(this.shown.stage.pieces, dt, t); this.animate(this.shown.pieces, dt, t); }
    this.fx.update(dt, t, this.phase === 'open' || (this.phase === 'turning' && this.shown === this.pages.get(this.cur)) || this.phase === 'opening');
    const set = (this.shown ?? this.pages.get(1))?.stage.set;
    this.lightK = damp(this.lightK, this.isOpen || this.phase === 'opening' ? 1 : 0.55, 3, dt);
    if (set) { this.light.lerp(_c.set(set.light.color), 1 - Math.exp(-4 * dt)); this.lightPower = damp(this.lightPower, set.light.k * this.lightK, 4, dt); }
  }

  /** What was still folding from the page before, in the same place. */
  private dropOld(): void { const o = this.old; if (!o) return; for (const p of o.pieces) { p.pivot.visible = false; p.spring.x = 0; } o.group.parent?.remove(o.group); this.old = null; }
  private dropShown(): void { const o = this.shown; if (!o) return; for (const p of [...o.stage.pieces, ...o.pieces]) { p.pivot.visible = false; p.spring.x = 0; } o.stage.group.parent?.remove(o.stage.group); o.group.parent?.remove(o.group); this.shown = null; }

  private animate(pieces: Piece[], dt: number, t: number): void {
    for (const p of pieces) {
      if (p.to && !p.pivot.visible) { p.wait = (p.wait ?? 0) - dt; if (p.wait > 0) continue; p.pivot.visible = true; }
      const s = p.spring;
      if (p.to) s.step(1, dt); else { if (!p.pivot.visible) continue; s.x = damp(s.x, 0, 26, dt); s.v = 0; }
      const k = Math.max(0.001, s.x);
      if (!p.to && k < 0.03) { p.pivot.visible = false; continue; }
      p.poke = damp(p.poke, 0, 5, dt);
      const g = p.pivot;
      if (p.kind === 'panel') {
        const e = Math.min(1.12, k);
        g.position.set(p.rock ? Math.sin(t * 0.9 + p.z * 9) * 0.022 * p.rock : 0, p.y + (p.rock ? Math.sin(t * 1.4 + p.z * 5) * 0.007 * p.rock : 0), p.z);
        g.rotation.x = (1 - e) * 1.5;
        g.scale.set(1, Math.max(0.04, Math.min(1, k)), 1);
        continue;
      }
      // where it is, and which way it looks: on its way or already there
      let { x, y, z, size } = p, yaw = p.yaw;
      const q = p.trip;
      if (q) {
        q.t += dt;
        const u = clamp01(q.t / q.T), e = q.fall ? u * u : u * u * (3 - 2 * u), dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
        x = lerp(q.x, p.x, e); z = lerp(q.z, p.z, e) + Math.sin(u * Math.PI) * q.lane; y = lerp(q.y, p.y, e) + Math.sin(u * Math.PI) * q.arc; size = lerp(q.size, p.size, smoothstep(0, 1, u));
        if (p.kind === 'cast' && !q.fall && d > 0.05) { if (u < 0.86 && !p.actor?.paper) yaw = Math.atan2(dx, dz); p.actor?.walk(((d / q.T) * 6 * u * (1 - u)) / size); }
        if (u >= 1) { p.trip = undefined; if (p.kind === 'cast') this.act(p); if (q.fall) { s.v -= 5; this.onSound('pop'); } }
      }
      p.yawNow += headingTo(p.yawNow, yaw) * (1 - Math.exp(-9 * dt));
      const wob = p.poke > 0.02 ? Math.sin(p.poke * 14) * 0.16 * p.poke : 0;
      g.position.set(x, y + (p.kind === 'cast' && !q ? Math.max(0, Math.sin(Math.min(1, k) * Math.PI)) * 0.16 * (p.to ? 1 : 0.3) : 0) + (p.kind === 'prop' ? Math.sin(clamp01(p.poke) * Math.PI) * 0.07 : 0), z);
      g.rotation.set((1 - Math.min(1, k)) * 0.5, p.yawNow + (p.kind === 'prop' ? wob : 0), p.kind === 'prop' ? wob * 0.5 : 0);
      g.scale.setScalar(size * k);
      p.dyn?.(dt, t);
      p.actor?.update(dt, t + p.x);
    }
  }

  dispose(): void { this.unload(); this.fx.dispose(); this.group.parent?.remove(this.group); }
}
