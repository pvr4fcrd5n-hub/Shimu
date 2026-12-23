/**
 * Look-dev of the wrapped presents.
 *   ?view=papers                    every paper, flat (the last two are only for parents)
 *   ?view=gifts                     a present in every paper, with the ribbons and bows taking turns
 *   ?view=gifts&paper=mar&zoom=1    one paper with the three bows, close (&ribbon=oro &yaw=0.5 &pitch=0.4)
 *   ?view=gift&item=o_crown         the wrapping table. &do=wrap&at=1.3: that cue, 1.3 seconds after it was given
 *                                   (thing, wrap, redress, unwrap, send, open1, open2, open3, pearls) &side=open &card=3 &who=zorrito
 *                                   &live=1: it goes on moving; &top= &bottom= &right=: pixels that a panel covers
 *   ?view=door&mark=santa           what Santa or the Kings (mark=reyes) left at a casita's door. &house=home_twin &stage=4 &hour=20 &dist=9 &pitch=0.6 &yaw=0.2
 *   ?view=treat&mark=reyes          the little thing beside the door, from near
 *   ?view=sky&who=kings&at=4&hour=21   who crosses the sky on the 24th of December (who=sleigh) or on the 5th of January, as seen while walking about;
 *                                   &near=1 the parade alone, close (&yaw &pitch &dist)
 */
import * as THREE from 'three';
import { GIFTS } from '../data/gifts';
import { Parcel, paperMat } from '../engine/gift/parcel';
import { Cloth } from '../engine/gift/parcel';
import { Geo } from '../engine/kit/geo';
import { MAT } from '../engine/kit/material';
import { TILE } from '../engine/gift/papers';
import type { Stage } from '../engine/render/stage';
import type { DoorGifts, GiftCue, GiftLook, GiftTable } from '../engine/api';
import { GIFT_AT, GiftScene } from '../engine/gift/scene';
import { TREATS } from '../engine/gift/tracks';
import { Particles } from '../engine/world/fx';

export async function showGifts(stage: Stage, view: string, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  void extras;
  const num = (k: string, d: number): number => Number(params.get(k) ?? d);
  if (view === 'gift') { await table(stage, params, extras); return; }
  if (view === 'door') { await door(stage, params, extras); return; }
  if (view === 'sky') { await sky(stage, params, extras); return; }
  const look = (y: number, dist: number, yaw: number, pitch: number): void => {
    stage.camera.fov = 28;
    stage.camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
    stage.camera.lookAt(0, y, 0);
    stage.camera.updateProjectionMatrix();
    stage.setShadowRange(6);
    stage.focusShadow(new THREE.Vector3(0, 0, 0));
  };
  const floor = new Geo();
  floor.cyl(6, 6, 0.2, { at: [0, -0.1, 0], c: '#F3E4F2' }, 48);
  const ground = new THREE.Mesh(floor.build(), MAT.solid);
  ground.receiveShadow = true;
  stage.scene.add(ground);
  if (view === 'treat') {
    const m = new THREE.Mesh(TREATS[params.get('mark') === 'reyes' ? 'reyes' : 'santa']().build(), MAT.soft);
    m.castShadow = m.receiveShadow = true;
    stage.scene.add(m);
    look(0.07, num('dist', 1.9), num('yaw', 0.3), num('pitch', 0.62));
    stage.setShadowRange(1.4);
    return;
  }
  if (view === 'papers') {
    GIFTS.papers.forEach((p, i) => {
      const c = new Cloth(), W = 0.62;
      c.patch(1, 1, (a, b) => ({ p: [(a - 0.5) * W, (b - 0.5) * W, 0], uv: [(a * W) / TILE, (b * W) / TILE] }));
      const m = new THREE.Mesh(c.build(true), paperMat(p.id));
      m.position.set((i % 4 - 1.5) * 0.7, 1.85 - Math.floor(i / 4) * 0.7, 0);
      stage.scene.add(m);
    });
    look(1.15, 5.4, 0, 0);
    return;
  }
  const one = params.get('paper'), bows = GIFTS.bows.map(b => b.id), ribbons = GIFTS.ribbons.map(r => r.id);
  if (one) {
    bows.forEach((bow, i) => {
      const p = new Parcel({ paper: one, ribbon: params.get('ribbon') ?? ribbons[i]!, bow });
      p.root.position.x = (i - 1) * 0.86; p.root.rotation.y = num('turn', 0.35);
      stage.scene.add(p.root);
    });
    look(0.22, num('dist', 4.6), num('yaw', 0), num('pitch', 0.38));
    return;
  }
  GIFTS.papers.forEach((paper, i) => {
    const p = new Parcel({ paper: paper.id, ribbon: params.get('ribbon') ?? ribbons[(i * 5 + 1) % 6]!, bow: bows[i % 3]! });
    p.root.position.set((i % 4 - 1.5) * 0.86, 0, (Math.floor(i / 4) - 0.5)); p.root.rotation.y = num('turn', 0.35);
    stage.scene.add(p.root);
  });
  look(0.2, num('dist', 6.6), num('yaw', 0), num('pitch', 0.5));
}

async function sky(stage: Stage, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  const num = (k: string, d: number): number => Number(params.get(k) ?? d), who = params.get('who') === 'kings' ? 'kings' : 'sleigh', near = params.has('near');
  const { Visitors } = await import('../engine/world/visitors'), fx = new Particles(), v = new Visitors(fx, () => {}), cam = stage.camera, portrait = innerWidth < innerHeight;
  stage.scene.add(v.group, fx.group);
  const px = num('x', 0), pz = num('z', 3);
  let py = 0;
  if (!near) {
    const { ISLAND_DEFS } = await import('../data/islands'), { Island } = await import('../engine/world/island'), { Critter } = await import('../engine/critter/rig');
    await import('../engine/models');
    const def = ISLAND_DEFS.shimu!, isl = new Island(def);
    stage.scene.add(isl.group);
    stage.sea.setIsland(isl.terrain.sdf, isl.terrain.half);
    stage.setSeaColors(def.colors.shallow, def.colors.deep);
    py = isl.heightAt(px, pz);
    const c = new Critter({ species: 'conejito', fur: '#FFE3EE', belly: '#FFFFFF', accent: '#FF9CC0', eyes: 'sparkle' } as ConstructorParameters<typeof Critter>[0]);
    c.root.position.set(px, py, pz); stage.scene.add(c.root);
    extras.push((dt, t) => { if (v.gaze) c.lookAt(v.gaze); c.update(dt, t); for (const f of isl.dyn) f(dt, t); });
  }
  // the camera of whoever walks about (world.ts)
  const fov = portrait ? 40 : 32, tanH = Math.tan((fov * Math.PI) / 360), asp = innerWidth / innerHeight, W = portrait ? 5.4 : Math.min(17, Math.max(13, 11 + asp * 2.6));
  let dist = Math.min(26, Math.max(12, W / (2 * tanH * asp))), pitch = 0.68, yaw = 0;
  const at = new THREE.Vector3(px, py + 0.6, pz);
  cam.fov = fov; cam.aspect = asp;
  const place = (): void => { cam.position.set(at.x + Math.sin(yaw) * Math.cos(pitch) * dist, at.y + Math.sin(pitch) * dist, at.z + Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(at); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  place();
  v.start(who, px, py, pz, portrait, { clear: () => true });
  let t = 0;
  const run = (secs: number): void => { for (let k = 0; k < Math.round(secs * 60); k++) { t += 1 / 60; v.update(1 / 60, t, who, { x: px, y: py, z: pz }, true, cam, { clear: () => true }); fx.update(1 / 60); } };
  run(num('at', 3));
  if (near) {
    const box = new THREE.Box3().setFromObject(v.group); box.getCenter(at);
    dist = num('dist', 6); pitch = num('pitch', 0.12); yaw = num('yaw', 0); cam.fov = 30; place();
    extras.push(place);
  }
  stage.setShadowRange(14); stage.focusShadow(new THREE.Vector3(px, py, pz));
  if (params.has('live')) extras.push(dt => { t += dt; v.update(dt, t, who, { x: px, y: py, z: pz }, true, cam, { clear: () => true }); fx.update(dt); });
}

async function door(stage: Stage, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  const num = (k: string, d: number): number => Number(params.get(k) ?? d), mark = params.get('mark') === 'reyes' ? 'reyes' : 'santa', spot = params.get('house') ?? 'home';
  const { ISLAND_DEFS } = await import('../data/islands'), { Island } = await import('../engine/world/island'), { DoorPresents } = await import('../engine/gift/doors');
  await import('../engine/models');
  const def = ISLAND_DEFS.shimu!, isl = new Island(def), fx = new Particles(), doors = new DoorPresents(fx), stageOf = { [spot]: { stage: num('stage', 0) } };
  if (num('stage', 0)) isl.setPropParams(spot, stageOf[spot]!);
  stage.scene.add(isl.group, doors.group, fx.group);
  stage.sea.setIsland(isl.terrain.sdf, isl.terrain.half);
  stage.setSeaColors(def.colors.shallow, def.colors.deep);
  const g = GIFTS.givers.find(q => q.id === mark)!;
  doors.build(isl, stageOf);
  doors.set([{ spot, mine: true, gifts: Array.from({ length: num('n', 1) }, (_, i) => ({ id: 'g' + i, paper: i === 1 ? 'fresa' : g.paper, ribbon: g.ribbon, bow: g.bow, ...(i === 1 ? {} : { mark }) })) }] as DoorGifts[]);
  const h = isl.props.find(p => p.def.id === spot)!, x = h.x + num('dx', 0), z = h.z + num('dz', 2.7), y = isl.heightAt(x, z) + 0.3, cam = stage.camera, dist = num('dist', 9), pitch = num('pitch', 0.6), yaw = num('yaw', 0);
  let t = 0;
  for (let k = 0; k < 150; k++) { t += 1 / 60; doors.update(1 / 60, t, x, z + 6); fx.update(1 / 60); }
  extras.push(dt => { t += dt; doors.update(dt, t, x, z + 6); fx.update(dt); for (const f of isl.dyn) f(dt, t); });
  cam.fov = 30; cam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist);
  cam.lookAt(x, y, z); cam.updateProjectionMatrix();
  stage.setShadowRange(12); stage.focusShadow(new THREE.Vector3(x, y, z));
}

async function table(stage: Stage, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  await import('../engine/models');
  const num = (k: string, d: number): number => Number(params.get(k) ?? d), get = (k: string, d: string): string => params.get(k) ?? d;
  const fx = new Particles();
  stage.scene.add(fx.group);
  stage.sea.mesh.visible = false;
  const log: string[] = [], scene = new GiftScene(fx, { sound: w => log.push('sound ' + w), moment: w => log.push('MOMENT ' + w) });
  (window as unknown as { __gift: unknown }).__gift = { scene, log };
  stage.scene.add(scene.group);
  const look: GiftLook = { paper: get('paper', 'corazones'), ribbon: get('ribbon', 'laguna'), bow: get('bow', 'mono') }, card = num('card', 3), side = get('side', 'wrap') as 'wrap' | 'open';
  const show: GiftTable = { side, player: { avatar: { species: get('who', 'conejito'), fur: '#FFE3EE', belly: '#FFFFFF', accent: '#FF9CC0', eyes: 'sparkle' } as GiftTable['player']['avatar'], outfit: {} }, item: params.get('item'), doll: get('doll', 'gatito') as GiftTable['doll'], look, card };
  scene.show(show); scene.enter();
  let t = 1;
  const run = (secs: number): void => { for (let k = 0; k < Math.round(secs * 60); k++) { t += 1 / 60; scene.update(1 / 60, t); fx.update(1 / 60); } };
  run(0.8);
  (window as unknown as { __gift: Record<string, unknown> }).__gift.run = run;
  const op = params.get('do'), at = num('at', 0);
  const cue = (c: GiftCue): void => scene.cue(c);
  if (op === 'thing') { cue({ op: 'thing', item: get('next', 'o_scarf') }); run(at); }
  if (op === 'wrap') { cue({ op: 'wrap', look, card }); run(at); }
  if (op === 'redress') { cue({ op: 'wrap', look, card }); run(4); cue({ op: 'wrap', look: { ...look, paper: 'noche', ribbon: 'oro' }, card }); run(at); }
  if (op === 'unwrap') { cue({ op: 'wrap', look, card }); run(4); cue({ op: 'unwrap' }); run(at); }
  if (op === 'send') { cue({ op: 'wrap', look, card }); run(4); cue({ op: 'send' }); run(at); }
  for (const n of [1, 2, 3] as const) if (op === 'open' + n || op === 'pearls') { cue({ op: 'open', step: n }); run(op === 'open' + n ? at : 3); }
  if (op === 'open2' || op === 'open3') { /* (the steps before it are taken as done) */ }
  if (op === 'pearls') { cue({ op: 'pearls' }); run(at); }
  const frame = (): void => {
    const w = innerWidth, h = innerHeight, top = num('top', 0), bottom = num('bottom', w < h ? h * 0.42 : 0), right = num('right', w < h ? 0 : w * 0.45), freeW = w - right, freeH = h - top - bottom, v = scene.view(freeW / freeH);
    const fov = w < h ? 40 : 32, tanH = Math.tan((fov * Math.PI) / 360), dist = Math.max((v.across * (w / freeW)) / (2 * tanH * (w / h)), (v.tall * (h / freeH)) / (2 * tanH));
    const cam = stage.camera, y = num('yaw', v.yaw), p = num('pitch', v.pitch);
    cam.fov = fov; cam.near = 0.1;
    cam.position.set(v.x + Math.sin(y) * Math.cos(p) * dist, v.y + Math.sin(p) * dist, v.z + Math.cos(y) * Math.cos(p) * dist);
    cam.lookAt(v.x, v.y, v.z);
    cam.setViewOffset(w, h, right / 2, h / 2 - (top + freeH / 2), w, h);
    cam.updateProjectionMatrix();
    stage.setShadowRange(5); stage.focusShadow(new THREE.Vector3(GIFT_AT.x, GIFT_AT.y, GIFT_AT.z));
  };
  frame();
  extras.push(dt => { if (params.has('live')) { t += dt; scene.update(dt, t); fx.update(dt); } frame(); });
}
