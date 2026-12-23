/**
 * The pictures the photos are decorated with: the game's own 3D things, drawn small by the world (`renderThumb`),
 * trimmed, and for a sticker cut out with a white edge. A key says which one:
 *   m:daisy  a model · t:cake  a thing of the lessons · i:shell_fan  an item (a find, an earned sticker) · n:tula  a friend · w:hello  a word (./words.ts)
 * They are made once and kept while the game is open.
 */
import type { WorldApi } from '../../../engine/api';
import type { ThumbRequest } from '../../../engine/api';
import { PHOTO_WORDS } from '../../../data/photo';
import { wordArt } from './words';

export type ArtKey = string;
type Art = HTMLCanvasElement;

const PX = 320;

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  return [cv, cv.getContext('2d')!];
}

function requestOf(key: ArtKey): ThumbRequest | null {
  const kind = key[0], id = key.slice(2), size = PX / 2;
  switch (kind) {
    case 'm': return { kind: 'model', model: id, size };
    case 't': return { kind: 'thing', is: id, size };
    case 'i': return { kind: 'item', item: id, size };
    case 'n': return { kind: 'npc', npc: id, size };
    default: return null;
  }
}

/** Without the empty margins (nothing at all: null). */
function trim(img: HTMLImageElement): Art | null {
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!w || !h) return null;
  const [cv, c] = canvas(w, h);
  c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]! > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const [out, o] = canvas(x1 - x0 + 1, y1 - y0 + 1);
  o.drawImage(cv, -x0, -y0);
  return out;
}

/** Cut out of white paper: the shape again and again round itself, in white, and the picture on it. */
export function dieCut(art: Art, edge: number): Art {
  const [w, h] = [art.width + edge * 2, art.height + edge * 2];
  const [mask, m] = canvas(w, h);
  m.drawImage(art, edge, edge);
  m.globalCompositeOperation = 'source-in'; m.fillStyle = '#fff'; m.fillRect(0, 0, w, h);
  const [out, o] = canvas(w, h);
  for (const r of [edge * 0.5, edge]) for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; o.drawImage(mask, Math.cos(a) * r, Math.sin(a) * r); }
  o.drawImage(art, edge, edge);
  return out;
}

const loaded = new Map<ArtKey, Promise<Art | null>>(), ready = new Map<ArtKey, Art>();

/** The picture as it is, or `cut` out like a sticker. */
export function artOf(world: Pick<WorldApi, 'renderThumb'>, key: ArtKey, cut: boolean): Promise<Art | null> {
  const id = (cut ? '+' : '') + key;
  let p = loaded.get(id);
  if (!p) {
    p = (async (): Promise<Art | null> => {
      if (key[0] === 'w') { const word = PHOTO_WORDS.find(x => x.id === key.slice(2)); return word ? wordArt(word) : null; }
      if (cut) { const plain = await artOf(world, key, false); return plain && dieCut(plain, Math.round(PX * 0.035)); }
      const req = requestOf(key);
      if (!req) return null;
      const img = new Image();
      img.src = await world.renderThumb(req);
      await img.decode();
      return trim(img);
    })().catch(() => null);
    loaded.set(id, p);
    void p.then(a => { if (a) ready.set(id, a); else loaded.delete(id); });
  }
  return p;
}

/** The picture if it is already here (drawing never waits). */
export const artNow = (key: ArtKey, cut: boolean): Art | null => ready.get((cut ? '+' : '') + key) ?? null;
