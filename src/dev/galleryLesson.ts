/**
 * The 3D pictures of the lessons: ?view=leccion&pack=<file under /content/packs, or a unit file served by the dev server>
 *   &from=0&n=6   which ones     &ids=a,b   by their id     &w=720&h=480 size     &cols=3     &bare=1 only the id under each
 *   &try=park:day,forest:sunset   the bare places with a few people, to look at them
 *   &things=tree,log:blue   single things of the lessons beside a child, for their looks and their size   &place=park
 */
import '../ui/styles/index.css';
import type { PictureSpec } from '../core/types';
import { PictureJob } from '../engine/lesson';
import type { Stage } from '../engine/render/stage';

const sample = (place: string, time: string): PictureSpec => ({
  id: `try-${place}-${time}`, alt: '', place: place as PictureSpec['place'], time: time as 'day',
  sign: place === 'classroom' ? 'Today is Monday' : place === 'stage' ? 'Talent Show' : undefined,
  things: place === 'map' ? ([['house', -4.1, -1.3], ['house', -2.6, -1.3], ['house', -1.1, -1.3], ['house', 1.1, -1.3], ['house', 2.6, -1.3], ['house', -2.6, 1.3], ['house', -1.1, 1.3], ['house', 1.1, 1.3], ['house', 2.6, 1.3], ['house', 4.1, 1.3]] as const).map(([is, x, z], i) => ({ is, x, z, size: 0.85, label: ['library', 'fire station', 'bakery', 'movie theater', 'restaurant', 'school', 'toy store', 'museum', 'hospital', 'bank'][i] })) : place === 'bedroom' ? [{ is: 'bed', x: -2, z: -1 }, { is: 'toy_box', x: 2.4, z: -1.2 }, { is: 'ball', x: 1.2, z: 1, color: '#6FA8E8' }] : place === 'classroom' ? [{ is: 'desk', x: -2.2, z: 0 }, { is: 'books', x: 0, z: 0, on: 'desk' }] : place === 'stage' ? [] : [{ is: 'bench', x: -2, z: -0.8 }, { is: 'tree', x: 2.9, z: -1.4 }, { is: 'ball', x: 1.2, z: 1.2, color: '#F2706B' }],
  cast: place === 'map' ? [{ who: 'ana', x: 0, z: 2.3, does: 'walk', turn: 180, label: 'Ana' }] : place === 'stage' ? [{ who: 'mia', x: -1.6, z: 0.5, does: 'sing' }, { who: 'leo', x: 0, z: 0.4, does: 'guitar' }, { who: 'nico', x: 1.7, z: 0.5, does: 'dance' }]
    : place === 'bedroom' ? [{ who: 'ana', x: 0, z: 0, does: 'sleep', on: 'bed' }, { who: 'memo', x: 1.2, z: 0.2, does: 'read' }]
      : [{ who: 'ana', x: 0, z: 0, does: 'sit', on: place === 'classroom' ? undefined : 'bench' }, { who: 'leo', x: 0.3, z: 0.8, does: 'run' }, { who: 'lupe', x: 1.9, z: 0.3, does: 'wave', label: 'Lupe' }],
});

export async function show(stage: Stage, params: URLSearchParams): Promise<void> {
  await document.fonts?.load("700 20px 'DynaPuff Variable'").catch(() => []);
  const box = document.createElement('div'), cols = Number(params.get('cols') ?? 3), w = Number(params.get('w') ?? 720), h = Number(params.get('h') ?? 450);
  box.style.cssText = `position:fixed;inset:0;overflow:auto;background:#fff;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;padding:8px;align-content:start;font:600 13px sans-serif;color:#4A3B5C`;
  document.body.appendChild(box);
  let list: PictureSpec[] = [];
  if (params.has('things')) list = params.get('things')!.split(',').map(s => {
    const [is, how] = s.split(':');
    return { id: is!, alt: how ?? '', place: (params.get('place') ?? 'plain') as PictureSpec['place'], time: (params.get('time') ?? 'day') as 'day', things: [{ is: is!, x: 0.55, z: 0, how: how as 'sleep' }], cast: [{ who: 'mia', x: -0.7, z: 0.1 }] };
  });
  else if (params.has('try')) list = params.get('try')!.split(',').map(s => { const [p, t] = s.split(':'); return sample(p!, t ?? 'day'); });
  else {
    const d = await (await fetch(params.get('pack')!)).json() as { pictures?: PictureSpec[] };
    list = d.pictures ?? [];
    if (params.has('ids')) { const ids = params.get('ids')!.split(','); list = list.filter(p => ids.includes(p.id)); }
    else list = list.slice(Number(params.get('from') ?? 0), Number(params.get('from') ?? 0) + Number(params.get('n') ?? 6));
  }
  for (const spec of list) {
    const t0 = performance.now(), job = new PictureJob({ spec, w, h });
    while (!job.step()) { /* all at once here */ }
    const url = job.draw(stage.renderer), fig = document.createElement('figure'), img = new Image();
    job.dispose();
    fig.style.margin = '0'; img.src = url; img.style.cssText = 'width:100%;display:block;border-radius:14px';
    fig.append(img, Object.assign(document.createElement('figcaption'), { textContent: params.has('bare') ? spec.id : `${spec.id} · ${spec.place} · ${Math.round(performance.now() - t0)} ms · ${spec.alt}` }));
    box.appendChild(fig);
  }
  document.body.dataset.ready = '1';
}
