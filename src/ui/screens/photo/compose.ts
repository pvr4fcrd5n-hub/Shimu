/** One photo with what was put on it: the same lines draw the preview, the little buttons and the picture that is kept. */
import type { WorldApi } from '../../../engine/api';
import { artNow, artOf, type ArtKey } from './art';
import { drawFilter } from './filters';
import { drawFrame, FRAME_ART, type Caption } from './frames';

/** A sticker on the photo, in its units (0–1000): the middle, how wide, how turned (rad). */
export interface Placed { n: number; key: ArtKey; x: number; y: number; w: number; turn: number }
export interface Deco { frame: string | null; filter: string | null; stickers: readonly Placed[] }

/** Everything the frame needs, loaded (what cannot be drawn is left out). */
export const loadFrame = (world: Pick<WorldApi, 'renderThumb'>, id: string | null): Promise<unknown> =>
  Promise.all((id ? FRAME_ART[id]?.art ?? [] : []).map(k => artOf(world, k, false)));

/** Photo, colours, frame, and the stickers unless `loose` (while decorating they are moved about on top). */
export function drawPhoto(c: CanvasRenderingContext2D, size: number, photo: CanvasImageSource, deco: Deco, say: Caption, loose = false): void {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.clearRect(0, 0, size, size); c.drawImage(photo, 0, 0, size, size); c.restore();
  drawFilter(c, deco.filter, size);
  drawFrame(c, deco.frame, size, say);
  if (loose) return;
  const k = size / 1000;
  for (const s of deco.stickers) {
    const art = artNow(s.key, true); if (!art) continue;
    const w = s.w * k, h = (w * art.height) / art.width;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.translate(s.x * k, s.y * k); c.rotate(s.turn);
    c.shadowColor = 'rgba(70,45,110,.34)'; c.shadowBlur = 13 * k; c.shadowOffsetY = 6 * k;
    c.drawImage(art, -w / 2, -h / 2, w, h); c.restore();
  }
}

export const toJpeg = (cv: HTMLCanvasElement, quality: number): Promise<Blob | null> => new Promise(done => cv.toBlob(b => done(b), 'image/jpeg', quality));
