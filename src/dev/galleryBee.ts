/**
 * Look-dev of the spelling garden.
 *   ?view=bee                               nobody spells (&contest=1 at dusk, &who=zorrito)
 *   ?view=bee&word=duck&at=1.5              a word, that long after it was given. &petals=dbkcut &ghost=1 &hidden=1 &is=duck &jar=0.4
 *   ?view=bee&word=duck&n=2&at=2.4          its first letters are touched, one after the other; when all are, the word is done
 *                                           &wrong=1 the last flower is touched, &hint=1 the next one glows, &full=1 the jar gets its lid
 *   ?view=bee&live=1                        it goes on moving; &top= &bottom=: pixels that the bars cover
 *   ?view=bee&only=bee|flowers|comb|jar|bloom|garden   one of its things, near (&cam=yaw,pitch,dist &x= &y=)
 */
import andika from '@fontsource/andika/files/andika-latin-700-normal.woff2?url';
import * as THREE from 'three';
import { Abece } from '../engine/bee/abece';
import { Bloom } from '../engine/bee/bloom';
import { Comb } from '../engine/bee/comb';
import { makeFlowers } from '../engine/bee/flowers';
import { Jar } from '../engine/bee/jar';
import { BEE_AT, BeeScene } from '../engine/bee/scene';
import type { Stage } from '../engine/render/stage';
import { Particles } from '../engine/world/fx';

export async function showBee(stage: Stage, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  await import('../engine/models');
  // (the letters are painted in the type of the game)
  document.fonts.add(await new FontFace('Andika', `url(${andika})`, { weight: '700' }).load());
  const num = (k: string, d: number): number => Number(params.get(k) ?? d), get = (k: string, d: string): string => params.get(k) ?? d;
  stage.sea.mesh.visible = false;
  const only = params.get('only');
  if (only) { near(stage, only, params); return; }
  const fx = new Particles(), log: string[] = [], contest = params.has('contest');
  stage.scene.add(fx.group);
  const scene = new BeeScene(fx, { sound: (w, o) => log.push('sound ' + w + (o?.step !== undefined ? ' ' + o.step : '')), moment: w => log.push('MOMENT ' + w) });
  stage.scene.add(scene.group);
  scene.show({ player: { avatar: { species: get('who', 'conejito') as 'conejito', fur: get('fur', '#FFE3EE'), belly: '#FFFFFF', accent: '#FF9CC0', eyes: 'sparkle' } as never, outfit: { body: 'o_dress_strawberry', head: 'o_bow' } as never }, contest });
  stage.setHour(num('hour', scene.hour)); stage.sky.group.visible = false;
  const top = num('top', 64), bottom = num('bottom', 0), W = innerWidth, H = innerHeight, freeH = H - top - bottom, cam = stage.camera;
  const frame = (): void => {
    const v = scene.view(W / freeH), fov = W < H ? 40 : 32, tanH = Math.tan((fov * Math.PI) / 360), asp = W / H;
    const dist = Math.max(v.across / (2 * tanH * asp), (v.tall * (H / freeH)) / (2 * tanH));
    cam.fov = fov; cam.aspect = asp;
    cam.position.set(v.x, v.y + Math.sin(v.pitch) * dist, v.z + Math.cos(v.pitch) * dist); cam.lookAt(v.x, v.y, v.z);
    cam.setViewOffset(W, H, 0, -(top - bottom) / 2, W, H); cam.updateProjectionMatrix();
    stage.setShadowRange(8); stage.focusShadow(new THREE.Vector3(v.x, v.y, v.z));
  };
  frame(); scene.enter();
  let t = 0;
  const run = (secs: number): void => { for (let k = 0; k < Math.round(secs * 60); k++) { t += 1 / 60; scene.update(1 / 60, t); fx.update(1 / 60); } };
  const word = params.get('word');
  if (params.has('jar')) scene.cue({ op: 'rest', jar: num('jar', 0) });
  run(1.6);
  if (word) {
    const petals = [...get('petals', [...new Set(word + 'aeb')].join(''))];
    scene.cue({ op: 'word', word, is: get('is', word), petals, ghost: params.has('ghost'), hidden: params.has('hidden') });
    const n = num('n', 0), at = num('at', 1.6);
    if (n) {
      run(1.5);
      const gap = num('gap', 0.9);
      for (let i = 0; i < n; i++) { scene.cue({ op: 'right', petal: petals.indexOf(word[i]!), cell: i }); if (i < n - 1) run(gap); }
      if (n >= word.length) scene.cue({ op: 'done', jar: num('jar', 0) + 0.2 });
      if (params.has('full')) { run(3.4); scene.cue({ op: 'full' }); }
    }
    if (params.has('wrong')) { run(1.5); scene.cue({ op: 'wrong', petal: petals.length - 1 }); }
    if (params.has('hint')) { run(1.5); scene.cue({ op: 'hint', petal: petals.indexOf(word[n]!) }); }
    run(at);
  }
  frame();
  (window as unknown as { __bee: unknown }).__bee = { scene, log, stage, BEE_AT };
  if (params.has('live')) extras.push(dt => { t += dt; scene.update(dt, t); fx.update(dt); });
}

function near(stage: Stage, what: string, params: URLSearchParams): void {
  const g = new THREE.Group(), [yaw, pitch, dist] = (params.get('cam') ?? '0,0.05,4').split(',').map(Number) as [number, number, number], x = Number(params.get('x') ?? 0), y = Number(params.get('y') ?? 0);
  let upd: ((dt: number, t: number) => void) | null = null;
  if (what === 'bee') {
    const turns = [0, 0.6, Math.PI, 0];
    const all = turns.map((r, i) => { const b = new Abece(1); b.root.position.x = (i - 1.5) * 1.15; b.root.rotation.y = r; b.joy = i === 3 ? 1 : 0.3; g.add(b.root); return b; });
    upd = (dt, t) => all.forEach(b => b.update(dt, t));
  } else if (what === 'flowers') {
    const f = makeFlowers(1.4);
    f.all.forEach((q, i) => { q.root.position.set((i % 5 - 2) * 1.1, 0, 0); q.home = i < 5 ? 0 : -1.25; q.root.position.z = i < 5 ? 0 : 0.5; q.show([...'abcdefghij'][i]!); if (i === 7) setTimeout(() => q.hint(true), 0); g.add(q.root); });
    upd = (dt, t) => f.all.forEach(q => q.update(dt, t));
  } else if (what === 'comb') {
    const c = new Comb(); c.put({ x: 0, y: 0, z: 0, across: 4.6, cell: 0.95, below: 1, above: 2 });
    c.start(params.get('word') ?? 'rabbit', true); [...'rab'].forEach((l, i) => c.drop(i, l)); c.turn(3); g.add(c.root); upd = (dt, t) => c.update(dt, t);
  } else if (what === 'jar') {
    const all = [0, 0.4, 1, 1].map((k, i) => { const j = new Jar(); j.level(k); if (i > 1) j.cover(true, i === 3); j.root.position.x = (i - 1.5) * 1.3; g.add(j.root); return j; });
    upd = (dt, t) => all.forEach(j => j.update(dt, t));
  } else if (what === 'bloom') {
    const all = [1, 0.5, 0].map((k, i) => { const b = new Bloom(); if (i === 2) b.dress(true); b.shut(k < 1, k === 0.5 ? 1000 : 0, i === 2); b.root.position.x = (i - 1) * 2.3; g.add(b.root); return b; });
    upd = (dt, t) => all.forEach(b => b.update(dt, t));
  }
  for (let i = 0; i < 90; i++) upd?.(1 / 60, i / 60);
  stage.scene.add(g); stage.sky.group.visible = false; stage.scene.background = new THREE.Color('#DDF0C8');
  stage.camera.fov = 30; stage.camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); stage.camera.lookAt(x, y, 0); stage.camera.updateProjectionMatrix();
  stage.setShadowRange(5); stage.focusShadow(new THREE.Vector3(x, y, 0));
}
