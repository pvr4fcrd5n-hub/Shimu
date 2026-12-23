/** Regalos: any item of the shops as an object to look at: what goes into a present. */
import * as THREE from 'three';
import type { AnySpeciesId, ItemId } from '../../core/types';
import { itemColors, itemDef, itemModel } from '../../data';
import { Critter } from '../critter/rig';
import { rng, withDetail } from '../kit/geo';
import { buildModel, modelObject } from '../models';
import { pieceInfo, roomItem, styleOf } from '../room/catalog';
import { wearParts } from '../world/actor';
import { DOLL, fenceSample, shoePair, swatch } from '../world/thumbs';

/** `root` holds it centred on the origin, `SIZE` across at most. */
export interface Thing {
  root: THREE.Group;
  /** It has only one good side (a picture, a wallpaper): it sways instead of turning round. */
  sways: boolean;
  /** Its best side is the back (wings, a cape). */
  behind?: boolean;
  dispose(): void;
}
/** How big a thing is over its box (metres, its longest side). */
const SIZE = 0.44;
/** It is seen from very near: rounder than in a room. */
const NEAR = 2.4;

export function makeThing(item: ItemId, species: AnySpeciesId): Thing | null {
  const def = itemDef(item);
  if (!def) return null;
  const free = (o: THREE.Object3D): void => o.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
  const params = (colors: readonly string[]): Record<string, string> => Object.fromEntries(colors.map((c, i) => ['c' + i, c]));
  let obj: THREE.Object3D, dispose = (): void => free(obj), sways = false, tilt = 0, grow = 1;
  const slot = def.outfit?.slot, info = pieceInfo(item), style = styleOf(item), pair = slot === 'feet' ? shoePair(item, species) : null;
  if (pair) { obj = pair; tilt = 0.35; grow = 0.82; }
  else if (slot && slot !== 'ride') {
    // worn by the same pale doll as in the shops
    const doll = new Critter({ species, ...DOLL }, { blob: false, seed: 2, bare: true });
    wearParts(doll, { [slot]: item });
    for (let i = 0; i < 12; i++) doll.update(1 / 30, 3.2);
    obj = doll.root; dispose = () => doll.dispose(); grow = 1.24;
    sways = slot === 'face';
  } else if (info) {
    obj = modelObject(withDetail(NEAR, () => buildModel(info.shape, params(info.colors), rng(3))));
    const kind = info.spec.kind;
    sways = kind === 'wallhang'; tilt = kind === 'rug' ? 0.95 : kind === 'wallhang' ? 0.1 : 0; if (kind === 'rug') sways = true;
  } else if (style) {
    const kind = roomItem(item)?.kind, wall = kind === 'wall', fence = kind === 'fence', s = fence ? fenceSample(style) : swatch(wall ? 'wall' : kind === 'ground' ? 'ground' : 'floor', style);
    obj = s.obj; dispose = s.dispose; sways = true; tilt = wall || fence ? 0.1 : 0.8;
  } else obj = modelObject(withDetail(NEAR, () => buildModel(itemModel(item) ?? '?', params(itemColors(item)), rng(3))));
  // (a ride comes out half from the side: end on, the moon is a drop and the leaf a line)
  if (slot === 'ride') obj.rotation.y = -0.85;
  obj.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; });
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const k = (SIZE * grow) / (Math.max(size.x, size.y, size.z * 0.9) || 1), root = new THREE.Group(), lean = new THREE.Group();
  obj.position.sub(mid);
  lean.add(obj); lean.scale.setScalar(k); lean.rotation.x = tilt;
  root.add(lean);
  return { root, sways, behind: slot === 'back', dispose };
}
