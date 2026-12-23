/**
 * Model studio for look-dev: ?view=models&ids=a,b,c&cols=4&gap=3 (ids may carry params: tree_fruit:fruit=orange)
 * &pad=1&gap=1.4 for things smaller than a child, &kid=1 puts a child of the lessons beside them
 */
import * as THREE from 'three';
import type { Stage } from '../engine/render/stage';
import { Geo, rng } from '../engine/kit/geo';
import { MAT } from '../engine/kit/material';
import { buildModel, modelObject, modelIds, type Params } from '../engine/models/types';
import '../engine/models';
import '../engine/models/lesson';
import { ALL_FURNITURE_MODELS } from '../data/modelKit';

export async function show(stage: Stage, view: string, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  if (view === 'critters') { const m = await import('./galleryCritters'); return m.show(stage, params, extras); }
  const ids = (params.get('ids') ?? modelIds().join(',')).split(',').filter(Boolean);
  const cols = Number(params.get('cols') ?? Math.ceil(Math.sqrt(ids.length * 1.6)));
  const gap = Number(params.get('gap') ?? 3);
  const rows = Math.ceil(ids.length / cols);
  // studio floor
  const floor = new Geo();
  floor.cyl(60, 60, 0.2, { at: [0, -0.1, 0], c: params.get('floor') ?? '#A5E28C' }, 48);
  const fm = new THREE.Mesh(floor.build(), MAT.solid);
  fm.receiveShadow = true;
  stage.scene.add(fm);
  stage.sea.mesh.visible = false;
  ids.forEach((spec, i) => {
    const [id, ...kv] = spec.split(':');
    const p: Params = {};
    // params: tree_fruit:fruit=orange   colours: apple:c0=F0606A (hex without #)
    for (const pair of kv) { const [k, v] = pair.split('='); p[k] = /^c\d$/.test(k) ? '#' + v : isNaN(Number(v)) ? v : Number(v); }
    const obj = modelObject(buildModel(id, p, rng(Number(params.get('seed') ?? 5) + i * 13)));
    const cx = (i % cols) - (cols - 1) / 2, cz = Math.floor(i / cols) - (rows - 1) / 2;
    obj.position.set(cx * gap, 0, cz * gap);
    obj.rotation.y = Number(params.get('yaw') ?? 0);
    stage.scene.add(obj);
    // &fp=1: draw each furniture model's footprint (room cells of 0.5) so its fit can be judged
    const fm2 = params.has('fp') ? ALL_FURNITURE_MODELS.find(m => m.id === id) : undefined;
    if (fm2) {
      const fp = new Geo();
      const wall = fm2.kind === 'wallhang';
      const fw = fm2.w * 0.5, fd = wall ? 0.06 : fm2.d * 0.5;
      fp.box(fw, 0.012, fd, { at: [0, 0.006, wall ? -0.03 : 0], c: '#FFFFFF' });
      for (let cx2 = 0; cx2 <= fm2.w; cx2++) fp.box(0.012, 0.016, fd, { at: [-fw / 2 + cx2 * 0.5, 0.008, wall ? -0.03 : 0], c: '#E86A9E' });
      if (!wall) for (let cz2 = 0; cz2 <= fm2.d; cz2++) fp.box(fw, 0.016, 0.012, { at: [0, 0.008, -fd / 2 + cz2 * 0.5], c: '#E86A9E' });
      const fpm = new THREE.Mesh(fp.build(), MAT.solid);
      fpm.position.copy(obj.position);
      fpm.rotation.y = obj.rotation.y;
      fpm.receiveShadow = true;
      stage.scene.add(fpm);
      // wall pieces are modelled around y = 0 (their centre): lift them to hanging height for the picture
      if (wall) obj.position.y = 1.0;
    }
    if (obj.userData.update) extras.push(obj.userData.update as (dt: number, t: number) => void);
  });
  if (params.has('kid')) {
    // &kid=1: a child of the lessons beside the first model, to judge its size (1 unit = to the top of the head)
    const { Critter } = await import('../engine/critter/rig'), { LESSON_PEOPLE } = await import('../data/lessonThings');
    const kid = new Critter(LESSON_PEOPLE.beto!.avatar, { shadows: true });
    kid.root.position.set(-(cols / 2) * gap - 0.35, 0, -((rows - 1) / 2) * gap);
    stage.scene.add(kid.root);
    extras.push((dt, t) => kid.update(dt, t));
  }
  const w = cols * gap, d = rows * gap;
  const c = (params.get('cam') ?? '').split(',').map(Number);
  if (c.length === 6) { stage.camera.position.set(c[0], c[1], c[2]); stage.camera.lookAt(c[3], c[4], c[5]); }
  else {
    // `pad` = extra distance: 6 suits big props, 1 suits small items (with gap≈0.8 and ly≈0.15)
    const dist = Math.max(w * 0.95, d * 1.6) + Number(params.get('pad') ?? 6);
    stage.camera.position.set(0, dist * 0.52, dist * 0.82 + d * 0.2);
    stage.camera.lookAt(0, Number(params.get('ly') ?? 1), 0);
  }
  stage.setShadowRange(Math.max(params.has('pad') ? 3 : 12, Math.max(w, d) * 0.7));
  stage.focusShadow(new THREE.Vector3(0, 0, 0));
}
