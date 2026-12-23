/**
 * The colours of a photo. Each filter is a few layers of colour laid over it with the canvas' blend modes
 * (Safari only knows `ctx.filter` since version 18, and the family's iPads can be older).
 */
export interface PhotoFilter { id: string; name: string; en: string; draw: (c: CanvasRenderingContext2D, s: number) => void }

type C = CanvasRenderingContext2D;

function layer(c: C, s: number, mode: GlobalCompositeOperation, alpha: number, paint: string | CanvasGradient): void {
  c.save(); c.globalCompositeOperation = mode; c.globalAlpha = alpha; c.fillStyle = paint; c.fillRect(0, 0, s, s); c.restore();
}
function line(c: C, s: number, stops: string[], x0 = 0, y0 = 0, x1 = 0, y1 = 1): CanvasGradient {
  const g = c.createLinearGradient(x0 * s, y0 * s, x1 * s, y1 * s); stops.forEach((k, i) => g.addColorStop(i / (stops.length - 1), k)); return g;
}
function round(c: C, s: number, x: number, y: number, r0: number, r1: number, inner: string, outer: string): CanvasGradient {
  const g = c.createRadialGradient(x * s, y * s, r0 * s, x * s, y * s, r1 * s); g.addColorStop(0, inner); g.addColorStop(1, outer); return g;
}
/** The photo itself out of focus: made very small and large again, twice. */
function haze(c: C, s: number): HTMLCanvasElement {
  let from: HTMLCanvasElement = c.canvas, w = s;
  while (w > s / 26) {
    const cv = document.createElement('canvas'); cv.width = cv.height = Math.max(8, Math.round(w / 2));
    const x = cv.getContext('2d')!; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, w === s ? s : from.width, w === s ? s : from.height, 0, 0, cv.width, cv.height);
    from = cv; w /= 2;
  }
  return from;
}

/** More light in the lights and more shade in the shades: the photo laid over itself (the game's own colours are soft, and a layer of colour washes them out). */
function punch(c: C, s: number, k: number, mode: GlobalCompositeOperation = 'soft-light'): void {
  c.save(); c.globalCompositeOperation = mode; c.globalAlpha = k; c.drawImage(c.canvas, 0, 0, s, s, 0, 0, s, s); c.restore();
}

export const PHOTO_FILTERS: readonly PhotoFilter[] = [
  { id: 'sol', name: 'Sol', en: 'sunny', draw(c, s) {
    punch(c, s, 0.6);
    layer(c, s, 'multiply', 0.55, line(c, s, ['#FFE3AE', '#FFD3B0'], 0, 0, 0.6, 1));
    layer(c, s, 'soft-light', 0.5, line(c, s, ['#FFB84A', '#FF8F63'], 0, 0, 0.6, 1));
    layer(c, s, 'screen', 0.5, round(c, s, 0.06, 0, 0, 0.8, 'rgba(255,206,110,.95)', 'rgba(255,180,100,0)'));
  } },
  { id: 'algodon', name: 'Algodón', en: 'cotton candy', draw(c, s) {
    punch(c, s, 0.55);
    layer(c, s, 'multiply', 0.55, line(c, s, ['#FFC6E2', '#D3D6FF'], 0, 0, 1, 1));
    layer(c, s, 'soft-light', 0.5, line(c, s, ['#FF9CCB', '#A9B8FF'], 0, 0, 1, 1));
    layer(c, s, 'screen', 0.2, line(c, s, ['#FF9CCB', '#A9C4FF'], 0, 0, 1, 1));
  } },
  { id: 'fresco', name: 'Fresco', en: 'fresh', draw(c, s) {
    punch(c, s, 0.65);
    layer(c, s, 'multiply', 0.5, line(c, s, ['#BDEBFF', '#C9FBEA']));
    layer(c, s, 'soft-light', 0.5, line(c, s, ['#35B6F0', '#4FDDB6']));
  } },
  { id: 'cuento', name: 'Cuento', en: 'storybook', draw(c, s) {
    punch(c, s, 0.5);
    layer(c, s, 'color', 0.58, '#C08A52');
    layer(c, s, 'multiply', 0.75, '#FFEBCB');
    layer(c, s, 'multiply', 0.55, round(c, s, 0.5, 0.48, 0.44, 0.82, 'rgba(255,244,222,1)', 'rgba(150,104,66,1)'));
  } },
  { id: 'gris', name: 'Gris', en: 'gray', draw(c, s) {
    layer(c, s, 'saturation', 1, '#808080');
    punch(c, s, 0.75, 'overlay');
    layer(c, s, 'multiply', 0.4, round(c, s, 0.5, 0.48, 0.45, 0.85, 'rgba(255,255,255,1)', 'rgba(70,60,90,1)'));
  } },
  { id: 'ensueno', name: 'Ensueño', en: 'dreamy', draw(c, s) {
    punch(c, s, 0.8);
    const soft = haze(c, s);
    layer(c, s, 'multiply', 0.5, line(c, s, ['#DCC8FF', '#FFC9E4'], 0, 0, 1, 1));
    c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.34; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(soft, 0, 0, s, s); c.restore();
    layer(c, s, 'soft-light', 0.45, line(c, s, ['#B596FF', '#FF9FCF'], 0, 0, 1, 1));
    layer(c, s, 'screen', 0.75, round(c, s, 0.5, 0.52, 0.44, 0.76, 'rgba(255,196,232,0)', 'rgba(255,196,232,.95)'));
  } },
  { id: 'arcoiris', name: 'Arcoíris', en: 'rainbow', draw(c, s) {
    const bow = line(c, s, ['#FF6E86', '#FFAE58', '#FFE257', '#74DD8C', '#58BEFF', '#A98AFF', '#FF86CB'], 0, 0, 1, 1);
    punch(c, s, 0.5); layer(c, s, 'soft-light', 0.8, bow); layer(c, s, 'color', 0.26, bow);
  } },
];

/** Over the photo already drawn from (0, 0), `size` pixels wide. */
export function drawFilter(c: CanvasRenderingContext2D, id: string | null, size: number): void {
  const f = id ? PHOTO_FILTERS.find(x => x.id === id) : null; if (!f) return;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); f.draw(c, size); c.restore();
}
