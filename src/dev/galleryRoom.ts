/**
 * Room look-dev without the game: gallery.html?view=room
 *   &size=8|10|12   &room=starter|all|empty   &edit=1   &guest=1   &pet=gatito   &hour=11   &standins=1
 *   &wall=<pattern>,<hex>,<hex>   &floor=<pattern>,<hex>,<hex>   (hex without #)
 *   &place=garden (sizes 10 … 18) with &fence=<pattern or item>,… and &ground=<pattern or item>,…
 *   &ids=ga_swing,ga_bench (with room=all) only these shapes; the view itself is window.__roomView
 *   &zoom=1.6&px=0&py=0  come closer, looking at a point px, py of the picture (-1 … 1)
 * "all" places every furniture shape that fits (one of each) — handy to see new models in a room.
 * Mouse / touch decorating works here too (moves are applied at once, like the game would).
 */
import * as THREE from 'three';
import type { Stage } from '../engine/render/stage';
import type { PlacedFurniture, RoomState } from '../core/types';
import type { RoomScene } from '../engine/api';
import { firstFreeSpot } from '../core/room';
import { CATALOGS, itemDef } from '../data';
import { FURNITURE_MODELS, GARDEN_MODELS } from '../data/modelKit';
import { RoomView } from '../engine/room/view';
import { devFurnitureItem, devStyleItem, roomItems } from '../engine/room/catalog';
import '../engine/models';

export async function show(stage: Stage, params: URLSearchParams, extras: ((dt: number, t: number) => void)[]): Promise<void> {
  if (params.get('standins')) (await import('./roomStandins')).registerStandins();
  const garden = params.get('place') === 'garden';
  const size = Number(params.get('size') ?? (garden ? 10 : 8));
  const room: RoomState = { size, wall: null, floor: null, placed: [], ...(garden ? { outdoor: true } : {}) };
  const itemFor = (shape: string): string => (itemDef(shape)?.kind === 'furniture' ? shape : devFurnitureItem(shape));
  const kind = params.get('room') ?? 'starter';
  let uid = 0;
  const put = (item: string, near?: { x: number; z: number }): void => {
    const p = firstFreeSpot(room, roomItems(), item, near);
    if (p) room.placed.push({ uid: 'g' + uid++, item: p.item, x: p.x, z: p.z, rot: p.rot, ...(p.wall !== undefined ? { wall: p.wall } : {}) });
  };
  if (kind === 'starter') {
    const starter = garden ? CATALOGS.starterGardenSpots : (CATALOGS as { starterRoom?: Omit<PlacedFurniture, 'uid'>[] }).starterRoom;
    if (starter?.length) starter.forEach(p => room.placed.push({ uid: 'g' + uid++, ...p }));
    else ['fu_bed', 'fu_rug_round', 'fu_table', 'fu_lamp_floor', 'fu_plant'].forEach(s => put(itemFor(s)));
  } else if (kind === 'all') {
    // big things first, then rugs, small things and wall pieces
    const order = ['floor', 'rug', 'surface', 'wallhang'];
    const only = params.get('ids')?.split(',');
    [...(garden ? GARDEN_MODELS : FURNITURE_MODELS)].filter(m => !only || only.includes(m.id)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.w * b.d - a.w * a.d)
      .forEach(m => put(itemFor(m.id)));
  }
  const style = (k: 'wall' | 'floor' | 'fence' | 'ground'): string | null => {
    const v = params.get(k);
    if (!v) return null;
    const [pattern, ...cols] = v.split(',');
    if (itemDef(pattern)) return pattern;
    return devStyleItem(k, pattern, cols.map(c => '#' + c));
  };
  room.wall = style(garden ? 'fence' : 'wall'); room.floor = style(garden ? 'ground' : 'floor');

  const events: unknown[] = [];
  (window as unknown as { __events: unknown[] }).__events = events;
  let scene: RoomScene = {
    room,
    owner: { name: 'Dueña', avatar: { species: 'conejito', fur: '#FFE3EC', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'dot' } },
    edit: params.get('edit') === '1',
    ...(params.get('pet') ? { pet: { stage: 'pet', species: params.get('pet'), variant: Number(params.get('petv') ?? 0), grow: 0.6, outfit: {} } } : {}),
    ...(params.get('guest') ? { guest: { name: 'Visita', avatar: { species: 'osito', fur: '#E8B98C', belly: '#FFF1DC', accent: '#8FD3F4', eyes: 'sparkle' } } } : {}),
  } as RoomScene;
  const view = new RoomView((ev, payload) => {
    events.push([ev, payload]);
    if (ev === 'roomPlace') {
      // apply the move at once, as the game would
      const p = payload as { uid: string | null; item: string; x: number; z: number; rot: 0 | 1 | 2 | 3; wall?: 0 | 1 };
      const placed = room.placed.filter(q => q.uid !== p.uid);
      placed.push({ uid: p.uid ?? 'g' + uid++, item: p.item, x: p.x, z: p.z, rot: p.rot, ...(p.wall !== undefined ? { wall: p.wall } : {}) });
      scene = { ...scene, room: { ...room, placed } };
      room.placed = placed;
      view.setScene(scene);
    }
  }, () => undefined);
  (window as unknown as { __roomView: RoomView }).__roomView = view;
  view.attach(stage.camera);
  stage.scene.add(view.group);
  stage.sea.mesh.visible = false;
  stage.sky.group.visible = false;
  view.setScene(scene);
  view.enter();
  const hour = Number(params.get('hour') ?? 11);
  stage.setHour(hour);
  view.light(hour, stage);

  // camera: the same framing the game uses
  const cam = stage.camera;
  const place = (): void => {
    const portrait = innerHeight > innerWidth;
    cam.fov = portrait ? 40 : 32;
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    const rc = view.cameraFor(cam.fov, cam.aspect, innerWidth, innerHeight, { top: 0, right: 0, bottom: 0, left: 0 });
    const zoom = Number(params.get('zoom') ?? 1), dist = rc.dist / zoom;
    const flat = Math.cos(rc.pitch) * dist;
    const t = new THREE.Vector3(rc.tx, rc.ty, rc.tz);
    const px = Number(params.get('px') ?? 0) * rc.halfW, py = Number(params.get('py') ?? 0) * rc.halfH;
    t.x += Math.cos(rc.yaw) * px - Math.sin(rc.yaw) * Math.sin(rc.pitch) * py; t.z += -Math.sin(rc.yaw) * px - Math.cos(rc.yaw) * Math.sin(rc.pitch) * py; t.y += Math.cos(rc.pitch) * py;
    cam.position.set(t.x + Math.sin(rc.yaw) * flat, t.y + Math.sin(rc.pitch) * dist, t.z + Math.cos(rc.yaw) * flat);
    cam.lookAt(t);
    stage.setShadowRange(rc.range);
    stage.focusShadow(t);
  };

  // pointer → the room's own decorating input
  const ray = new THREE.Raycaster();
  const rayAt = (e: PointerEvent): THREE.Ray => {
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), cam);
    return ray.ray;
  };
  let down = -1;
  addEventListener('pointerdown', e => { if (down >= 0) return; down = e.pointerId; view.pointerDown(rayAt(e), e.clientX, e.clientY); });
  addEventListener('pointermove', e => { if (e.pointerId === down) view.pointerMove(rayAt(e), e.clientX, e.clientY); });
  addEventListener('pointerup', e => { if (e.pointerId !== down) return; down = -1; view.pointerUp(rayAt(e), false); });
  addEventListener('pointercancel', e => { if (e.pointerId !== down) return; down = -1; view.pointerUp(null, true); });
  addEventListener('keydown', e => { if (e.key === 'r') view.rotate(); });

  extras.push((dt, t) => {
    place();
    view.update(dt, t, cam.aspect);
  });
}
