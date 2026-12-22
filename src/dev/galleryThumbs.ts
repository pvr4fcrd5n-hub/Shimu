/** Gallery view `thumbs`: the shops' little pictures, without the game. `ids=a,b` or `slot=body`, `sp=gatito`, `size=96`. */
import * as THREE from 'three';
import type { AnySpeciesId } from '../core/types';
import { CATALOGS } from '../data';
import { Thumbs } from '../engine/world/thumbs';

export async function thumbsPage(q: URLSearchParams): Promise<void> {
  const size = Number(q.get('size') ?? 96), slot = q.get('slot');
  const ids = q.get('ids')?.split(',') ?? CATALOGS.itemList.filter(i => i.kind === 'outfit' && (!slot || i.outfit?.slot === slot)).map(i => i.id);
  const thumbs = new Thumbs(new THREE.WebGLRenderer({ alpha: true, antialias: true }));
  thumbs.setSpecies((q.get('sp') ?? 'gatito') as AnySpeciesId);
  document.body.innerHTML = '';
  document.body.style.cssText = 'margin:0;background:#FFF6E4;overflow:auto';
  const grid = document.createElement('div');
  grid.style.cssText = `display:flex;flex-wrap:wrap;gap:10px;padding:8px`;
  document.body.append(grid);
  for (const id of ids) {
    const url = thumbs.request({ kind: 'item', item: id, size });
    thumbs.pump(1);
    const card = document.createElement('div');
    card.style.cssText = `width:${size}px;border-radius:14px;background:#DDF0FA;font:10px sans-serif;text-align:center;overflow:hidden`;
    card.innerHTML = `<img width="${size}" height="${size}" src="${await url}"><div>${id}</div>`;
    grid.append(card);
  }
  document.body.dataset.ready = '1';
}
