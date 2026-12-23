/**
 * Critter studio for look-dev:
 *   ?view=critters&sp=gatito,osito&cols=4&gap=1.15&yaw=0.3
 *   &yaws=0,0.8,1.57,3.14      one yaw per critter (turnarounds)
 *   &emote=wave&tau=0.6        freeze an emote at a time
 *   &faces=wink,love,…         the face each one makes (Modo foto); poses go in `poses`
 *   &walk=1&ph=1.2&run=1       freeze the walk cycle at a phase
 *   &eyes=dot|oval|sparkle|sleepy   &marking=stripes
 *   &outfit=hat_cap,scarf      outfit model ids applied to everyone (colours: hat_beanie:B9A4F0:FFF6E4:FFE27A)
 *   &wear=hat_chef~apron,hat_crown~cape   clothes for each one, in the order of `sp`
 *   &rides=ride_skate,ride_bee,…  each one on a ride; with &speed=5&turning=0.8 as if it went (it stays in its place)
 *   &cam=x,y,z,tx,ty,tz        or &dist=6&pitch=24
 */
import { PETS } from '../data/pets';
import * as THREE from 'three';
import type { AnySpeciesId, CritterLook } from '../core/types';
import type { Stage } from '../engine/render/stage';
import { Geo } from '../engine/kit/geo';
import { MAT } from '../engine/kit/material';
import { Critter, type EmoteId } from '../engine/critter/rig';
import type { PhotoFace } from '../engine/api';

export const DEMO_LOOKS: Record<AnySpeciesId, CritterLook> = {
  gatito: { species: 'gatito', fur: '#FFC78A', belly: '#FFF3E0', accent: '#F28C4E', eyes: 'oval', marking: 'stripes' },
  conejito: { species: 'conejito', fur: '#FBEFF4', belly: '#FFC2D6', accent: '#FF9CC0', eyes: 'dot' },
  osito: { species: 'osito', fur: '#CFA076', belly: '#F8E1C0', accent: '#8A5E45', eyes: 'dot' },
  zorrito: { species: 'zorrito', fur: '#FF9F60', belly: '#FFF6EA', accent: '#6B4A45', eyes: 'oval' },
  ajolote: { species: 'ajolote', fur: '#FFBCD2', belly: '#FFE6EE', accent: '#FF6F9F', eyes: 'dot' },
  perrito: { species: 'perrito', fur: '#F6E6CB', belly: '#FFF9EE', accent: '#BD875E', eyes: 'oval', marking: 'patch' },
  panda: { species: 'panda', fur: '#FFFCF5', belly: '#FFFCF5', accent: '#514862', eyes: 'dot' },
  unicornio: { species: 'unicornio', fur: '#FBF6FF', belly: '#FFE1EF', accent: '#C6A2F5', eyes: 'sparkle' },
  tortuga: { species: 'tortuga', fur: '#B5E3A0', belly: '#F6F0C2', accent: '#4FB39A', eyes: 'dot' },
  castor: { species: 'castor', fur: '#B98660', belly: '#EFD3AC', accent: '#6E4B3A', eyes: 'dot' },
  petirrojo: { species: 'petirrojo', fur: '#A5958A', belly: '#FF8D5E', accent: '#F7B94C', eyes: 'dot' },
  capibara: { species: 'capibara', fur: '#C99C6C', belly: '#E9CDA4', accent: '#8A5E45', eyes: 'sleepy' },
  mapache: { species: 'mapache', fur: '#BDB8C9', belly: '#FBF7F0', accent: '#5A526E', eyes: 'dot' },
  pelicano: { species: 'pelicano', fur: '#FFFFFF', belly: '#FFFFFF', accent: '#FFB04A', eyes: 'dot' },
  colibri: { species: 'colibri', fur: '#4FCBA8', belly: '#F2FBF5', accent: '#E0508C', eyes: 'dot' },
  borreguito: { species: 'borreguito', fur: '#FFF7EC', belly: '#FFE1CF', accent: '#B9A4F0', eyes: 'sparkle' },
  zorrillo: { species: 'zorrillo', fur: '#6B589C', belly: '#FFF3E4', accent: '#E8709A', eyes: 'sparkle' },
  armadillo: { species: 'armadillo', fur: '#F3CFB2', belly: '#FFF3E2', accent: '#8E9BE4', eyes: 'sparkle' },
  pollito: { species: 'pollito', fur: '#FFE27A', belly: '#FFF6D2', accent: '#FFA54A', eyes: 'dot' },
  dragoncito: { species: 'dragoncito', fur: '#A8E6CF', belly: '#FFF6DC', accent: '#FF9CB8', eyes: 'sparkle' },
  pinguinito: { species: 'pinguinito', fur: '#8FA6D6', belly: '#FFFFFF', accent: '#FFB04A', eyes: 'dot' },
  ranita: { species: 'ranita', fur: '#B4E39A', belly: '#FBF7D4', accent: '#FF9FB4', eyes: 'dot' },
};

const PLAYER: AnySpeciesId[] = ['gatito', 'conejito', 'osito', 'zorrito', 'ajolote', 'perrito', 'panda', 'unicornio'];

/** `&eggs=0,0.4,0.7,1` shows the four eggs of Mi mascota in a row, one row per value of how close they are to hatching. */
async function showEggs(stage: Stage, params: URLSearchParams): Promise<void> {
  const { buildEgg } = await import('../engine/critter/egg');
  const grows = (params.get('eggs') || '0').split(',').map(Number);
  const kinds = ['pollito', 'dragoncito', 'pinguinito', 'ranita'] as const;
  const gap = Number(params.get('gap') ?? 0.56), yaw = Number(params.get('yaw') ?? 0);
  grows.forEach((grow, row) => kinds.forEach((sp, i) => {
    const egg = buildEgg(sp, grow);
    egg.root.position.set((i - 1.5) * gap, 0, (row - (grows.length - 1) / 2) * gap * 1.1);
    egg.root.rotation.y = yaw + row * 0.9;
    if (params.has('open')) { const k = Number(params.get('open')); egg.open(true); egg.top.position.y += 0.2 * k; egg.top.rotation.z = 0.5 * k; }
    stage.scene.add(egg.root);
  }));
  const dist = Number(params.get('dist') ?? 2.6), pitch = THREE.MathUtils.degToRad(Number(params.get('pitch') ?? 16));
  stage.camera.position.set(0, 0.26 + Math.sin(pitch) * dist, Math.cos(pitch) * dist);
  stage.camera.lookAt(0, 0.26, 0);
  stage.setShadowRange(5);
  stage.focusShadow(new THREE.Vector3(0, 0, 0));
}

export async function show(stage: Stage, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  const list = (params.has('eggs') ? '' : params.get('sp') ?? PLAYER.join(',')).split(',').filter(Boolean) as AnySpeciesId[];
  const cols = Number(params.get('cols') ?? Math.min(list.length, 4));
  const rows = Math.ceil(list.length / cols);
  const gap = Number(params.get('gap') ?? 1.15);
  const yaw = Number(params.get('yaw') ?? 0);

  const floor = new Geo();
  floor.cyl(40, 40, 0.2, { at: [0, -0.1, 0], c: params.get('floor') ?? '#A5E28C' }, 48);
  const fm = new THREE.Mesh(floor.build(), MAT.solid);
  fm.receiveShadow = true;
  stage.scene.add(fm);
  stage.sea.mesh.visible = false;

  if (params.has('eggs')) { await showEggs(stage, params); return; }

  let outfits: import('../engine/critter/rig').OutfitParts | null = null;
  const outfitIds = (params.get('outfit') ?? '').split(',').filter(Boolean);

  const critters: Critter[] = [];
  list.forEach((sp, i) => {
    const look: CritterLook = { ...DEMO_LOOKS[sp] };
    // pets: stages=0,1,2 (just hatched, growing, grown) and variants=0,1,2 of their colours
    const st = (params.get('stages') ?? '').split(',')[i], va = (params.get('variants') ?? '').split(',')[i];
    if (va && sp in PETS) Object.assign(look, PETS[sp as keyof typeof PETS].looks[Number(va)]);
    if (st) look.stage = Number(st);
    const eyes = params.get('eyes'); if (eyes) look.eyes = eyes as CritterLook['eyes'];
    const marking = params.get('marking'); if (marking) look.marking = marking === 'none' ? undefined : marking;
    for (const k of ['fur', 'belly', 'accent'] as const) { const v = params.get(k); if (v) look[k] = '#' + v; }
    const c = new Critter(look, { seed: (i * 0.37 + 0.11) % 1 });
    const cx = (i % cols) - (cols - 1) / 2, cz = Math.floor(i / cols) - (rows - 1) / 2;
    c.root.position.set(cx * gap, 0, cz * gap * 1.25);
    // per-critter yaw: yaws=0,0.8,1.57,3.14 (front, three-quarter, side, back)
    const own = (params.get('yaws') ?? '').split(',')[i];
    c.root.rotation.y = own ? Number(own) : yaw + (params.has('fan') ? -cx * 0.18 : 0);
    stage.scene.add(c.root);
    critters.push(c);
    const emote = params.get('emote') as EmoteId | null;
    if (emote) c.play(emote, { hold: true });
    const mask = params.get('faces')?.split(',')[i];
    if (mask) c.wearFace(mask as Exclude<PhotoFace, 'auto'>);
    const dbg: NonNullable<Critter['dbg']> = {};
    if (params.has('tau')) dbg.tau = Number(params.get('tau'));
    if (params.has('walk')) { dbg.move = 1; dbg.phase = Number(params.get('ph') ?? 1.2); dbg.run = Number(params.get('run') ?? 0); }
    // per-critter poses: poses=walk@0.5,run@1.6,wave@0.6,…
    const pose = (params.get('poses') ?? '').split(',')[i];
    if (pose) {
      const [name, at] = pose.split('@');
      if (name === 'walk' || name === 'run') { dbg.move = 1; dbg.phase = Number(at ?? 1.2); dbg.run = name === 'run' ? 1 : 0; }
      else if (name !== 'idle') { c.play(name as EmoteId, { hold: true }); dbg.tau = Number(at ?? 0.5); }
    }
    if (Object.keys(dbg).length) c.dbg = dbg;
    if (params.has('speed')) c.speed = Number(params.get('speed'));
  });

  // each one its own clothes: wear=hat_chef~apron,hat_crown~cape,…
  const own = (params.get('wear') ?? '').split(',').map(w => w.split('~').filter(Boolean));
  if (outfitIds.length || params.has('wear')) {
    const mod = await import('../engine/critter/outfits');
    for (const [i, c] of critters.entries()) {
      outfits = mod.outfitParts(Object.fromEntries((own[i]?.length ? own[i]! : outfitIds).map(id => { const [m, ...cs] = id.split(':'); return [m, cs.length ? cs.map(h => '#' + h) : undefined]; })), c.def);
      c.setOutfit(outfits);
    }
  }

  // each one on a ride
  const rideIds = (params.get('rides') ?? '').split(',').filter(Boolean);
  if (rideIds.length) {
    const { Ride, isRide } = await import('../engine/world/ride');
    const { Particles } = await import('../engine/world/fx');
    const fx = new Particles();
    stage.scene.add(fx.group);
    const speed = Number(params.get('speed') ?? 0), turning = Number(params.get('turning') ?? 0);
    critters.forEach((c, i) => {
      const id = rideIds[i % rideIds.length];
      if (!isRide(id)) return;
      const r = new Ride(id, undefined, c.def.scale), { x, z } = c.root.position, yaw = c.root.rotation.y;
      r.show(); stage.scene.add(r.group);
      let y2 = yaw;
      const step = (dt: number, t: number): void => {
        y2 += turning * dt * (params.has('spin') ? 1 : 0);
        c.speed = 0;
        r.update(dt, t, x, 0, z, y2, speed, true, dt > 0 && params.has('trail') ? fx : null);
        c.ridePose.w = 1; c.ridePose.hands = !!r.spec.hands; c.ridePose.keys = r.keys;
        r.seat(c.root, x, 0, z, y2, 1);
        c.float = (c.root.position.y) / c.def.scale;
      };
      for (let k = 0; k < 30; k++) step(1 / 30, k / 30);
      extras.push((dt, t) => step(dt, t));
    });
    extras.push(dt => fx.update(dt));
  }

  // awake before the first picture: a still page would catch them with their eyes half open
  for (let i = 0; i < 14; i++) for (const c of critters) c.update(1 / 30, 0.5);
  extras.push((dt, t) => { for (const c of critters) c.update(dt, t); });

  const w = cols * gap, d = rows * gap * 1.25;
  const cam = (params.get('cam') ?? '').split(',').map(Number);
  if (cam.length === 6) { stage.camera.position.set(cam[0], cam[1], cam[2]); stage.camera.lookAt(cam[3], cam[4], cam[5]); }
  else {
    const aspect = innerWidth / innerHeight;
    const dist = Number(params.get('dist') ?? Math.max((w + 0.5) / (2 * Math.tan(THREE.MathUtils.degToRad(16)) * aspect), (d + 1.3) / (2 * Math.tan(THREE.MathUtils.degToRad(16)))) + 0.6);
    const pitch = THREE.MathUtils.degToRad(Number(params.get('pitch') ?? 18));
    const ty = Number(params.get('ty') ?? 0.5);
    stage.camera.position.set(0, ty + Math.sin(pitch) * dist, Math.cos(pitch) * dist);
    stage.camera.lookAt(0, ty, 0);
  }
  stage.setShadowRange(Math.max(6, Math.max(w, d) * 0.8));
  stage.focusShadow(new THREE.Vector3(0, 0, 0));
}
