/**
 * Look-dev gallery (not shipped to players): renders the stage, an island, models and critters
 * with URL parameters so screenshots can be compared.
 *   ?view=island|top|models|critters|room|story|thumbs   &hour=12.5   &cam=x,y,z,tx,ty,tz   &q=high|medium|low
 */
import * as THREE from 'three';
import { Stage } from '../engine/render/stage';
import { buildTerrain } from '../engine/world/terrain';
import { SHIMU } from '../data/islands/shimu';

const params = new URLSearchParams(location.search);
const view = params.get('view') ?? 'island';
const hour = Number(params.get('hour') ?? 12.5);

const canvas = document.createElement('canvas');
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none';
document.body.style.margin = '0';
document.body.appendChild(canvas);

const stage = new Stage(canvas, { preserveDrawingBuffer: true });
stage.setQuality((params.get('q') as 'high') ?? 'high');
stage.resize(innerWidth, innerHeight);
addEventListener('resize', () => stage.resize(innerWidth, innerHeight));
stage.setHour(hour);

const extras: ((dt: number, t: number) => void)[] = [];

async function main(): Promise<void> {
  if (view === 'island' || view === 'top') {
    const terrain = buildTerrain(SHIMU, 2048);
    stage.scene.add(terrain.mesh, ...terrain.ponds);
    stage.sea.setIsland(terrain.sdf, terrain.half);
    stage.setSeaColors(SHIMU.colors.shallow, SHIMU.colors.deep);
    const mod = await import('./galleryIsland');
    mod.populate(stage, terrain, extras);
    if (view === 'top') {
      stage.camera.fov = 30;
      stage.camera.position.set(0, 150, 0.01);
      stage.camera.lookAt(0, 0, 0);
      stage.setShadowRange(40);
      stage.focusShadow(new THREE.Vector3(0, 0, 0));
    } else {
      const c = (params.get('cam') ?? '0,17,29,0,1,2').split(',').map(Number);
      stage.camera.position.set(c[0], c[1], c[2]);
      stage.camera.lookAt(c[3], c[4], c[5]);
      stage.focusShadow(new THREE.Vector3(c[3], 0, c[5]));
    }
    stage.camera.updateProjectionMatrix();
  } else if (view === 'isla') {
    // a whole island with everything on it: &isl=numeros &cam=x,y,z,tx,ty,tz (or from above: &h=60 &at=x,z)
    const { ISLAND_DEFS } = await import('../data/islands'), { Island } = await import('../engine/world/island');
    await import('../engine/models');
    const def = ISLAND_DEFS[params.get('isl') ?? 'numeros']!, isl = new Island(def);
    stage.scene.add(isl.group);
    stage.sea.setIsland(isl.terrain.sdf, isl.terrain.half);
    stage.setSeaColors(def.colors.shallow, def.colors.deep, def.colors.sea === 'clouds', def.colors.glow);
    extras.push((dt, t) => { for (const f of isl.dyn) f(dt, t); });
    const c = (params.get('cam') ?? '').split(',').map(Number), at = (params.get('at') ?? '0,0').split(',').map(Number);
    if (c.length === 6) { stage.camera.position.set(c[0]!, c[1]!, c[2]!); stage.camera.lookAt(c[3]!, c[4]!, c[5]!); stage.setShadowRange(26); stage.focusShadow(new THREE.Vector3(c[3], 0, c[5])); }
    else { stage.camera.fov = 30; stage.camera.position.set(at[0]!, Number(params.get('h') ?? 130), at[1]! + 0.01); stage.camera.lookAt(at[0]!, 0, at[1]!); stage.setShadowRange(40); stage.focusShadow(new THREE.Vector3(at[0], 0, at[1])); }
    stage.camera.updateProjectionMatrix();
  } else if (view === 'fuegos') {
    (await import('./galleryFire')).showFire(stage, params, extras);
  } else if (view === 'show') {
    // a game played at a spot, at any moment (see galleryShow.ts for its scripts)
    await (await import('./galleryShow')).show(stage, params, extras);
  } else if (view === 'room') {
    // the inside of a casita (see galleryRoom.ts for its parameters)
    const mod = await import('./galleryRoom');
    await mod.show(stage, params, extras);
  } else if (view === 'thumbs') {
    // the shops' little pictures (see galleryThumbs.ts for its parameters)
    await (await import('./galleryThumbs')).thumbsPage(params);
    (window as unknown as { __ready: boolean }).__ready = true;
    return;
  } else if (view === 'marcos' || view === 'colores' || view === 'estampas') {
    // what decorates a photo (see galleryPhoto.ts for its parameters)
    await (await import('./galleryPhoto')).photoPage(view, params);
    (window as unknown as { __ready: boolean }).__ready = true;
    return;
  } else if (view === 'gifts' || view === 'papers' || view === 'gift' || view === 'door' || view === 'treat' || view === 'sky') {
    // the wrapped presents and their table (see galleryGifts.ts for its parameters)
    await (await import('./galleryGifts')).showGifts(stage, view, params, extras);
  } else if (view === 'bee') {
    // the garden of the bee that spells (see galleryBee.ts for its parameters)
    await (await import('./galleryBee')).showBee(stage, params, extras);
  } else if (view === 'race' || view === 'carts') {
    // the race (see galleryRace.ts for its parameters)
    const mod = await import('./galleryRace');
    await mod.showRace(stage, view, params, extras);
  } else if (view === 'sprites') {
    // the little lights of "El secreto del Faro" (see gallerySprites.ts for its parameters)
    const mod = await import('./gallerySprites');
    mod.showSprites(stage, params, extras);
  } else if (['story', 'set', 'cutouts', 'props', 'cast', 'covers', 'library'].includes(view)) {
    // the library's books (see galleryStory.ts for its parameters)
    const mod = await import('./galleryStory');
    await mod.showStory(stage, view, params, extras);
  } else if (view === 'leccion') {
    const mod = await import('./galleryLesson');
    await mod.show(stage, params);
  } else {
    const mod = await import('./galleryModels');
    await mod.show(stage, view, params, extras);
  }

  let last = performance.now();
  let time = Number(params.get('t') ?? 0);
  const frozen = params.has('t');
  let frames = 0;
  const loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!frozen) time += dt;
    for (const f of extras) f(dt, time);
    stage.frame(dt, time);
    if (++frames === 3) (window as unknown as { __ready: boolean }).__ready = true;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

(window as unknown as { __stage: Stage }).__stage = stage;
main().catch(err => { console.error(err); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;top:0;left:0;color:#b00;background:#fff;z-index:9">${String(err && err.stack || err)}</pre>`); (window as unknown as { __ready: boolean }).__ready = true; });
