/**
 * Look-dev of the race (not shipped): it drives itself.
 *   ?view=race &planet=pradera|playa|dulce|nieve|luna &cart=cajon… &phase=space|run|end &skip=40 (units already run) &top=200 (px covered on top) &pet=1 &sp=gatito
 *   ?view=carts : the six carts in a row   ?view=things : what is on the road
 */
import * as THREE from 'three';
import type { RaceCart, RacePlanet, RaceShow } from '../engine/api';
import { MAT } from '../engine/kit/material';
import type { Stage } from '../engine/render/stage';
import { Critter } from '../engine/critter/rig';
import { CARTS, Cart } from '../engine/race/cart';
import { RaceScene } from '../engine/world/race';

const SPECIES = ['gatito', 'conejito', 'osito', 'zorrito', 'ajolote', 'unicornio'] as const;
const FUR: Record<string, [string, string, string]> = { gatito: ['#FFD9A8', '#FFF6E4', '#FF9CC0'], conejito: ['#F6E9FF', '#FFFFFF', '#C9A0E8'], osito: ['#C99A76', '#F3DDC4', '#7DB6F2'], zorrito: ['#F5A26B', '#FFF3E2', '#8A5E45'], ajolote: ['#FFC3DB', '#FFF1F6', '#F0709B'], unicornio: ['#FFFFFF', '#FFF6FB', '#C9B4F4'] };

export async function showRace(stage: Stage, view: string, q: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  if (view === 'carts') {
    stage.sky.group.visible = false; stage.sea.mesh.visible = false; stage.scene.background = new THREE.Color('#CFEFFB');
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#F1DDB0' })); floor.receiveShadow = true; stage.scene.add(floor);
    CARTS.forEach((id, i) => {
      const c = new Cart(id), sp = SPECIES[i]!, f = FUR[sp]!, who = new Critter({ species: sp, fur: f[0], belly: f[1], accent: f[2], eyes: 'round' } as never, { blob: false, seed: i });
      who.play('drive'); c.seat.add(who.root); c.root.position.set((i % 3 - 1) * 2.1, 0, Math.floor(i / 3) * -2.4 + 0.6); c.root.rotation.y = Number(q.get('yaw') ?? 0.55); stage.scene.add(c.root);
      extras.push((dt, t) => { c.update(dt, t, Number(q.get('v') ?? 0), 0, false); who.update(dt, t); });
    });
    stage.camera.fov = 30; stage.camera.position.set(0, Number(q.get('up') ?? 3.4), 9); stage.camera.lookAt(0, 0.5, -0.6); stage.camera.updateProjectionMatrix(); stage.setShadowRange(8); stage.focusShadow(new THREE.Vector3(0, 0, 0));
    void MAT;
    return;
  }
  const scene = new RaceScene((ev, p) => { (window as unknown as { __race: unknown[] }).__race.push([ev, p]); });
  (window as unknown as { __race: unknown[]; __scene: RaceScene }).__race = []; (window as unknown as { __scene: RaceScene }).__scene = scene;
  stage.scene.add(scene.group); stage.sky.group.visible = false; stage.sea.mesh.visible = false;
  const show: RaceShow = {
    planet: (q.get('planet') ?? 'pradera') as RacePlanet, laps: Number(q.get('laps') ?? 3), seed: Number(q.get('seed') ?? 3), cart: (q.get('cart') ?? 'cajon') as RaceCart,
    you: { avatar: { species: q.get('sp') ?? 'gatito', fur: '#FFD9A8', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'round' } as never, outfit: {} },
    rivals: [{ npc: 'castor', cart: 'cohete' }, { npc: 'coco', cart: 'taza' }, { npc: 'robin', cart: 'sandia' }],
    gates: [['12', '15', '14'], ['apple', 'pear', 'grape'], ['rápido', 'lento', 'suave'], ['28', '21', '24'], ['Sunday', 'Monday', 'Friday'], ['círculo', 'cuadrado', 'triángulo'], ['mil', 'cien', 'diez']].map((o, i) => ({ options: o as [string, string, string], right: ((i * 2 + 1) % 3) as 0 | 1 | 2 })),
    ...(q.get('pet') ? { pet: { species: q.get('pet'), variant: 0, stage: 'pet', grow: 0.6, outfit: {} } as never } : {}),
  };
  scene.auto = q.get('auto') !== '0';
  const t0 = performance.now(); scene.set(show); scene.enter();
  (window as unknown as { __built: number }).__built = performance.now() - t0;
  stage.setHour(scene.hour);
  const phase = q.get('phase') ?? 'run';
  let clock = 0;
  if (phase !== 'space') {
    scene.cue({ op: 'skip' });
    const upto = Number(q.get('skip') ?? 40);
    // run to that place at once, in small steps (the planet, the rivals and the dust as they would be)
    for (let i = 0; i < 9000 && (scene.me!.s < upto); i++) { clock += 1 / 40; scene.update(1 / 40, clock); }
    if (phase === 'end') for (let i = 0; i < 40 * Number(q.get('after') ?? 3); i++) { clock += 1 / 40; scene.update(1 / 40, clock); }
  }
  const ins = { top: Number(q.get('top') ?? 0), right: 0, bottom: Number(q.get('bottom') ?? 0), left: 0 };
  const lamp = new THREE.PointLight('#FFD6A8', 0, 9, 1.4); stage.scene.add(lamp);
  stage.setShadowRange(17);
  for (let i = 0; i < 80; i++) { scene.film(1 / 40, stage.camera, innerWidth, innerHeight, ins); }
  extras.push((dt, t) => {
    scene.update(q.get('stop') ? 0.0001 : dt, clock + t); scene.film(dt, stage.camera, innerWidth, innerHeight, ins); scene.lamp(lamp);
    stage.focusShadow(new THREE.Vector3().copy(scene.group.position).add(new THREE.Vector3(0, 0, -5)));
  });
}
