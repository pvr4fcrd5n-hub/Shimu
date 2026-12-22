/**
 * The great moments of "El secreto del Faro", each one a little scene played on the island: a colour that jumps out
 * of where it was hiding, the trip up to the lamp, somebody who peeks from behind a rock, the night that stays dark,
 * and the light that at last can be seen. A moment is a generator that is given the seconds of every frame; it
 * emits `storyDone` when the screen may go on, and may go on playing a little after that.
 */
import * as THREE from 'three';
import type { Feel, HiddenId, SceneCue, SparkId } from '../../data/campaign/types';
import type { P3, Shot } from '../story/film';
import { clamp01, easeInOut, easeOut, lerp, smoothstep, TAU } from '../kit/math';
import { Ultra } from '../story/sprite';
import { AIR, SPARKS, type Faro, type Floater, type StoryWorld } from './story';

export type Moment = Generator<undefined, void, number>;

function* wait(s: number): Moment { while (s > 0) s -= yield; }
/** `f` is told how far it is (0 … 1) for `s` seconds. */
function* along(s: number, f: (k: number, dt: number) => void): Moment { let k = 0; while (k < 1) { const dt = yield; k = Math.min(1, k + dt / s); f(k, dt); } }

export function moment(w: StoryWorld, cue: SceneCue, spark: SparkId | HiddenId | null): Moment {
  switch (cue) {
    case 'pop': return pop(w, spark);
    case 'lamp': return lamp(w, spark);
    case 'peek': return peek(w);
    case 'puff': return puff(w);
    case 'dance': return dance(w);
    case 'snore': return snore(w, spark);
    case 'dark': return dark(w);
    case 'beam': return beam(w);
    case 'gift': return gift(w);
    case 'glint': return glint(w);
    case 'bloom': return bloom(w);
  }
}
const done = (w: StoryWorld, cue: SceneCue): void => w.emit('storyDone', { cue });
const tone = (id: SparkId | HiddenId | null): string => SPARKS.find(s => s.id === id)?.colors[0] ?? (id === 'ultra' ? '#D9CCFF' : '#FFE27A');
const at = (v: THREE.Vector3, dx = 0, dy = 0, dz = 0): P3 => [v.x + dx, v.y + dy, v.z + dz];

// ───────────────────────── out of its hiding place ─────────────────────────

/** Where each one was: the place it comes out of, and how it comes. */
function hiding(w: StoryWorld, id: SparkId | HiddenId, to: THREE.Vector3): { from: P3; high: number; span: number; how: 'fall' | 'splash' | 'show' | 'leaf' | 'brew' | 'hop' } {
  const isl = w.isl!, spot = (id2: string) => isl.spots.find(s => s.def.id === id2);
  const p = w.player!;
  if (id === 'rojo') {
    // the tree that was shaken last is the one beside the player
    const tree = isl.spots.filter(s => s.def.service === 'tree').map(s => ({ s, d: Math.hypot(s.x - p.x, s.z - p.z) })).sort((a, b) => a.d - b.d)[0];
    if (tree && tree.d < 6) { const dx = to.x - tree.s.x, dz = to.z - tree.s.z, d = Math.hypot(dx, dz) || 1; return { from: [tree.s.x + (dx / d) * 0.5, tree.s.y + 1.9, tree.s.z + (dz / d) * 0.5], high: 0.25, span: 0.62, how: 'fall' }; }
  }
  if (id === 'azul') { const s = spot('co_fish_pier'), c = s?.def.cast; if (c) return { from: [lerp(c.x, to.x, 0.35), -0.3, lerp(c.z, to.z, 0.35)], high: 2.1, span: 0.95, how: 'splash' }; }
  if (id === 'amarillo') { const s = spot('cinema'); if (s) return { from: [s.x, s.y + 1.5, s.z - 2], high: 1.3, span: 1, how: 'show' }; }
  if (id === 'verde') { const s = spot('giant_tree'); if (s) return { from: [lerp(s.x, to.x, 0.7), s.y + 3.4, lerp(s.z, to.z, 0.7) - 0.4], high: 0, span: 1.9, how: 'leaf' }; }
  if (id === 'violeta') { const s = spot('sh_cauldron'); if (s) return { from: [s.x, s.y + 0.8, s.z - 1.4], high: 1.5, span: 1.05, how: 'brew' }; }
  return { from: [to.x, to.y - 0.7, to.z], high: 0.5, span: 0.5, how: 'hop' };
}

function* pop(w: StoryWorld, id: SparkId | HiddenId | null): Moment {
  const p = w.player;
  if (!id || !p || !w.scene) { yield* wait(0.3); done(w, 'pop'); return; }
  if (id === 'ultra') { yield* drawn(w); return; }
  const here = w.who(id), color = tone(id);
  if (here && here.s.k > 0.5) { // (it was asleep in front of us: a start, and awake)
    here.snore = false; here.s.squeeze(1.3); here.s.jump(2);
    w.particles.sparkle(here.at.x, here.at.y + 0.1, here.at.z, 18, color);
    p.critter.happy = 1;
    yield* wait(0.55); done(w, 'pop'); return;
  }
  const f = w.join(id), c = w.scene, to = new THREE.Vector3(c.x, w.floor(c.x, c.z) + AIR, c.z);
  if (c.npc) to.set(p.x, p.y + 1.4, p.z);
  const h = hiding(w, id, to);
  f.held = true; f.put(...h.from); f.s.bob = 0;
  f.s.feel(h.how === 'leaf' ? 'sleepy' : h.how === 'brew' ? 'sad' : 'wow');
  if (h.how === 'splash') w.particles.spray(h.from[0], 0.05, h.from[2], 26, 1.5, 0);
  if (h.how === 'show') w.particles.burst('stars', h.from[0], h.from[1] - 0.6, h.from[2], 0);
  if (h.how === 'brew') { w.mist.burst(h.from[0], h.from[1] + 0.2, h.from[2], 12, 0.4, 0.9); w.particles.bubbles(h.from[0], h.from[1] + 0.2, h.from[2], 9, 0.4); }
  if (h.how === 'fall') w.particles.leaves(h.from[0], h.from[1] + 0.2, h.from[2], w.floor(to.x, to.z) + 0.05);
  let puffT = 0;
  yield* along(h.span, (k, dt) => {
    const e = h.how === 'fall' ? k * k : h.how === 'leaf' ? easeInOut(k) : easeOut(k) * 0.6 + k * 0.4;
    // a leaf comes down from side to side
    const sway = h.how === 'leaf' ? Math.sin(k * TAU * 1.25) * 0.5 * (1 - k) : 0, spin = h.how === 'show' ? Math.sin(k * TAU) * 0.35 * (1 - k) : 0;
    f.put(lerp(h.from[0], to.x, e) + sway + spin, lerp(h.from[1], to.y, e) + Math.sin(k * Math.PI) * h.high, lerp(h.from[2], to.z, e) + spin * 0.6);
    if ((puffT -= dt) <= 0) { puffT = 0.05; w.particles.sparkle(f.at.x, f.at.y, f.at.z, 1, color); if (h.how === 'brew') w.mist.add(f.at.x, f.at.y - 0.1, f.at.z, { size: 0.2, grow: 0.3, a: 0.6, life: 0.9, tint: 7 }); }
  });
  f.held = false; f.s.bob = 1; f.s.squeeze(h.how === 'leaf' ? 0.4 : 1.2);
  w.particles.sparkle(to.x, to.y, to.z, h.how === 'leaf' ? 6 : 16, color);
  if (h.how === 'splash') w.particles.spray(to.x, to.y - 0.1, to.z, 8, 0.5, 0);
  p.critter.happy = 1; if (h.how !== 'leaf') p.critter.play('surprise');
  yield* wait(0.3);
  done(w, 'pop');
}

// ───────────────────────── small ones ─────────────────────────

function* snore(w: StoryWorld, id: SparkId | HiddenId | null): Moment {
  if (id && w.scene) { const f = w.join(id); f.s.feel('sleepy'); f.snore = true; }
  yield* wait(1.1);
  done(w, 'snore');
}

function* puff(w: StoryWorld): Moment {
  const f = w.who('bruma'), v = f?.at ?? (w.scene ? new THREE.Vector3(w.scene.x, w.floor(w.scene.x, w.scene.z) + AIR, w.scene.z) : null);
  if (v) w.mist.burst(v.x, v.y, v.z, 16, 0.4, 1.2);
  if (f && w.cast.get('bruma') === f) f.s.on = false;
  yield* wait(0.7);
  done(w, 'puff');
}

function* gift(w: StoryWorld): Moment {
  const p = w.player;
  if (w.fan) w.run(down(w)); // (at the end of the finale she comes down with it)
  if (p) { w.particles.sparkle(p.x, p.y + 1, p.z, 16); p.critter.play('cheer'); }
  yield* wait(0.5);
  done(w, 'gift');
}

function* dance(w: StoryWorld): Moment {
  const p = w.player, lights = [...w.cast.values(), ...(w.along ? [w.along] : [])];
  p?.critter.play('dance');
  const friend = w.scene?.npc ? w.guest(w.scene.npc) : null;
  friend?.actor.critter.play('dance');
  const colors = SPARKS.map(s => s.colors[0]);
  yield* along(1.7, (k, dt) => {
    if (p && Math.random() < dt * 9) w.particles.sparkle(p.x + (Math.random() - 0.5) * 1.4, p.y + 0.5 + Math.random() * 0.9, p.z + (Math.random() - 0.5) * 0.8, 1, colors[Math.floor(Math.random() * 7)]);
    if (Math.floor(k * 5) !== Math.floor((k - dt / 1.7) * 5)) for (const f of lights) if (f.s.id === 'lumi') f.s.jump(1.1);
  });
  done(w, 'dance');
}

// ───────────────────────── the light nobody sees ─────────────────────────

/** The stones of the cave, from the left to the right of its mouth: she walks past them (src/data/islands/laguna.ts). */
const STONES: P3[] = [[-5.2, 0, -19.6], [-3.3, 0, -19.4], [-1.9, 0, -19.1], [0.1, 0, -18.9], [2.1, 0, -19.1], [3.6, 0, -19.4], [5.4, 0, -20.2]];

/**
 * Somebody walks among the stones of the cave, and there is nobody: they light up one after another. The first time
 * the light ends beside the player; the second time it goes away, and the last stone takes its time to go out.
 */
function* glint(w: StoryWorld): Moment {
  const p = w.player, isl = w.isl, c = w.scene;
  if (!p || !isl || !c || isl.def.id !== 'numeros') { yield* wait(0.6); done(w, 'glint'); return; }
  const f = w.join('ultra'), leaves = w.met; w.met = true;
  const way = (leaves ? [[c.x, 0, c.z] as P3, ...STONES.slice(0, 4).reverse(), [-6.6, 0, -20.6] as P3] : [...STONES.slice().reverse(), [c.x, 0, c.z] as P3]).map(q => new THREE.Vector3(q[0], w.floor(q[0], q[2]) + AIR, q[2]));
  const path = new THREE.CatmullRomCurve3(way, false, 'centripetal'), v = new THREE.Vector3();
  f.held = true; f.s.on = true;
  if (!leaves) f.put(...way[0]!.toArray());
  w.gaze = f.at;
  // over the player's shoulder, the whole mouth of the cave with its stones
  const g = w.floor(p.x, p.z), aside = c.x > p.x ? -1 : 1;
  const across: Shot = { from: [p.x + aside * 1.5, g + 2.1, Math.max(p.z, -18.4) + 5.2], see: [[-4.6, g + 0.1, -19.8], [4.6, g + 0.1, -19.8], [0, g + 3.4, -20], [p.x, g + 0.2, p.z]], air: 1.04, pace: 2.2, max: 60 };
  w.cam.play(across, 0.7);
  yield* wait(leaves ? 0.2 : 0.4);
  let t = 0, last = 0;
  yield* along(leaves ? 1.6 : 2.1, (k, dt) => {
    const e = leaves ? k * (0.6 + 0.4 * k) : easeOut(k) * 0.35 + k * 0.65;
    path.getPointAt(Math.min(1, e), v); f.put(v.x, v.y, v.z);
    // a narrow light, so that the stones go one by one
    w.spot = { x: v.x, z: v.z, r: 2.1, k: smoothstep(0, 0.12, k) || 0.01 };
    w.dust(f, dt, 5);
    const n = Math.floor(e * 6); if (n !== last) { last = n; w.particles.sparkle(v.x, v.y - 0.3, v.z - 0.4, 2, '#D9CCFF'); }
    if ((t += dt) > 0.4 && !leaves && k > 0.8) { t = -9; p.critter.play('surprise'); }
  });
  if (leaves) {
    w.gone = true; f.s.on = false;
    const s = w.spot!;
    yield* along(0.85, k => { if (w.spot) w.spot = { x: s.x, z: s.z, r: 2.1, k: 1 - easeInOut(k) }; });
    w.spot = { x: 0, z: 0, r: 1, k: 0 }; // (gone, wherever she really is)
  } else { w.spot = null; f.held = false; }
  done(w, 'glint');
  w.gaze = null; w.cam.rest(0.9);
}

/**
 * Seen for the first time: one of the crystals goes on shining by itself; a line of light draws her out of nothing,
 * as if with a pencil; she fills with mother-of-pearl from her feet up, opens her eyes, and sees that we see her.
 */
function* drawn(w: StoryWorld): Moment {
  const p = w.player!, c = w.scene!, isl = w.isl!;
  w.seen = true;
  const f = w.join('ultra'), s = f.s as Ultra, bells = isl.spots.find(q => q.def.id === 'la_chimes');
  const near = bells && Math.hypot(bells.x - p.x, bells.z - p.z) < 6 ? bells : null, g = w.floor(c.x, c.z);
  // the crystal that is still singing: the one nearest to where she is going to be
  const stone = near ? { x: near.x + (c.x > near.x ? 1.02 : -1.02), z: near.z - 1.4 } : { x: c.x, z: c.z };
  // (between the player and the crystals, so that the two of them are in the picture with her)
  const at0 = new THREE.Vector3(c.x, g + AIR + 0.12, c.z);
  f.held = true; f.put(at0.x, at0.y, at0.z); w.lead = f; // (Lumi makes room for her)
  s.byHand = true; s.inked = 0; s.fill = 0; s.line = 1; s.on = true; s.k = 1; s.bob = 0.35; s.feel('sleepy');
  if (near && !w.guest('cuarzo')) w.invite('cuarzo');
  const shy = w.guest('cuarzo'), far = shy && Math.hypot(shy.actor.x - p.x, shy.actor.z - p.z) > 5;
  // Cuarzo has something to say too: he looks on from a little way off (nobody sees him arrive)
  const away = c.x > p.x ? 1 : -1;
  if (shy && far) w.gather([['cuarzo', c.x + away * 1.7, c.z + 0.5]], at0);
  w.gaze = f.at;
  w.spot = { x: stone.x, z: stone.z, r: 0.75, k: 1 };
  w.cam.play({ from: [(p.x + c.x) / 2 - away * 0.35, g + 1.55, c.z + 3.7], see: [[c.x + away * 0.62, g + 1.8, c.z], [c.x - away * 0.55, g + 0.5, c.z], [p.x - away * 0.42, g + 1.15, p.z], [stone.x, g + 1.2, stone.z]], air: 1.1, pace: 3, min: 20 }, 0.7);
  yield* wait(0.65);
  let n = 0;
  yield* along(1.05, k => { s.inked = easeInOut(k); if (Math.floor(k * 9) !== n) { n = Math.floor(k * 9); glitter(w, f.at.x + Math.sin(k * TAU) * 0.27, f.at.y - Math.cos(k * TAU) * 0.27, f.at.z + 0.05, 2, 0.5); } });
  yield* wait(0.12);
  // (and the picture comes closer to see her)
  w.cam.play({ from: [(p.x + c.x) / 2 + away * 0.1, g + 1.45, c.z + 2.9], see: [[c.x + away * 0.42, g + 1.72, c.z], [c.x - away * 0.4, g + 0.72, c.z], [p.x - away * 0.32, g + 1.1, p.z]], air: 1.1, pace: 2.4, min: 18 });
  yield* along(0.75, k => { s.fill = easeInOut(k); });
  s.byHand = false; s.fill = 1; s.squeeze(0.35);
  // she opens her eyes. There is somebody there. They are looking at her!
  s.feel('happy'); yield* wait(0.28);
  s.feel('wow'); p.critter.play('surprise'); p.critter.happy = 1;
  glitter(w, f.at.x, f.at.y, f.at.z, 16, 1.6);
  let rung = 0;
  yield* along(0.55, k => { w.spot = { x: lerp(stone.x, f.at.x, k), z: lerp(stone.z, f.at.z, k), r: lerp(0.8, 7, easeOut(k)), k: 1 }; if (near && Math.floor(k * 4) > rung) { rung = Math.floor(k * 4); w.particles.sparkle(near.x + (rung - 2) * 0.7, w.floor(near.x, near.z) + 1.4, near.z - 1.4, 5, ['#FFB3D6', '#A8F0DE', '#FFE79A', '#BFD8FF'][rung % 4]); } });
  s.bob = 1; f.held = false;
  done(w, 'pop');
  w.gaze = null;
  // who speaks from outside of the picture is who we look at (and what she answers him is said to him)
  let met = false;
  w.speaks = who => {
    const q = who === 'cuarzo' ? w.guest('cuarzo') : null; w.turn(q);
    if (!q) { if (!met) w.cam.play(song(w, p, c, away), 0.8); return; }
    const a = q.actor; met = true;
    w.cam.play({ from: [a.x - away * 1.1, a.y + 1.15, a.z + 3.5], see: [[a.x + away * 0.4, a.y + 0.1, a.z], [f.at.x, f.at.y + 0.5, f.at.z], [a.x, a.y + 1.2, a.z]], air: 1.12, pace: 3.4, min: 20 }, 0.8);
  };
  yield* along(1.6, k => { w.spot = { x: f.at.x, z: f.at.z, r: lerp(7, 4, easeInOut(k)), k: 1 }; });
  w.spot = null;
}

/** Specks of light thrown out from a place: finer than `sparkle`, for when the picture is close. */
function glitter(w: StoryWorld, x: number, y: number, z: number, n: number, v: number): void {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = v * (0.4 + 0.6 * Math.random()); w.particles.one('puff', ['#F4F6FF', '#D9CCFF', '#B7F5E6', '#FFD3F1'][i % 4]!, { x, y, z, vx: Math.cos(a) * q, vy: Math.sin(a) * q + 0.2, vz: (Math.random() - 0.5) * q, grav: -0.3, drag: 2.6, max: 0.7 + Math.random() * 0.5, size: 0.18 + Math.random() * 0.2, grow: 0.08 }); }
}

/** Up to the lamp like the seven before her; but there is no band for her, and when she squeezes in beside Violeta nothing changes. Nothing at all. */
function* neighbours(w: StoryWorld, F: Faro, f: Floater): Moment {
  const p = w.player!, s = f.s, v = w.cast.get('violeta') ?? null, V = 6, color = SPARKS[V]!.colors;
  f.held = true; s.feel('cheer'); w.gaze = f.at; p.critter.play('wave');
  const x0 = side(w, F, f.at);
  const view = (k: number): Shot => w.upright ? winding(F, f.at.y, k) : rising(F, f.at, k, x0);
  w.cam.play(view(0), 0.8); w.sky(19.5, 1.6);
  if (v) { v.held = true; v.s.feel('happy'); }
  yield* wait(0.35);
  const band = F.y - 0.53 + 1.06 * (0.9 - ((V + 0.5) / 7) * 0.88);
  const go = spiral(F, f, 0.12, 1, 1.75, band + 0.12), lead = v ? spiral(F, v, 0.12, 1, 1.6, band + 0.1) : null;
  let t = 0;
  yield* along(2.05, (k, dt) => {
    // (Violeta goes first, to show her the way in)
    if (v && lead) { lead(clamp01(k * 1.16)); if (k > 0.92) v.s.on = false; }
    go(k); s.bob = 1 - k;
    if ((t -= dt) <= 0) { t = 0.05; w.particles.sparkle(f.at.x, f.at.y, f.at.z, 1, Math.random() < 0.5 ? '#D9CCFF' : '#F4F6FF'); if (v?.s.on) w.particles.sparkle(v.at.x, v.at.y, v.at.z, 1, color[0]); }
    w.cam.play(view(k));
  });
  w.lamp?.wink(V); s.feel('shy');
  yield* wait(0.3);
  // excuse me… a small push… there
  w.cam.play({ from: [F.x + 0.9, F.y + 0.25, F.z + 6.2], see: [[F.x - 1.25, F.y + 0.75, F.z + 0.8], [F.x + 1.25, F.y - 0.75, F.z + 0.8]], air: 1.1, pace: 3.4, min: 14 });
  const a = f.at.clone(), in1 = new THREE.Vector3(F.x + 0.34, band + 0.02, F.z + 0.86);
  yield* along(0.35, k => { const e = easeInOut(k); f.put(lerp(a.x, in1.x, e), lerp(a.y, in1.y, e), lerp(a.z, in1.z, e)); s.big = 1 - 0.18 * e; });
  s.squeeze(1.2); w.lamp?.wink(V);
  yield* along(0.42, k => { f.put(in1.x - 0.1 * easeInOut(k) + 0.03 * Math.sin(k * TAU * 2), in1.y, in1.z - 0.06 * k); });
  s.feel('proud');
  yield* wait(0.4);
  s.feel('think');
  // …and nothing. The lamp is as it was
  yield* wait(1.15);
  s.feel('sad');
  done(w, 'lamp');
  w.gaze = null; w.cam.rest(1); w.sky(null, 1.4);
}

// ───────────────────────── the night the whole island was seen ─────────────────────────

/** Where they look on from: the two who will speak nearest to the camera, so that nobody is in front of them, and the path in the middle for the player. */
const ROUND: [string, number, number][] = [
  ['tula', -1.45, -12.1], ['cuarzo', 1.5, -12.0], ['mimi', -1.5, -15.7], ['robin', 1.5, -15.5], ['castor', 2.6, -14.4], ['mora', -2.7, -13.4], ['brisa', -1.4, -14.2], ['', 1.2, -13.9], ['', 0.1, -14.6],
  ['luna', 0.1, -13.1], ['tito', 2.7, -13.0], ['coco', -0.2, -11.7], ['', -2.8, -12.2], ['', 2.8, -11.4], ['', 0.4, -10.4],
];
/** The flower bed at the foot of the Faro (src/data/islands/shimu.ts). */
const BED: P3[] = [[2.75, 0, -18.75], [-2.65, 0, -19.6]];

function* bloom(w: StoryWorld): Moment {
  const F = w.faro, L = w.lamp, p = w.player, isl = w.isl;
  if (!F || !L || !p || !isl) { yield* wait(0.6); done(w, 'bloom'); return; }
  const f = w.join('ultra'), s = f.s, bed = BED.map(q => [q[0], w.floor(q[0], q[2]), q[2]] as P3);
  const box: P3[] = [[F.x, F.y + 1.9, F.z], [F.x, F.y - 1.2, F.z], [F.x + 1.7, F.y, F.z], [F.x - 1.7, F.y, F.z]];
  if (!f.held) { f.held = true; f.put(F.x + 0.24, F.y - 0.42, F.z + 0.8); } // (she never went up: she is up there now)
  s.on = true; s.feel('sleepy'); w.gaze = new THREE.Vector3(F.x, F.y, F.z);
  // night falls, and the lamp holds its breath
  w.sky(21.6, 1.5); w.indoors();
  w.cam.play({ from: [F.x + 1.2, F.y - 1.4, F.z + 9.6], see: box, air: 1.16, pace: 2.4 }, 1);
  yield* wait(0.9);
  L.dim(1); s.feel('think');
  yield* wait(0.75);
  // …and lets it go. Not a sound
  L.dim(0); L.flash(1.15); w.seen = true; s.feel('wow'); s.big = 0.95;
  for (let n = 0; n < 20; n++) { const a = (n / 20) * TAU; w.mist.add(F.x + Math.sin(a) * 1.2, F.y, F.z + Math.cos(a) * 1.2, { vx: Math.sin(a) * 4.4, vz: Math.cos(a) * 4.4, vy: -0.5, size: 0.4, grow: 1.1, a: 0.6, life: 1.1, tint: n % 3 ? 7 : 0 }); }
  w.invite('cuarzo'); w.gather(ROUND, new THREE.Vector3(...bed[0]!)); // (nobody sees them arrive: the picture is up here)
  p.critter.play('surprise');
  yield* wait(0.18);
  w.flood(3.5);
  // up like on a crane, until the island is all in the picture and the ring runs over it
  const end = isl.def.half;
  yield* along(3.5, k => {
    const e = easeInOut(clamp01(k * 1.35)), up = lerp(F.y - 1.4, 25, e);
    w.cam.play({ from: [F.x + lerp(1.2, 3, e), up, F.z + lerp(9.6, 37, e)], pace: 3.4, air: 1.02, max: 66, min: 30,
      see: e < 0.45 ? [[F.x, F.y + 1.6, F.z], [F.x, F.g, F.z + 4], [F.x + 5, F.g, F.z], [F.x - 5, F.g, F.z]] : [[F.x, F.g + 7, F.z - 2], [-end * 0.42, 0, 0], [end * 0.42, 0, 0], [0, 0, 7]] });
  });
  w.cheer('surprise');
  // and down again, to the flowers at the foot of the Faro, where everybody is looking
  // (an upright screen has no room for the flowers of both sides: it stays high, with everything lit)
  w.cam.play(w.upright ? high(F) : garden(w, F, bed), 0.5);
  w.gaze = new THREE.Vector3(...bed[0]!);
  yield* wait(1.1);
  s.feel('shy'); w.cheer('cheer'); p.critter.happy = 1;
  done(w, 'bloom');
  petals(w, F, f, bed);
  // the light stays for as long as they talk about it, and now and then something rises from the flowers
  const all = isl.blooms.filter(b => Math.hypot(b.x - F.x, b.z - (F.z + 5)) < 12), tones = ['#8FFFE6', '#FFF28A', '#FF9BE8', '#D9CCFF'];
  for (;;) {
    const dt = yield;
    if (all.length && Math.random() < dt * 7) { const b = all[Math.floor(Math.random() * all.length)]!; w.particles.one('puff', tones[b.kind % 4]!, { x: b.x, y: b.y + 0.1, z: b.z, vx: (Math.random() - 0.5) * 0.2, vy: 0.45, vz: (Math.random() - 0.5) * 0.2, grav: 0.03, drag: 0.4, flutter: 0.8, max: 2.2, size: 0.3, grow: 0.3 }); }
  }
}

/** She comes out of the lamp, over the rail, to see what she has done. */
function* leansOut(her: Floater, to: THREE.Vector3): Moment {
  yield* wait(0.8);
  const a = her.at.clone();
  yield* along(1.1, k => { const e = easeInOut(k); her.put(lerp(a.x, to.x, e), lerp(a.y, to.y, e) + 0.35 * Math.sin(k * Math.PI), lerp(a.z, to.z, e)); her.s.big = lerp(0.95, 1.15, e); her.s.bob = e; });
}

/** The foot of the Faro with its flowers lit, over the heads of those who look. */
const garden = (w: StoryWorld, F: Faro, bed: P3[]): Shot => ({ from: [F.x + 0.6, F.g + 3.1, F.z + 9.6], pace: 2.8, air: 1.02, max: 62, see: [[bed[0]![0] + 0.9, bed[0]![1], bed[0]![2]], [bed[1]![0] - 0.7, bed[1]![1], bed[1]![2]], [F.x, F.g + 2.6, F.z], [F.x, w.floor(F.x, F.z + 5.4) + 0.1, F.z + 5.4]] });
/** And from behind the flowers, low: the faces of everybody who is looking at them, with the village lit behind. */
const faces = (F: Faro): Shot => ({ from: [F.x - 4.4, F.g + 1.7, F.z + 0.3], pace: 0, air: 1.02, max: 60, min: 24, see: [[F.x - 2.9, F.g - 0.1, F.z + 2.2], [F.x - 2.4, F.g + 0.4, F.z + 8.9], [F.x + 1.8, F.g + 1.1, F.z + 8.1]] });
/** From high up: the Faro, its flowers on both sides, the friends and the village, all lit. */
const high = (F: Faro): Shot => ({ from: [F.x - 5, F.g + 12.8, F.z + 26], pace: 2.8, air: 1.0, max: 62, min: 24, see: [[F.x, F.g + 9, F.z], [F.x + 9, 0, F.z + 6], [F.x - 9, 0, F.z + 6], [F.x, 0, F.z + 17]] });
/** The whole Faro, with everything it has: the seven colours in the sky, and her beside the star. */
const tower = (F: Faro): Shot => ({ from: [F.x - 1.6, F.g + 3.4, F.z + 15.5], pace: 0, air: 1.03, max: 60, min: 24, see: [[F.x, F.g + 10.4, F.z], [F.x + 3.9, F.g - 0.2, F.z + 2.4], [F.x - 3.9, F.g - 0.2, F.z + 2]] });

/**
 * The scenes of the lagoon have a picture of their own: the mouth of the cave, the crystals that sing and the alley
 * stay behind whoever talks (the view of a talk looks along the two who talk, wherever that leads).
 */
export function setting(w: StoryWorld, spot: string): void {
  const p = w.player, c = w.scene, isl = w.isl;
  if (!p || !c || !isl || isl.def.id !== 'numeros') return;
  const g = w.floor(p.x, p.z);
  if (spot === 'la_cave') {
    // she (nothing of her but a light) between the player and the mouth
    const side = p.x > 0 ? -1 : 1, to = isl.nav.nearestOpen(p.x + side * 1.35, p.z - 0.95, 0.8);
    if (to) { c.x = to[0]; c.z = to[1]; }
    const shot: Shot = { from: [p.x - side * 1.0, g + 1.7, p.z + 4.5], see: [[p.x - side * 0.35, g + 0.1, p.z], [c.x + side * 0.55, g + 0.15, c.z], [(p.x + c.x) / 2, g + 2.45, c.z], [0, g + 2.7, -20.2]], air: 1.06, pace: 2.6, min: 22, max: 60 };
    w.speaks = () => w.cam.play(shot, 0.8);
  } else if (spot === 'la_lane') {
    // the alley goes away behind them, with its pins; Cuarzo on the other side of it
    const lane = isl.def.props.find(q => q.id === 'la_lane'); if (!lane || Math.hypot(p.x - lane.x, p.z - lane.z - 3.4) > 5) return;
    const side = p.x > lane.x ? -1 : 1;
    c.x = p.x + side * 1.2; c.z = p.z + 0.15;
    w.gather([['cuarzo', c.x + side * 1.05, c.z - 0.05]], new THREE.Vector3((p.x + c.x) / 2, 0, c.z + 1.1));
    const him = w.guest('cuarzo')?.actor ?? { x: c.x + side * 1.05, z: c.z }, z = Math.max(p.z, c.z), pins: P3 = [lane.x, g + 1.1, lane.z - 3.6];
    const mine: P3 = [p.x - side * 0.5, g + 0.05, p.z], his: P3 = [him.x + side * 0.5, g + 0.05, him.z], over: P3 = [c.x, g + 2.3, c.z];
    const from = (see: P3[]): Shot => clearest(w, [[0, 5.4], [-0.8, 6.2], [0.8, 6.2], [-0.5, 4.4], [0.5, 4.4], [-1.6, 6]].map(([x, far]) => ({ from: [c.x + x!, g + 2.4, z + far!], see, air: 1.05, pace: 2.6, min: 22, max: 66 })));
    // the three of them; on an upright screen, whoever speaks with her in the middle
    const all = from([mine, his, over, pins]), two = from([mine, [c.x + side * 0.45, g + 0.4, c.z], over, pins]), other = from([his, [c.x - side * 0.45, g + 0.4, c.z], over, pins]);
    w.speaks = who => { const q = who === 'cuarzo' ? w.guest('cuarzo') : null; w.turn(q); w.cam.play(!w.upright ? all : q ? other : two, 0.8); };
  } else if (spot === 'la_chimes') {
    const side = c.x > p.x ? 1 : -1;
    w.speaks = () => w.cam.play(song(w, p, c, side), 0.8);
  }
}
/** Of the same picture from several places, the one with the least in the way (the first when it makes no difference). */
function clearest(w: StoryWorld, shots: Shot[]): Shot {
  let best = shots[0]!, least = Infinity;
  shots.forEach((s, i) => {
    const xs = s.see.map(q => q[0]), z = s.see[0]![2], y = s.see[0]![1] + 0.6;
    // (and a little further out on both sides: something at the edge of the picture is in the way too)
    const cost = 0.06 * i + [...s.see.slice(0, 3), [Math.min(...xs) - 0.4, y, z] as P3, [Math.max(...xs) + 0.4, y, z] as P3].reduce((sum, q) => sum + (w.isl?.blockedView(s.from[0], s.from[1], s.from[2], q[0], q[1] + 0.5, q[2], true) ?? 0), 0);
    if (cost < least) { least = cost; best = s; }
  });
  return best;
}
/** By the crystals: the player and her (Lumi over the two), and the ring of crystals behind them. */
const song = (w: StoryWorld, p: { x: number; z: number }, c: { x: number; z: number }, side: number): Shot => {
  const g = w.floor(c.x, c.z), mid = (p.x + c.x) / 2, see: P3[] = [[p.x - side * 0.5, g + 0.1, p.z], [c.x + side * 0.55, g + 0.5, c.z], [mid, g + 2.4, c.z]];
  return clearest(w, [[0.15, 4.9], [0.8, 4.9], [-0.5, 4.9], [1.5, 4.7], [0.4, 4], [-1.2, 4.7]].map(([x, far]) => ({ from: [mid + side * x!, g + 1.65, c.z + far!], see, air: 1.07, pace: 2.6, min: 20, max: 58 })));
};

/** Who speaks is who we look at, and there are always flowers in the picture. */
function petals(w: StoryWorld, F: Faro, her: Floater, bed: P3[]): void {
  let hers = 0;
  // she has come out to her window to see
  const out = new THREE.Vector3(F.x + 1.95, F.y + 0.1, F.z + 1.55);
  w.run(leansOut(her, out));
  // from over the sea, behind her window: she is in front, and all that she has lit lies below, as she sees it
  const top = (): Shot => ({ from: [out.x + 1.2, out.y + 1.7, out.z - 3.2], see: [[out.x - 0.75, out.y + 0.95, out.z], [out.x + 0.75, out.y - 0.5, out.z], [F.x - 1.2, F.g, F.z + 8], [F.x + 3, 0, F.z + 20]], air: 1.05, pace: 0, min: 26, max: 62 });
  // and from the front, the lamp and her: whoever speaks from inside
  const lamp = (): Shot => ({ from: [F.x + 1.6, F.y + 0.7, F.z + 7], see: [[F.x - 1.7, F.y + 1.6, F.z], [F.x - 1.7, F.y - 1.1, F.z], [out.x + 0.7, out.y - 0.4, out.z]], air: 1.08, pace: 0, min: 18, max: 58 });
  const isl = w.isl!;
  w.speaks = (who: string) => {
    const g = w.guest(who); w.turn(g);
    const f = who === 'bruma' || who === 'lumi' ? w.join(who) : null;
    if (g || f) {
      // whoever it is, with the nearest lit flowers beside them
      if (who === 'lumi') { // among the ones who look on, the first time; then over the flowers, beside Bruma
        f!.held = true;
        if (++hers === 1) f!.put(F.x - 1.2, w.floor(F.x - 1.2, F.z + 6.6) + 1.95, F.z + 6.6); else f!.put(bed[1]![0] - 0.62, bed[1]![1] + 1.5, bed[1]![2] + 0.75);
      }
      if (f && who === 'bruma') { f.held = true; f.put(bed[1]![0] + 0.5, bed[1]![1] + 1.25, bed[1]![2] + 1.1); }
      const x = g ? g.actor.x : f!.at.x, z = g ? g.actor.z : f!.at.z, y = g ? g.actor.y : f!.at.y - 0.55;
      const near = isl.blooms.filter(b => !(b.shown && !b.shown())).map(b => ({ b, d: Math.hypot(b.x - x, b.z - (z - 0.8)) })).sort((a, b) => a.d - b.d).slice(0, 6);
      const mx = near.reduce((m, q) => m + q.b.x, 0) / (near.length || 1), mz = near.reduce((m, q) => m + q.b.z, 0) / (near.length || 1);
      let best: P3 = [x, y + 1.5, z + 4], least = Infinity;
      for (const a of [0, 0.3, -0.3, 0.6, -0.6]) for (const d of [4.4, 3.5]) {
        const c: P3 = [x + Math.sin(a) * d, y + 1.55, z + Math.cos(a) * d];
        const wall = isl.blockedView(c[0], c[1], c[2], x, y + 0.6, z, true), turned = Math.abs(Math.atan2(mx - c[0], mz - c[2]) - Math.atan2(x - c[0], z - c[2]));
        const cost = wall + Math.abs(a) * 0.3 + Math.min(1, Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned)))) * 0.8 + (4.4 - d) * 0.25;
        if (cost < least) { least = cost; best = c; }
      }
      const close = Math.hypot(mx - x, mz - z) < 6;
      w.cam.play({ from: best, see: [[x - 0.45, y + 0.05, z], [x + 0.45, y + 1.35, z], ...(close ? [[mx, w.floor(mx, mz) + 0.2, mz] as P3] : [[x - 1.6, y, z - 2] as P3, [x + 1.6, y, z - 2] as P3])], air: 1.1, pace: 3, max: 58, min: 22 });
      if (g) g.actor.critter.play(who === 'tula' ? 'surprise' : 'cheer');
      // Lumi first says what everybody is looking at; later, how many lights there are: then it is the whole Faro
      if (who === 'lumi' && hers === 1) w.cam.play(w.upright ? high(F) : faces(F));
      else if (who === 'lumi' && hers > 2) w.cam.play(tower(F));
      return;
    }
    if (who === 'violeta') w.lamp?.wink(6); else if (who === 'rojo') w.lamp?.wink(0);
    if (who === 'ultra') { her.s.on = true; w.cam.play(top()); } else w.cam.play(lamp());
  };
}

// ───────────────────────── up to the lamp ─────────────────────────

/** From which side of the path the trip is filmed first: where nothing stands before the one who flies (null = a tree hides it from everywhere: the tower at once). */
function side(w: StoryWorld, F: Faro, v: THREE.Vector3): number | null {
  for (const x of [-1.1, 1.3, -3.2, 3.2]) if ((w.isl?.blockedView(F.x + x, F.g + 1.7, F.z + 10.6, v.x, v.y, v.z, true) ?? 0) < 0.3) return x;
  return null;
}
/** The camera goes up with somebody, from the path, and ends with the whole lamp in the picture. */
function rising(F: Faro, v: THREE.Vector3, k: number, x0: number | null): Shot {
  const e = x0 === null ? 1 : smoothstep(0.35, 0.95, k), mix3 = (a: P3, b: P3): P3 => [lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
  return {
    // (from the left of the path at first when it can be: the pine and the lamp post stand on the right)
    from: [F.x + lerp(x0 ?? 1.3, 1.3, e), lerp(F.g + 1.7, F.y - 0.5, smoothstep(0.1, 1, k)), F.z + 10.6 - 1.8 * k], pace: 5.5, air: 1.14, min: 20,
    see: [mix3(at(v, 0, 0.8), [F.x, F.y + 1.75, F.z]), mix3(at(v, 0, -0.8), [F.x, F.y - 0.95, F.z]), mix3(at(v, 0.7), [F.x + 1.6, F.y, F.z]), mix3(at(v, -0.7), [F.x - 1.6, F.y, F.z])],
  };
}
/** Round and round the tower: from where it floats now to `end` (rad, 0 = the south side), `turns` times round. */
/** The same on an upright screen, where who goes round would be out of the picture half of the way: the width of the tower, going up with them. */
function winding(F: Faro, y: number, k: number): Shot {
  const e = smoothstep(0.6, 0.98, k), wide = lerp(2.5, 1.7, e), low = lerp(Math.max(F.g, y - 1.9), F.y - 0.95, e), high = lerp(y + 1.9, F.y + 1.75, e);
  return { from: [F.x + 1.1, lerp(F.g + 2.4, F.y - 0.5, smoothstep(0.1, 1, k)), F.z + 11.4 - 2 * k], see: [[F.x - wide, low, F.z + 0.8], [F.x + wide, low, F.z + 0.8], [F.x, high, F.z + 0.8]], air: 1.06, pace: 5, min: 20, max: 58 };
}
function spiral(F: Faro, f: Floater, end: number, turns: number, r1: number, y1: number): (k: number) => void {
  const a0 = Math.atan2(f.at.x - F.x, f.at.z - F.z), r0 = Math.max(2.3, Math.hypot(f.at.x - F.x, f.at.z - F.z)), y0 = f.at.y, x0 = f.at.x, z0 = f.at.z;
  const a1 = end + TAU * turns + (a0 > end ? TAU : 0) - (a0 > end ? 0 : 0);
  return k => {
    const e = easeInOut(k), a = lerp(a0, a1, e), r = lerp(r0, r1, smoothstep(0, 0.3, e)) + 0.22 * Math.sin(e * Math.PI);
    const x = F.x + Math.sin(a) * r, z = F.z + Math.cos(a) * r, own = smoothstep(0, 0.12, k); // (away from the ground first, then round)
    f.put(lerp(x0, x, own), lerp(y0, y1, e), lerp(z0, z, own));
  };
}

function* lamp(w: StoryWorld, id: SparkId | HiddenId | null): Moment {
  const F = w.faro, f = id ? w.who(id) : null, i = SPARKS.findIndex(s => s.id === id), p = w.player;
  if (F && f && p && id === 'ultra') { yield* neighbours(w, F, f); return; }
  if (!F || !f || !p || i < 0) { yield* wait(0.5); done(w, 'lamp'); return; }
  const color = tone(id);
  f.held = true; f.s.feel('cheer'); w.gaze = f.at;
  p.critter.play('wave');
  const x0 = side(w, F, f.at);
  w.cam.play(rising(F, f.at, 0, x0), 0.8);
  w.sky(19.5, 1.6); // (the sky turns down its light to see it better)
  yield* wait(0.4);
  const go = spiral(F, f, 0.1, 1, 1.95, F.y + 0.32);
  let t = 0;
  yield* along(2, (k, dt) => {
    go(k); f.s.bob = 1 - k;
    if ((t -= dt) <= 0) { t = 0.035; w.particles.sparkle(f.at.x, f.at.y, f.at.z, 1, SPARKS[i]!.colors[Math.random() < 0.6 ? 0 : 1]); }
    w.cam.play(rising(F, f.at, k, x0));
  });
  // in front of its own window: it turns round to say goodbye…
  f.s.feel('happy'); f.s.jump(1.2);
  yield* wait(0.55);
  // …and in
  const x = f.at.x, y = f.at.y, z = f.at.z, band = F.y - 0.53 + 1.06 * (0.9 - ((i + 0.5) / 7) * 0.88);
  yield* along(0.3, k => { const e = k * k; f.put(lerp(x, F.x + 0.08, e), lerp(y, band, e) + Math.sin(k * Math.PI) * 0.22, lerp(z, F.z + 0.72, e)); if (k > 0.5) f.s.on = false; });
  f.s.k = 0;
  w.light(i);
  w.particles.burst('stars', F.x, F.y - 0.6, F.z + 1, F.g);
  for (let n = 0; n < 14; n++) { const a = (n / 14) * TAU; w.mist.add(F.x + Math.sin(a) * 1.1, band, F.z + Math.cos(a) * 1.1, { vx: Math.sin(a) * 2.2, vz: Math.cos(a) * 2.2, vy: 0.1, size: 0.3, grow: 0.7, a: 0.75, life: 1.3, tint: i + 1 }); }
  p.critter.play('cheer'); p.critter.happy = 1;
  yield* wait(1.35);
  done(w, 'lamp');
  w.gaze = null; w.cam.rest(1); w.sky(null, 1.4);
}

// ───────────────────────── somebody is looking at us ─────────────────────────

/** The rock on the north beach, a little to the right of the Faro (src/data/islands/shimu.ts). */
const ROCK = { x: 9.1, z: -23.6 };

function* peek(w: StoryWorld): Moment {
  const F = w.faro, p = w.player;
  if (!F || !p) { yield* wait(0.4); done(w, 'peek'); return; }
  const g = w.floor(ROCK.x, ROCK.z), b = w.float('bruma', 0.36), s = b.s;
  b.held = true; b.put(ROCK.x + 0.1, g + 0.35, ROCK.z - 0.75);
  s.feel('shy'); s.bob = 0.4;
  w.gaze = new THREE.Vector3(ROCK.x, g + 1, ROCK.z);
  w.cam.play({ from: [ROCK.x - 2.1, g + 1.55, ROCK.z + 6.2], see: [[ROCK.x, g + 0.3, ROCK.z], [ROCK.x, g + 1.75, ROCK.z], [ROCK.x - 1.1, g + 0.8, ROCK.z], [ROCK.x + 1.1, g + 0.8, ROCK.z]], air: 1.12, min: 14, pace: 4 }, 0.85);
  const here = { x: ROCK.x - 2.1, z: ROCK.z + 6.2 }, eye = w.eye;
  const draw = (dt: number): void => { b.update(dt, w.time, here, eye, g, w.zzz); };
  const hold = function* (sec: number): Moment { while (sec > 0) { const dt = yield; sec -= dt; draw(dt); } };
  yield* hold(0.75);
  // slowly up, an eye first…
  yield* along(0.8, (k, dt) => { b.at.y = g + 0.35 + 0.78 * easeInOut(k); draw(dt); });
  yield* hold(0.45);
  s.feel('wow'); s.jump(1); // …it saw us!
  yield* hold(0.5);
  s.squeeze(1.2);
  w.mist.burst(b.at.x, b.at.y, b.at.z, 20, 0.36, 1.3);
  w.particles.rain(b.at.x, b.at.y - 0.1, b.at.z + 0.4, 8, g + 0.05, 0.35);
  s.on = false;
  yield* hold(0.8);
  b.drop();
  done(w, 'peek');
  w.gaze = null; w.cam.rest(0.8);
}

// ───────────────────────── the seven are home, and it stays dark ─────────────────────────

function* dark(w: StoryWorld): Moment {
  const F = w.faro, p = w.player;
  if (!F || !p) { yield* wait(0.4); done(w, 'dark'); return; }
  const lampBox: P3[] = [[F.x, F.y + 2.5, F.z], [F.x, F.y - 1.4, F.z], [F.x + 2, F.y, F.z], [F.x - 2, F.y, F.z]];
  w.gaze = new THREE.Vector3(F.x, F.y, F.z);
  w.sky(21.5, 2);
  w.cam.play({ from: [F.x + 0.9, F.g + 1.3, F.z + 11.8], see: lampBox, air: 1.2, pace: 2.6 }, 1.2);
  yield* wait(1.7);
  for (const k of [0.45, 0.6, 0.85]) { w.lamp?.flash(k); yield* wait(0.42); }
  // up to where the beam should be: stars, and nothing else
  w.cam.play({ from: [F.x + 0.9, F.g + 1.3, F.z + 11.8], see: [[F.x, F.y - 0.7, F.z], [F.x, F.y + 9, F.z], [F.x + 4, F.y + 4, F.z], [F.x - 4, F.y + 4, F.z]], air: 1.05, pace: 1.7 });
  yield* wait(1.5);
  p.critter.play('think');
  w.lamp?.dim(0.35);
  done(w, 'dark');
  yield* wait(60); // (the night and the picture stay until the scene is over)
}

// ───────────────────────── the light that can be seen ─────────────────────────

/** Where they stand to look up: those who will speak last, nearest to the camera, so that nobody is in front of them. */
const SEATS: [string, number, number][] = [
  ['mimi', -1.7, -15.6], ['robin', -0.2, -15.0], ['castor', 1.2, -15.5], ['mora', -2.6, -14.2], ['brisa', -1.0, -13.9], ['', 0.6, -14.0], ['', 2.0, -14.1], ['', -2.0, -13.0],
  ['luna', -2.4, -11.9], ['tito', -0.8, -12.4], ['coco', 0.8, -12.4], ['tula', 2.2, -11.9], ['', 0, -11.2], ['', 1.5, -11.0], ['', -1.6, -10.9],
];

function* beam(w: StoryWorld): Moment {
  const F = w.faro, b = w.who('bruma'), B = w.beams, L = w.lamp, p = w.player;
  if (!F || !b || !B || !L || !p) { yield* wait(0.6); done(w, 'beam'); return; }
  const s = b.s;
  w.fan = true; w.ringTo = 0; B.k = 0; B.around = 0; B.above = 0; B.pitch = 0.6; B.twin = 1; B.turn = Math.PI / 2; B.length = 5; B.wide = 1.6;
  for (let i = 0; i < 7; i++) w.light(i);
  w.gaze = b.at;
  // night falls, and she takes a deep breath
  b.held = true; s.feel('think');
  w.sky(21.4, 2);
  const x0 = side(w, F, b.at);
  w.cam.play(rising(F, b.at, 0, x0), 1);
  yield* along(0.9, k => { s.big = 1 + 0.22 * easeInOut(k); });
  s.feel('proud'); s.squeeze(1.3); w.mist.burst(b.at.x, b.at.y, b.at.z, 10, 0.4, 0.8);
  // round and round the tower, and the mist stays where she has been
  const go = spiral(F, b, -0.66, 2, 1.95, F.y + 0.42);
  let t = 0, came = false;
  yield* along(3, (k, dt) => {
    go(k); s.bob = 1 - k; s.big = 1.22 + 0.5 * k;
    if ((t -= dt) <= 0) { t = 0.032; w.mist.add(b.at.x, b.at.y - 0.12, b.at.z, { size: 0.36, grow: 0.55, a: 0.5, life: 2.4, vy: 0.03 }); }
    w.ringTo = smoothstep(0.6, 0.9, k);
    w.cam.play(rising(F, b.at, k, x0));
    if (k > 0.5 && !came) { came = true; w.gather(SEATS, new THREE.Vector3(F.x, F.y + 3, F.z)); } // (nobody sees them arrive: the camera is up there)
  });
  // she holds the lamp in her arms. The light holds its breath…
  s.feel('shy'); L.dim(1); w.ringTo = 1.15;
  yield* wait(0.95);
  // …and there it is
  L.dim(0); L.flash(1.5); s.feel('wow'); w.cheer('surprise');
  w.particles.burst('stars', F.x, F.y - 0.4, F.z + 0.6, F.g);
  w.cam.play(sky(F, 0), 0.5);
  p.critter.play('surprise');
  yield* along(0.7, k => { const e = easeOut(k); B.k = 1.15 * smoothstep(0, 0.25, k); B.length = 5 + 43 * e; B.wide = 1.6 + 0.9 * e; });
  yield* wait(0.55);
  // white was seven colours holding hands
  s.feel('cheer'); w.cheer('cheer'); p.critter.play('cheer'); p.critter.happy = 1;
  yield* along(1.5, k => { const e = easeInOut(k); B.above = 0.155 * e; B.pitch = 0.6 + 0.12 * e; B.k = lerp(1.15, 0.85, k); w.cam.play(sky(F, e)); });
  w.particles.burst('confetti', p.x, p.y + 0.6, p.z, p.y);
  yield* wait(0.5);
  done(w, 'beam');
  voices(w, F);
  // and it stays, breathing slowly, for as long as they talk about it
  let q = 0;
  for (;;) {
    const dt = yield; q += dt;
    B.turn = Math.PI / 2 + 0.16 * Math.sin(q * 0.23); B.above = 0.155 + 0.01 * Math.sin(q * 0.6); B.pitch = 0.72 + 0.02 * Math.sin(q * 0.41);
    if (Math.random() < dt * 2.2) w.particles.sparkle(F.x + (Math.random() - 0.5) * 9, F.y + Math.random() * 6, F.z + (Math.random() - 0.5) * 3, 1, SPARKS[Math.floor(Math.random() * 7)]!.colors[1]);
  }
}

/** The whole sky, from the path, over everybody's heads. */
const sky = (F: Faro, k: number): Shot => ({
  from: [F.x + 0.5, F.g + 1.2 - 0.3 * k, F.z + 13.4 + 1.6 * k], pace: 2.4, air: 1.04, max: 72,
  see: [[F.x, F.y - lerp(1.2, 2.6, k), F.z], [F.x, F.y + lerp(4, 11.5, k), F.z], [F.x + lerp(2.4, 6.5, k), F.y + 3, F.z], [F.x - lerp(2.4, 6.5, k), F.y + 3, F.z]],
});

/** Who speaks is who we look at: a friend with the light over their head, Bruma up there with the lamp in her arms, or the sky. */
function voices(w: StoryWorld, F: Faro): void {
  let lines = 0, lumi = false; // (Lumi has gone up to say her line beside the lamp)
  const top = (): Shot => ({ from: [F.x + 1.4, F.y + 0.7, F.z + 7.4], see: [[F.x - 2.35, F.y + 1.2, F.z + 1.5], [F.x + (lumi ? 2.3 : 1.7), F.y + 0.3, F.z + 1.3], [F.x, F.y + 2.4, F.z], [F.x, F.y - 0.8, F.z]], air: 1.08, pace: 2.6 });
  w.speaks = (who: string, _feel: Feel) => {
    if (!w.fan) return;
    lines++;
    const g = w.guest(who), i = SPARKS.findIndex(s => s.id === who);
    w.turn(g);
    if (g) {
      const a = g.actor, y = a.y, out = Math.atan2(a.x - F.x, a.z - F.z);
      let best: P3 = [a.x, y + 0.9, a.z + 5], least = Infinity;
      for (const off of [0.24, -0.24, 0.42, -0.42, 0.05]) for (const d of [3.3, 2.7]) {
        const c: P3 = [a.x + Math.sin(out + off) * d, y + 0.5, a.z + Math.cos(out + off) * d];
        const cost = (w.isl?.blockedView(c[0], c[1], c[2], a.x, y + 0.6, a.z, true) ?? 0) + (w.isl?.blockedView(c[0], c[1], c[2], F.x, F.y, F.z, true) ?? 0) * 0.5 + Math.abs(off) * 0.4 + (3.3 - d) * 0.3;
        if (cost < least) { least = cost; best = c; }
      }
      w.cam.play({ from: best, see: [[a.x, y + 0.2, a.z], [a.x, y + 1.2, a.z], [F.x, F.y + 0.9, F.z]], air: 1.04, pace: 4, max: 66 });
      a.critter.play('cheer');
    } else if (i === 0) { w.beams?.wink(0); w.cam.play({ ...sky(F, 1), see: [[F.x, F.y, F.z], [F.x + 4.5, F.y + 12, F.z], [F.x - 4.5, F.y + 12, F.z]] }); }
    else if (i > 0) { w.lamp?.wink(i); w.cam.play(top()); }
    else if (who === 'lumi' && lines === 1) w.cam.play(sky(F, 1));
    else {
      if (who === 'lumi') { const f = w.join('lumi'); lumi = true; f.held = true; f.put(F.x + 1.75, F.y + 0.35, F.z + 1.3); }
      w.cam.play(top());
    }
    if (who === 'lumi' && lines === 1) { const f = w.join('lumi'), p = w.player; if (p) { f.held = true; f.put(p.x + 0.9, p.y + 1.5, p.z); } }
  };
}

/** Bruma comes down, with something for the player. */
function* down(w: StoryWorld): Moment {
  const b = w.who('bruma'), p = w.player, c = w.scene;
  if (!b || !p || !c) return;
  w.speaks = () => undefined; w.turn(null);
  w.cam.rest(1.5); w.gaze = null;
  const x = b.at.x, y = b.at.y, z = b.at.z, ty = w.floor(c.x, c.z) + AIR;
  let t = 0;
  yield* along(1.5, (k, dt) => {
    const e = easeInOut(k), a = Math.sin(k * Math.PI);
    b.put(lerp(x, c.x, e) - a * 1.2, lerp(y, ty, e), lerp(z, c.z, e) + a * 1.6);
    b.s.big = lerp(1.72, 1, e); b.s.bob = k;
    if ((t -= dt) <= 0) { t = 0.05; w.mist.add(b.at.x, b.at.y - 0.1, b.at.z, { size: 0.3, grow: 0.4, a: 0.5, life: 1.3, tint: 1 + Math.floor(clamp01(k) * 6.99) }); }
  });
  b.held = false; b.s.squeeze(0.8);
}
