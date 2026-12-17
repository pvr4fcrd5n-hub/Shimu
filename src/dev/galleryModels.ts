/**
 * Model studio for look-dev: ?view=models&ids=a,b,c&cols=4&gap=3 (ids may carry params: tree_fruit:fruit=orange)
 */
import * as THREE from 'three';
import type { Stage } from '../engine/render/stage';
import { Geo, rng } from '../engine/kit/geo';
import { MAT } from '../engine/kit/material';
import { buildModel, modelObject, modelIds, type Params } from '../engine/models/types';
import '../engine/models';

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
    if (obj.userData.update) extras.push(obj.userData.update as (dt: number, t: number) => void);
  });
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
