/**
 * Look-dev of what decorates a photo (the photo itself comes from `/muestra.png`, which the look script answers with a real one).
 *   ?view=marcos     every frame    &only=postal,olas &size=300 &filtro=sol
 *   ?view=colores    every filter   &size=300
 *   ?view=estampas   every sticker for everybody, cut out, on the photo's colours
 */
import * as THREE from 'three';
import { PHOTO_FRAMES, PHOTO_THINGS, PHOTO_WORDS } from '../data/photo';
import type { ThumbRequest } from '../engine/api';
import { hasModel } from '../engine/models';
import { Thumbs } from '../engine/world/thumbs';
import { artOf } from '../ui/screens/photo/art';
import { drawPhoto, loadFrame } from '../ui/screens/photo/compose';
import { PHOTO_FILTERS } from '../ui/screens/photo/filters';

export async function photoPage(view: string, q: URLSearchParams): Promise<void> {
  const thumbs = new Thumbs(new THREE.WebGLRenderer({ alpha: true, antialias: true })), size = Number(q.get('size') ?? 300), only = q.get('only')?.split(',');
  const world = { renderThumb: async (req: ThumbRequest): Promise<string> => { const url = thumbs.request(req); let done = false; void url.then(() => { done = true; }, () => { done = true; }); while (!done) { thumbs.pump(1); await new Promise(r => setTimeout(r, 0)); } return url; } };
  document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;background:#FFF6E4;overflow:auto';
  const grid = document.createElement('div'); grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;padding:8px'; document.body.append(grid);
  await document.fonts?.load("700 40px 'DynaPuff Variable'").catch(() => undefined);
  const card = (el: HTMLElement, name: string, bg = 'transparent'): void => { const d = document.createElement('div'); d.style.cssText = `background:${bg};border-radius:12px;font:11px sans-serif;text-align:center`; d.append(el); const t = document.createElement('div'); t.textContent = name; d.append(t); grid.append(d); };
  const say = { place: 'La Boutique de Mimi', date: '24 de diciembre' };
  if (view === 'estampas') {
    for (const key of [...PHOTO_WORDS.map(w => `w:${w.id}`), ...PHOTO_THINGS.map(t => (hasModel(t) && t === 'star' ? `m:${t}` : `t:${t}`))]) {
      const a = await artOf(world, key, true); if (!a) { card(document.createElement('i'), `¡falta ${key}!`, '#f66'); continue; }
      const im = document.createElement('canvas'); im.width = a.width; im.height = a.height; im.getContext('2d')!.drawImage(a, 0, 0); im.style.cssText = `height:${key[0] === 'w' ? 64 : 92}px;padding:6px`; card(im, key, '#A9DDB8');
    }
  } else {
    const photo = new Image(); photo.src = '/muestra.png'; await photo.decode();
    const jobs = view === 'colores' ? [null, ...PHOTO_FILTERS.map(f => f.id)].map(f => ({ name: f ?? 'normal', frame: null, filter: f })) : PHOTO_FRAMES.filter(f => !only || only.includes(f.id)).map(f => ({ name: f.id, frame: f.id, filter: q.get('filtro') }));
    for (const j of jobs) {
      await loadFrame(world, j.frame);
      const cv = document.createElement('canvas'); cv.width = cv.height = size * 2; cv.style.cssText = `width:${size}px;height:${size}px;display:block;border-radius:8px`;
      const t0 = performance.now(); drawPhoto(cv.getContext('2d')!, size * 2, photo, { frame: j.frame, filter: j.filter, stickers: [] }, say); card(cv, `${j.name} · ${Math.round(performance.now() - t0)} ms`);
    }
  }
  document.body.dataset.ready = '1';
}
