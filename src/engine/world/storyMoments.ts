/**
 * The great moments of "El secreto del Faro", each one a little scene played on the island: a colour that jumps out
 * of where it was hiding, the trip up to the lamp, somebody who peeks from behind a rock, the night that stays dark,
 * and the light that at last can be seen. A moment is a generator that is given the seconds of every frame; it
 * emits `storyDone` when the screen may go on, and may go on playing a little after that.
 */
import * as THREE from 'three';
import type { Feel, SceneCue, SparkId } from '../../data/campaign/types';
import type { P3, Shot } from '../story/film';
import { clamp01, easeInOut, easeOut, lerp, smoothstep, TAU } from '../kit/math';
import { AIR, SPARKS, type Faro, type Floater, type StoryWorld } from './story';

export type Moment = Generator<undefined, void, number>;

function* wait(s: number): Moment { while (s > 0) s -= yield; }
/** `f` is told how far it is (0 … 1) for `s` seconds. */
function* along(s: number, f: (k: number, dt: number) => void): Moment { let k = 0; while (k < 1) { const dt = yield; k = Math.min(1, k + dt / s); f(k, dt); } }

export function moment(w: StoryWorld, cue: SceneCue, spark: SparkId | null): Moment {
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
  }
}
const done = (w: StoryWorld, cue: SceneCue): void => w.emit('storyDone', { cue });
const tone = (id: SparkId | null): string => SPARKS.find(s => s.id === id)?.colors[0] ?? '#FFE27A';
const at = (v: THREE.Vector3, dx = 0, dy = 0, dz = 0): P3 => [v.x + dx, v.y + dy, v.z + dz];

// ───────────────────────── out of its hiding place ─────────────────────────

/** Where each one was: the place it comes out of, and how it comes. */
function hiding(w: StoryWorld, id: SparkId, to: THREE.Vector3): { from: P3; high: number; span: number; how: 'fall' | 'splash' | 'show' | 'leaf' | 'brew' | 'hop' } {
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

function* pop(w: StoryWorld, id: SparkId | null): Moment {
  const p = w.player;
  if (!id || !p || !w.scene) { yield* wait(0.3); done(w, 'pop'); return; }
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

function* snore(w: StoryWorld, id: SparkId | null): Moment {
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
function spiral(F: Faro, f: Floater, end: number, turns: number, r1: number, y1: number): (k: number) => void {
  const a0 = Math.atan2(f.at.x - F.x, f.at.z - F.z), r0 = Math.max(2.3, Math.hypot(f.at.x - F.x, f.at.z - F.z)), y0 = f.at.y, x0 = f.at.x, z0 = f.at.z;
  const a1 = end + TAU * turns + (a0 > end ? TAU : 0) - (a0 > end ? 0 : 0);
  return k => {
    const e = easeInOut(k), a = lerp(a0, a1, e), r = lerp(r0, r1, smoothstep(0, 0.3, e)) + 0.22 * Math.sin(e * Math.PI);
    const x = F.x + Math.sin(a) * r, z = F.z + Math.cos(a) * r, own = smoothstep(0, 0.12, k); // (away from the ground first, then round)
    f.put(lerp(x0, x, own), lerp(y0, y1, e), lerp(z0, z, own));
  };
}

function* lamp(w: StoryWorld, id: SparkId | null): Moment {
  const F = w.faro, f = id ? w.who(id) : null, i = SPARKS.findIndex(s => s.id === id), p = w.player;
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
