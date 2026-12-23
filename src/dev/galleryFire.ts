/** The fireworks of Las doce uvas, side by side at one moment: ?view=fuegos&set=shapes|bursts|digits|up&at=0.9 (seconds since they open; without it they go on and on). */
import * as THREE from 'three';
import type { Stage } from '../engine/render/stage';
import { FIRE_SHAPES } from '../data/fireShapes';
import { BURSTS, Fireworks, type Rocket } from '../engine/world/fireworks';

export function showFire(stage: Stage, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): void {
  const fw = new Fireworks(6000), set = params.get('set') ?? 'shapes', stop = params.has('at') ? Number(params.get('at')) : Infinity, D = 40;
  fw.density = Number(params.get('density') ?? 1);
  stage.scene.add(fw.mesh); stage.setHour(0);
  const what: Rocket['what'][] = set === 'bursts' ? BURSTS : set === 'digits' ? [...'2027'].map(n => ({ digit: Number(n) })) : set === 'one' ? [(params.get('what') ?? 'heart') as Rocket['what']] : FIRE_SHAPES;
  const cam = stage.camera; cam.fov = 32; cam.updateProjectionMatrix(); cam.position.set(0, 3, D); cam.lookAt(0, 14, 0); cam.updateMatrixWorld();
  const tall = 2 * D * Math.tan((cam.fov * Math.PI) / 360), wide = tall * cam.aspect, cols = Math.max(1, Math.round(Math.sqrt((what.length * wide) / tall))), rows = Math.ceil(what.length / cols), cell = Math.min(wide / cols, tall / rows);
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), over = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), mid = cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(D).add(cam.position);
  const fire = (): void => what.forEach((w, i) => {
    const to = mid.clone().addScaledVector(right, ((i % cols) - (Math.min(cols, what.length) - 1) / 2) * (wide / cols)).addScaledVector(over, ((rows - 1) / 2 - Math.floor(i / cols)) * (tall / rows));
    fw.launch({ to, what: w, size: cell * (set === 'digits' ? 0.36 : 0.4), up: set === 'up' ? 0.8 : 0 });
  });
  const px = window.innerHeight * Math.min(2, window.devicePixelRatio);
  fw.look(cam, px); fire();
  let t = 0, again = 0;
  const step = (dt: number): void => { t += dt; again += dt; if (stop === Infinity && again > 3.6) { again = 0; fire(); } fw.update(dt); fw.look(cam, px); };
  if (stop < Infinity) { while (t < stop) step(1 / 60); extras.push(() => { cam.position.set(0, 3, D); cam.lookAt(0, 14, 0); }); }
  else extras.push(dt => { cam.position.set(0, 3, D); cam.lookAt(0, 14, 0); step(dt); });
}
