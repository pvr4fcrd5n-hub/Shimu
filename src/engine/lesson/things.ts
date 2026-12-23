/** Any thing of the lessons as an object, by its name in `LESSON_THINGS` (src/data/lessonThings.ts). */
import * as THREE from 'three';
import type { Hex, ItemId } from '../../core/types';
import { itemColors, itemDef, itemModel } from '../../data';
import { LESSON_THINGS, type LessonThing } from '../../data/lessonThings';
import { outfitParts } from '../critter/outfits';
import { SPECIES_DEFS } from '../critter/species';
import { Geo, rng } from '../kit/geo';
import { buildModel, hasModel, modelObject, type Model, type Params } from '../models';
import '../models/lesson';
import { pieceInfo } from '../room/catalog';
import { bodyThing } from './body';
import { doingThing } from './doing';
import { groupThing } from './group';

export interface Thing { obj: THREE.Object3D; model: Model; def: LessonThing; dispose(): void }

/** A piece of clothing that nobody wears, or something for the hand that nobody holds: set down on the floor. */
function loose(item: ItemId, color?: Hex): Model | null {
  const shape = itemModel(item), own = itemColors(item), parts = shape ? Object.values(outfitParts({ [shape]: color ? [color, ...own.slice(1)] : own }, SPECIES_DEFS.gatito))[0] : undefined;
  if (!parts) return null;
  const g = new Geo(), out = new Geo();
  for (const p of [parts.head, parts.face, parts.neck, parts.torso, parts.hand, parts.skirt?.g]) if (p) g.merge(p);
  for (const s of [1, -1] as const) {
    const arm = parts.arm?.(s), leg = parts.leg?.(s);
    if (arm) g.merge(arm, { at: [s * 0.13, 0.4, 0], rot: [0, 0, s * 0.35] });
    if (leg) g.merge(leg, { at: [s * 0.085, 0.13, 0] });
  }
  const b = g.build(); b.computeBoundingBox();
  const { min, max } = b.boundingBox!; b.dispose();
  out.merge(g, { at: [-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2] });
  return { soft: out };
}

export function thingObject(name: string, o: { color?: Hex; how?: string; seed?: number; shadows?: boolean } = {}): Thing | null {
  const def = LESSON_THINGS[name];
  if (!def) return null;
  if (def.body) return bodyThing(def.body, def, o.shadows ?? true);
  if (def.doing) return doingThing(def.doing, def);
  if (def.group) return groupThing(def.group, def);
  const piece = def.item ? pieceInfo(def.item) : null, id = def.model ?? piece?.shape ?? (def.item ? itemModel(def.item) : undefined);
  // (an outfit piece by its own shape: a world model may have the same name, as the hot-air balloon and the party one)
  const worn = def.item && !def.model && itemDef(def.item)?.kind === 'outfit' ? loose(def.item, o.color) : null;
  if (!worn && (!id || !hasModel(id))) return null;
  const p: Params = { ...def.ask }, colors = def.colors ?? (piece ? piece.colors : def.item ? itemColors(def.item) : []);
  colors.forEach((c, i) => { p['c' + i] = c; });
  if (o.color) p.c0 = o.color;
  if (o.how) p.how = o.how;
  const model = worn ?? buildModel(id!, p, rng(o.seed ?? 3)), obj = new THREE.Group(), body = modelObject(model, o.shadows ?? true);
  (body.userData.update as ((dt: number, t: number) => void) | undefined)?.(0, 1.3);
  if (def.size) body.scale.setScalar(def.size);
  obj.add(body);
  return { obj, model, def, dispose: () => obj.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh && !m.geometry.userData.shared) m.geometry.dispose(); }) };
}
