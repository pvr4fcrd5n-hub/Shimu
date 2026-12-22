/**
 * Look-dev for the little lights of "El secreto del Faro":
 *   gallery.html?view=sprites                       everybody, happy
 *   gallery.html?view=sprites&feel=cheer            everybody, in one feeling
 *   gallery.html?view=sprites&who=rojo              one of them, in the eight feelings
 *   gallery.html?view=sprites&lamp=5                the lamp of the Faro with five bands, and the beams (&beams=fan|wheel|white)
 *   gallery.html?view=sprites&who=ultra&look=lines  how Ultravioleta is seen: whole, lines, none (&fill=0.5&inked=1: half drawn)
 *   &hour=21   &t=1.2 (a still)   &talk=1   &yaw=0.6 (from the side)   &pitch=0.35
 */
import * as THREE from 'three';
import type { Stage } from '../engine/render/stage';
import { Cloud, makeSprite, Ultra, type Look, type SpriteId } from '../engine/story/sprite';
import { Beams, Lamp, Mist } from '../engine/story/glow';
import { CAMPAIGN } from '../data/campaign/chapters';
import type { Feel } from '../data/campaign/types';
import { buildModel, modelObject } from '../engine/models/types';
import '../engine/models/buildings';

const ALL: SpriteId[] = ['rojo', 'naranja', 'amarillo', 'verde', 'azul', 'anil', 'violeta', 'ultra', 'lumi', 'bruma'];
const FEELS: Feel[] = ['happy', 'cheer', 'wow', 'think', 'sad', 'shy', 'sleepy', 'proud'];

export function showSprites(stage: Stage, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): void {
  stage.sea.mesh.visible = false;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#9BDB86' }));
  ground.receiveShadow = true; stage.scene.add(ground);
  const mist = new Mist(); stage.scene.add(mist.mesh);
  const cam = stage.camera, yaw = Number(params.get('yaw') ?? 0), pitch = Number(params.get('pitch') ?? 0.32), still = params.has('t');
  const aim = (x: number, y: number, z: number, dist: number): void => {
    cam.fov = 32; cam.near = 0.1;
    cam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist);
    cam.lookAt(x, y, z); cam.updateProjectionMatrix(); stage.setShadowRange(8); stage.focusShadow(new THREE.Vector3(x, 0, z));
  };
  const aspect = innerWidth / innerHeight, fit = (w: number, h: number): number => Math.max(h, w / aspect) / (2 * Math.tan((16 * Math.PI) / 180));

  if (params.has('lamp')) {
    const n = Number(params.get('lamp')), kind = params.get('beams');
    stage.scene.add(modelObject(buildModel('lighthouse')));
    const lamp = new Lamp(CAMPAIGN.sparks.map(s => s.colors[0]), CAMPAIGN.sparks.map(s => s.colors[1]));
    lamp.group.position.y = 7.7; lamp.on = true; lamp.set(CAMPAIGN.sparks.map((_, i) => i < n), true); stage.scene.add(lamp.group);
    const beams = new Beams(); beams.mesh.position.y = 7.7; stage.scene.add(beams.mesh);
    beams.k = kind ? Number(params.get('k') ?? 0.8) : 0;
    if (kind === 'fan') { beams.above = Number(params.get('step') ?? 0.15); beams.pitch = 0.72; beams.twin = 1; beams.turn = Math.PI / 2; beams.length = 40; beams.wide = 2.4; }
    else if (kind === 'white') { beams.pitch = 0.62; beams.twin = 1; beams.turn = Math.PI / 2; beams.length = 40; beams.wide = 2.4; }
    else { beams.around = Math.PI * 2 / 7; beams.turn = Number(params.get('turn') ?? 0.2); }
    aim(0, Number(params.get('y') ?? 6), 0, Number(params.get('dist') ?? 18));
    extras.push((dt, t) => { mist.begin(); if (kind) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + t * 0.12; mist.hold(Math.cos(a) * 2, 7.6 + Math.sin(i * 2.3) * 0.4, Math.sin(a) * 2, 1.15, 0.42, i); } lamp.update(still ? 1 : dt); beams.update(); mist.end(dt); });
    return;
  }

  const who = params.get('who') as SpriteId | null, feel = (params.get('feel') ?? 'happy') as Feel;
  const list: [SpriteId, Feel][] = who ? FEELS.map(f => [who, f]) : ALL.map(id => [id, feel]);
  const cols = who ? 4 : 5, gap = Number(params.get('gap') ?? 0.95), rows = Math.ceil(list.length / cols);
  const made = list.map(([id, f], i) => {
    const s = makeSprite(id); s.feel(f);
    if (s instanceof Cloud) s.mist = mist;
    if (s instanceof Ultra) { s.now((params.get('look') ?? 'whole') as Look); if (params.has('fill')) { s.byHand = true; s.line = 1; s.fill = Number(params.get('fill')); s.inked = Number(params.get('inked') ?? 1); } }
    stage.scene.add(s.root, ...s.lights);
    return { s, x: ((i % cols) - (Math.min(cols, list.length) - 1) / 2) * gap, y: 0.62 + (rows - 1 - Math.floor(i / cols)) * 0.95, z: 0 };
  });
  aim(0, 0.62 + ((rows - 1) * 0.95) / 2, 0, fit(cols * gap + 0.4, rows * 0.95 + 0.55));
  let warm = still ? 90 : 0;
  extras.push((dt, t) => {
    const step = (d: number, at: number): void => { mist.begin(); for (const m of made) { if (params.has('talk')) m.s.say(1); m.s.update(d, at, m, { x: m.x, z: 20 }, cam.position, m.y < 1 ? 0 : null); } mist.end(d); };
    for (; warm > 0; warm--) step(1 / 30, t - warm / 30);
    step(still ? 0.001 : dt, t);
  });
}
