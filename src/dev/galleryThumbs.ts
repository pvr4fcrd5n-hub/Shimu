/** Gallery view `thumbs`: the shops' little pictures, without the game. `ids=a,b` or `slot=body`, `sp=gatito`, `size=96`; `gifts=1`: those of the wrapping table; `lesson=all` or `lesson=cat,book`: the things of the lessons. */
import * as THREE from 'three';
import type { AnySpeciesId } from '../core/types';
import { CATALOGS } from '../data';
import { GIFT_BOWS, GIFT_PAPERS, GIFT_RIBBONS } from '../data/gifts';
import type { ThumbRequest } from '../engine/api';
import { LESSON_THINGS } from '../data/lessonThings';
import type { ChatColor } from '../data/schema';
import { POSES } from '../engine/world/photo';
import { Thumbs } from '../engine/world/thumbs';
import type { CritterLook } from '../core/types';

const DEFAULT_LOOK = { species: 'gatito', fur: '#E8B27A', belly: '#FFF3DE', accent: '#F59BB8', eyes: 'spark' };
const MOODS = ['smile', 'laugh', 'wink', 'silly', 'love', 'wow', 'surprise', 'grumpy', 'sad', 'sleepy'] as const;

/** `door*4`, `rock:purple`: so many of them, in that colour. */
function thing(text: string, size: number): ThumbRequest {
  const [rest, color] = text.split(':'), [is, n] = rest!.split('*');
  return { kind: 'thing', is: is!, size, ...(n ? { n: Number(n) } : {}), ...(color ? { color: color as ChatColor } : {}) };
}

export async function thumbsPage(q: URLSearchParams): Promise<void> {
  const size = Number(q.get('size') ?? 96), slot = q.get('slot');
  const ids = q.get('ids')?.split(',') ?? CATALOGS.itemList.filter(i => i.kind === 'outfit' && (!slot || i.outfit?.slot === slot)).map(i => i.id);
  const lesson = q.get('lesson'), names = lesson === 'all' ? Object.keys(LESSON_THINGS) : lesson?.split(',');
  // `posing=gatito,ajolote`: every pose and every face of the Modo foto
  const posing = q.get('posing')?.split(',').flatMap((sp): [string, ThumbRequest][] => {
    const avatar = { ...DEFAULT_LOOK, species: sp } as CritterLook, outfit = Object.fromEntries((q.get('wear') ?? '').split(',').filter(Boolean).map(w => w.split(':')));
    return [...POSES.map((pose): [string, ThumbRequest] => [pose, { kind: 'posing', avatar, outfit, pose, size }]), ...MOODS.map((mood): [string, ThumbRequest] => [mood, { kind: 'posing', avatar, outfit, mood, size }])];
  });
  // `acts=gatito,conejito`: the movements of the chats, with their signs
  const acts = q.get('acts')?.split(',').flatMap(sp => (['jump', 'turn', 'dance', 'sit', 'lie', 'sleep', 'wave', 'fly', 'star', 'heart', 'hug', 'hide', 'hands_up', 'think'] as const).map((act): [string, ThumbRequest] => [
    act, { kind: 'posing', avatar: { ...DEFAULT_LOOK, species: sp } as CritterLook, outfit: Object.fromEntries((q.get('wear') ?? '').split(',').filter(Boolean).map(w => w.split(':'))), act, size }]));
  const models = q.get('models')?.split(',');
  const jobs: [string, ThumbRequest][] = posing ?? acts ? (posing ?? acts)! : models ? models.map(m => [m, m.startsWith('=') ? thing(m.slice(1), size) : { kind: 'model', model: m, size }]) : names ? names.map(is => [is, { kind: 'thing', is, size }]) : q.has('gifts')
    ? [...GIFT_PAPERS.map((p): [string, ThumbRequest] => [p.id, { kind: 'gift', part: 'paper', look: { paper: p.id, ribbon: 'rosa', bow: 'mono' }, size }]), ...GIFT_RIBBONS.map((r): [string, ThumbRequest] => [r.id, { kind: 'gift', part: 'ribbon', look: { paper: 'mar', ribbon: r.id, bow: 'mono' }, size }]),
      ...GIFT_BOWS.map((b): [string, ThumbRequest] => [b.id, { kind: 'gift', part: 'bow', look: { paper: 'mar', ribbon: 'cereza', bow: b.id }, size }]), ...GIFT_PAPERS.map((p, i): [string, ThumbRequest] => [p.id + ' +', { kind: 'gift', part: 'present', look: { paper: p.id, ribbon: GIFT_RIBBONS[(i + 2) % GIFT_RIBBONS.length]!.id, bow: GIFT_BOWS[i % 3]!.id }, size }])]
    : ids.map(id => [id, { kind: 'item', item: id, size }]);
  const thumbs = new Thumbs(new THREE.WebGLRenderer({ alpha: true, antialias: true }));
  thumbs.setSpecies((q.get('sp') ?? 'gatito') as AnySpeciesId);
  document.body.innerHTML = '';
  document.body.style.cssText = 'margin:0;background:#FFF6E4;overflow:auto';
  const grid = document.createElement('div');
  grid.style.cssText = `display:flex;flex-wrap:wrap;gap:10px;padding:8px`;
  document.body.append(grid);
  for (const [id, req] of jobs) {
    const url = thumbs.request(req);
    let done = false; void url.then(() => { done = true; }, () => { done = true; });
    while (!done) { thumbs.pump(1); await new Promise(r => setTimeout(r, 0)); }
    const card = document.createElement('div');
    card.style.cssText = `width:${size}px;border-radius:14px;background:#DDF0FA;font:10px sans-serif;text-align:center;overflow:hidden`;
    card.innerHTML = `<img width="${size}" height="${size}" src="${await url}"><div>${id}</div>`;
    grid.append(card);
  }
  document.body.dataset.ready = '1';
}
