/* Shimu icon glyphs — our own set, drawn on a 24 grid.
   Style: ink rounded outline (class "s", stroke = currentColor, width --icon-stroke)
   over soft palette fills; white highlights (class "hi") and ink details (class "ink").
   Every glyph is a function of a per-instance id prefix (for gradients/clips). */
import type { JSX } from 'preact';

type El = JSX.Element;
export type Glyph = (u: string) => El;

/* Palette (docs/ART_BIBLE.md §4) plus a few soft in-betweens for fills. */
const K = {
  cream: '#fff6e4',
  vanilla: '#ffe9b8',
  sand: '#f6d9a0',
  peach: '#ffc9a3',
  coral: '#ff9e8a',
  rose: '#ff9cc0',
  roseHi: '#ffc4da',
  berry: '#e86a9e',
  lilac: '#c9b4f4',
  lilacHi: '#e4d9fb',
  violet: '#9b84dc',
  sky: '#a8ddf5',
  skyHi: '#d6effb',
  aqua: '#6fd3d8',
  teal: '#3fafc0',
  mint: '#b6ecc4',
  leaf: '#7fd494',
  moss: '#4fae7b',
  lemon: '#ffe27a',
  honey: '#f7b94c',
  wood: '#d9a77e',
  cocoa: '#9a6b4f',
  cloud: '#fdfbff',
  white: '#ffffff',
};

/* ── Drawing helpers ─────────────────────────────────────────────────────── */
const P = (d: string, f = 'none') => <path class="s" d={d} fill={f} />;
const F = (d: string, f: string) => <path class="fl" d={d} fill={f} />; // fill only, no outline
const L = (d: string) => <path class="s" d={d} fill="none" />;
const B = (d: string) => <path class="s s-bold" d={d} fill="none" />; // bold UI strokes
const C = (cx: number, cy: number, r: number, f = 'none') => <circle class="s" cx={cx} cy={cy} r={r} fill={f} />;
const E = (cx: number, cy: number, rx: number, ry: number, f = 'none', rot = 0) => (
  <ellipse class="s" cx={cx} cy={cy} rx={rx} ry={ry} fill={f} transform={rot ? `rotate(${rot} ${cx} ${cy})` : undefined} />
);
const R = (x: number, y: number, w: number, h: number, rx: number, f = 'none') => (
  <rect class="s" x={x} y={y} width={w} height={h} rx={rx} fill={f} />
);
const Dot = (cx: number, cy: number, r = 1.1) => <circle class="ink" cx={cx} cy={cy} r={r} />;
const Ink = (d: string) => <path class="ink" d={d} />;
const Hi = (cx: number, cy: number, rx: number, ry: number, rot = 0) => (
  <ellipse class="hi" cx={cx} cy={cy} rx={rx} ry={ry} transform={rot ? `rotate(${rot} ${cx} ${cy})` : undefined} />
);
const HiP = (d: string) => <path class="hi-line" d={d} fill="none" />;
const Blush = (cx: number, cy: number) => <ellipse class="fl" cx={cx} cy={cy} rx={1.3} ry={0.8} fill={K.rose} />;
const g = (t: string, ...kids: El[]) => <g transform={t}>{kids}</g>;

/** Polygon with rounded corners (quadratic at each vertex). r per vertex or global. */
function roundedPoly(pts: ReadonlyArray<readonly [number, number]>, r: number | readonly number[]): string {
  const n = pts.length;
  let d = '';
  const f = (v: number) => +v.toFixed(2);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const l1 = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]);
    const l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const ri = Math.min(typeof r === 'number' ? r : r[i % r.length], l1 / 2, l2 / 2);
    const a = [p1[0] + ((p0[0] - p1[0]) / l1) * ri, p1[1] + ((p0[1] - p1[1]) / l1) * ri];
    const b = [p1[0] + ((p2[0] - p1[0]) / l2) * ri, p1[1] + ((p2[1] - p1[1]) / l2) * ri];
    d += `${i === 0 ? 'M' : 'L'}${f(a[0])} ${f(a[1])}Q${f(p1[0])} ${f(p1[1])} ${f(b[0])} ${f(b[1])}`;
  }
  return d + 'Z';
}

function starPts(cx: number, cy: number, ro: number, ri: number, n = 5, rot = -90): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const r = i % 2 ? ri : ro;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function gearPath(cx: number, cy: number, ro: number, ri: number, teeth: number): string {
  const pts: [number, number][] = [];
  const step = 360 / teeth;
  for (let k = 0; k < teeth; k++) {
    const c = k * step - 90;
    for (const [da, r] of [[-step * 0.36, ri], [-step * 0.18, ro], [step * 0.18, ro], [step * 0.36, ri]] as const) {
      const a = ((c + da) * Math.PI) / 180;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return roundedPoly(pts, 1);
}

const STAR = roundedPoly(starPts(12, 12.9, 10, 5.1), [2.6, 1.3]);
const STAR_FACE = roundedPoly(starPts(12, 11.5, 9.3, 4.7), [2.4, 1.2]);
const SPARK = (cx: number, cy: number, s: number) =>
  `M${cx} ${cy - s}Q${cx + s * 0.18} ${cy - s * 0.18} ${cx + s} ${cy}Q${cx + s * 0.18} ${cy + s * 0.18} ${cx} ${cy + s}Q${cx - s * 0.18} ${cy + s * 0.18} ${cx - s} ${cy}Q${cx - s * 0.18} ${cy - s * 0.18} ${cx} ${cy - s}Z`;
const HEART = 'M12 20.6C12 20.6 3.3 15.4 3.3 9.3 3.3 6.3 5.5 4.2 8.1 4.2 9.9 4.2 11.3 5.2 12 6.7 12.7 5.2 14.1 4.2 15.9 4.2 18.5 4.2 20.7 6.3 20.7 9.3 20.7 15.4 12 20.6 12 20.6Z';
const heartAt = (x: number, y: number, s: number) => `translate(${x} ${y}) scale(${s}) translate(-12 -12)`;
const PLAY = roundedPoly([[8, 4.8], [19.5, 12], [8, 19.2]], 2.6);

/* Gift box drawn from parts so the three tiers share one look. */
function gift(body: string, lid: string, ribbon: string, extra?: El) {
  return (
    <>
      {R(4.5, 10.5, 15, 10, 2.6, body)}
      {F('M10.6 11.3h2.8v8.4h-2.8z', ribbon)}
      {L('M10.6 11.4v8.3M13.4 11.4v8.3')}
      {R(3.2, 7.4, 17.6, 4.4, 2, lid)}
      {F('M10.6 8h2.8v3.2h-2.8z', ribbon)}
      {L('M10.6 7.6v3.9M13.4 7.6v3.9')}
      {P('M12 7.4C10.2 3.6 6.2 3.8 7.2 6.2 7.7 7.3 10 7.4 12 7.4Z', ribbon)}
      {P('M12 7.4C13.8 3.6 17.8 3.8 16.8 6.2 16.3 7.3 14 7.4 12 7.4Z', ribbon)}
      {Hi(6.6, 13.2, 1, 1.6)}
      {extra}
    </>
  );
}

const BALLOON = (
  <>
    {P('M12 2.8C7.3 2.8 4.4 6.1 4.4 9.6 4.4 12.9 7.6 15 9.5 16.6H14.5C16.4 15 19.6 12.9 19.6 9.6 19.6 6.1 16.7 2.8 12 2.8Z', K.coral)}
    {P('M12 2.8C10 4.4 9.3 7.2 9.3 9.6 9.3 12.3 9.9 14.8 9.5 16.6H14.5C14.1 14.8 14.7 12.3 14.7 9.6 14.7 7.2 14 4.4 12 2.8Z', K.cream)}
    {L('M9.6 16.7l.7 2M14.4 16.7l-.7 2')}
    {R(9.4, 18.6, 5.2, 3, 1.1, K.wood)}
    {Hi(7.2, 7.6, 0.9, 1.7, 25)}
  </>
);

const CLOUD = 'M7.2 18.6a4.1 4.1 0 0 1-.6-8.2 5.6 5.6 0 0 1 10.8-1.5 4.9 4.9 0 0 1 .4 9.7Z';
const BACKPACK = (body: string, pocket: string) => (
  <>
    {L('M9.4 5.4V4.6a2.6 2.6 0 0 1 5.2 0v.8')}
    {P('M5.6 10a4.8 4.8 0 0 1 4.8-4.8h3.2A4.8 4.8 0 0 1 18.4 10v8.3a2.6 2.6 0 0 1-2.6 2.6H8.2a2.6 2.6 0 0 1-2.6-2.6Z', body)}
    {R(8.3, 13.2, 7.4, 5.4, 2, pocket)}
    {L('M8.3 15.4h7.4')}
    {L('M5.7 10.6h12.6')}
    {Hi(7.6, 8.6, 0.8, 1.3, 20)}
  </>
);
const HOUSE = (wall: string, roof: string, door: string) => (
  <>
    {P('M5.6 10.4V18.6a2 2 0 0 0 2 2h8.8a2 2 0 0 0 2-2V10.4', wall)}
    {P('M2.9 11.2 11.1 4.3a1.4 1.4 0 0 1 1.8 0l8.2 6.9a1 1 0 0 1-.6 1.8H3.5a1 1 0 0 1-.6-1.8Z', roof)}
    {P('M10 20.6v-3.6a2 2 0 0 1 4 0v3.6', door)}
    {Hi(7.6, 10.2, 1.4, 0.7, -38)}
  </>
);

/* ── Glyphs ──────────────────────────────────────────────────────────────── */
export const GLYPHS = {
  /* Navigation & HUD */
  explore: () => (
    <>
      {C(12, 12, 9, K.sky)}
      {<circle class="fl" cx={12} cy={12} r={6.4} fill={K.skyHi} />}
      {g('rotate(38 12 12)', P('M12 4.9 14.4 12H9.6Z', K.coral), P('M12 19.1 9.6 12h4.8Z', K.cream))}
      {Dot(12, 12, 1.2)}
      {Hi(7.4, 7.6, 1.5, 0.8, -40)}
    </>
  ),
  quests: () => (
    <>
      {R(4.6, 4.4, 14.8, 16.8, 3.2, K.cream)}
      {R(8.6, 2.8, 6.8, 3.6, 1.6, K.rose)}
      {B('M8 11.4l1.6 1.6 2.6-3')}
      {L('M14.4 11.6h2')}
      {B('M8 16.6l1.6 1.6 2.6-3')}
      {L('M14.4 16.8h2')}
    </>
  ),
  boxes: () => gift(K.rose, K.roseHi, K.lemon),
  bag: () => BACKPACK(K.peach, K.cream),
  outfits: () => (
    <>
      {P('M9.2 3.4c.6 1 1.6 1.6 2.8 1.6s2.2-.6 2.8-1.6l1.6 1.4c.6 1.8.2 3.8-1.2 5.4l4.4 8.2a1.3 1.3 0 0 1-1.1 1.9H5.5a1.3 1.3 0 0 1-1.1-1.9l4.4-8.2C7.4 8.6 7 6.6 7.6 4.8Z', K.rose)}
      {P('M8.8 10.2h6.4', K.berry)}
      <path class="s" d={HEART} transform={heartAt(12, 7.4, 0.2)} fill={K.cloud} style="stroke-width:7" />
      {Dot(8.6, 16.6, 0.8)}
      {Dot(12, 14.8, 0.8)}
      {Dot(15.4, 16.6, 0.8)}
      {Dot(12, 18.4, 0.8)}
      {Hi(7, 16.6, 0.6, 1.3, 30)}
    </>
  ),
  fly: () => (
    <>
      {g('translate(2 -0.8) scale(0.88)', BALLOON)}
      {P('M14.6 21a2.5 2.5 0 0 1 .2-5 3.3 3.3 0 0 1 6.2.6 2.2 2.2 0 0 1 .3 4.4Z', K.cloud)}
      {L('M2.2 13.6h2.4M2.6 16.8h3')}
    </>
  ),
  map: () => (
    <>
      {F('M3.6 6.3 8.8 4.3V17.9L3.6 19.9Z', K.mint)}
      {F('M8.8 4.3 15.2 6.3V19.9L8.8 17.9Z', K.vanilla)}
      {F('M15.2 6.3 20.4 4.3V17.9L15.2 19.9Z', K.mint)}
      {P('M3.6 6.3 8.8 4.3 15.2 6.3 20.4 4.3V17.9L15.2 19.9 8.8 17.9 3.6 19.9Z')}
      {L('M8.8 4.3V17.9M15.2 6.3V19.9')}
      <path class="s s-dash" d="M5.6 16.2c2.4-.6 3.4-3.6 6-3.4 2.2.2 2.8 1.6 4.4.4" fill="none" />
      {B('M16.6 8.2l2.2 2.2M18.8 8.2l-2.2 2.2')}
    </>
  ),
  home: () => HOUSE(K.cream, K.coral, K.peach),
  shop: () => (
    <>
      {R(4.6, 9.6, 14.8, 11, 2.2, K.cream)}
      {R(13.2, 13.8, 4, 6.8, 1.4, K.sky)}
      {R(6.8, 13.6, 4.2, 3.6, 1.2, K.skyHi)}
      {P('M3.4 6.3 4.8 3.6h14.4l1.4 2.7v1.8a2.15 2.15 0 0 1-4.3 0 2.15 2.15 0 0 1-4.3 0 2.15 2.15 0 0 1-4.3 0 2.15 2.15 0 0 1-4.3 0Z', K.rose)}
      {F('M7.7 3.9h3v4.6a2.15 2.15 0 0 1-3 0Z', K.cream)}
      {F('M13.3 3.9h3v4.6a2.15 2.15 0 0 1-3 0Z', K.cream)}
      {P('M3.4 6.3 4.8 3.6h14.4l1.4 2.7v1.8a2.15 2.15 0 0 1-4.3 0 2.15 2.15 0 0 1-4.3 0 2.15 2.15 0 0 1-4.3 0 2.15 2.15 0 0 1-4.3 0Z')}
    </>
  ),

  /* Currencies — the three stars of the show */
  pearl: (u) => (
    <>
      <defs>
        <radialGradient id={`${u}pa`} cx="0.36" cy="0.3" r="0.78">
          <stop offset="0" stop-color="#ffffff" />
          <stop offset="0.32" stop-color="#f8f3ff" />
          <stop offset="0.68" stop-color="#e3d6fc" />
          <stop offset="1" stop-color="#b9a3ee" />
        </radialGradient>
        <linearGradient id={`${u}pb`} x1="0.1" y1="0.15" x2="0.9" y2="0.95">
          <stop offset="0.25" stop-color="#ffc2df" stop-opacity="0" />
          <stop offset="0.55" stop-color="#ffc2df" stop-opacity="0.55" />
          <stop offset="0.75" stop-color="#a9ecef" stop-opacity="0.55" />
          <stop offset="1" stop-color="#a9ecef" stop-opacity="0" />
        </linearGradient>
      </defs>
      <circle class="fl" cx={12} cy={12.6} r={8.6} fill={`url(#${u}pa)`} />
      <circle class="fl" cx={12} cy={12.6} r={8.6} fill={`url(#${u}pb)`} />
      <path class="hi-soft" d="M5.6 15.4a7 7 0 0 0 11.8 2.4" fill="none" />
      {C(12, 12.6, 8.6)}
      {Hi(9, 9, 2.7, 1.7, -38)}
      <circle class="hi" cx={15.6} cy={16} r={0.9} opacity={0.7} />
      <path class="spark" d={SPARK(19.4, 4.4, 2.4)} />
    </>
  ),
  star: (u) => (
    <>
      <defs>
        <clipPath id={`${u}sc`}>
          <path d={STAR} />
        </clipPath>
      </defs>
      <path class="fl" d={STAR} fill={K.honey} />
      <g clip-path={`url(#${u}sc)`}>
        <path class="fl" d={STAR_FACE} fill={K.lemon} />
      </g>
      <path class="s" d={STAR} fill="none" />
      {Hi(8.4, 9.6, 1.5, 0.9, -30)}
      <circle class="hi" cx={11.6} cy={6.6} r={0.8} />
    </>
  ),
  heart: (u) => (
    <>
      <defs>
        <clipPath id={`${u}hc`}>
          <path d={HEART} />
        </clipPath>
      </defs>
      <path class="fl" d={HEART} fill="#ef78a8" />
      <g clip-path={`url(#${u}hc)`}>
        <path class="fl" d={HEART} fill={K.rose} transform="translate(0 -2.3)" />
      </g>
      <path class="s" d={HEART} fill="none" />
      {Hi(7.8, 8.8, 1.7, 1.1, -40)}
      <circle class="hi" cx={10.2} cy={7.1} r={0.6} />
    </>
  ),
  xp: () => (
    <>
      {P('M7.2 4.4h9.6l4 5.1L12 20.4 3.2 9.5Z', K.lilac)}
      {F('M7.2 4.4h9.6l4 5.1H3.2Z', K.lilacHi)}
      {P('M7.2 4.4h9.6l4 5.1L12 20.4 3.2 9.5Z')}
      {L('M3.4 9.5h17.2M9 9.5l3 10.6 3-10.6M7.2 4.6 9 9.4l3-4.9 3 4.9 1.8-4.8')}
      {Hi(7.4, 7, 1.1, 0.6, -10)}
    </>
  ),
  streak: () => (
    <>
      {P('M12 21c-4.4 0-7-3-7-6.6 0-4 3.6-5.8 4-10.4 2.9 1.4 4.4 3.9 4.4 6 1-.8 1.6-2 1.6-3.2 2.6 2 4 4.8 4 7.6 0 3.6-2.6 6.6-7 6.6Z', K.coral)}
      {P('M12 20c-1.9 0-3-1.3-3-2.9 0-1.8 1.6-2.8 2-4.7 2.6 1.3 4 3 4 4.7 0 1.6-1 2.9-3 2.9Z', K.lemon)}
      {Hi(8.6, 13, 0.8, 1.5, 15)}
    </>
  ),
  freeze: () => (
    <>
      {R(3.8, 3.8, 16.4, 16.4, 4.8, K.sky)}
      {<rect class="fl" x={6} y={6} width={12} height={12} rx={3.4} fill={K.skyHi} />}
      {B('M12 7.6v8.8M8.2 9.8l7.6 4.4M8.2 14.2l7.6-4.4')}
      {Hi(6.8, 6.6, 1.3, 0.7, -40)}
    </>
  ),

  /* UI glyphs (bold, simple; colour comes from currentColor) */
  check: () => B('M5.2 12.6l4.6 4.6 9-9.8'),
  close: () => B('M7 7l10 10M17 7 7 17'),
  back: () => B('M14.6 5.4 8 12l6.6 6.6'),
  next: () => B('M9.4 5.4 16 12l-6.6 6.6'),
  up: () => B('M5.4 14.6 12 8l6.6 6.6'),
  down: () => B('M5.4 9.4 12 16l6.6-6.6'),
  plus: () => B('M12 5.2v13.6M5.2 12h13.6'),
  minus: () => B('M5.2 12h13.6'),
  edit: () => (
    <>
      {P('M4.6 19.4 5.4 15.6 15.6 5.4a2.1 2.1 0 0 1 3 0l0 0a2.1 2.1 0 0 1 0 3L8.4 18.6Z', K.lemon)}
      {F('M4.8 19.2 5.5 15.9 8.1 18.5Z', K.sand)}
      {L('M13.9 7.1 16.9 10.1')}
      {L('M12.6 20.2h6.8')}
    </>
  ),
  trash: () => (
    <>
      {P('M6.2 7.4 7.2 19a2 2 0 0 0 2 1.8h5.6a2 2 0 0 0 2-1.8l1-11.6', '#ffd6cc')}
      {L('M4.4 7.2h15.2')}
      {L('M9.4 7V5.4a1.6 1.6 0 0 1 1.6-1.6h2a1.6 1.6 0 0 1 1.6 1.6V7')}
      {L('M10.2 10.6v6.6M13.8 10.6v6.6')}
    </>
  ),
  lock: () => (
    <>
      {L('M8 10.6V8a4 4 0 0 1 8 0v2.6')}
      {R(5.2, 10.4, 13.6, 10.4, 3.2, K.honey)}
      {<rect class="fl" x={7} y={11.6} width={10} height={3} rx={1.5} fill={K.lemon} />}
      {Ink('M12 13.6a1.6 1.6 0 0 1 1 2.85V18a1 1 0 0 1-2 0v-1.55a1.6 1.6 0 0 1 1-2.85Z')}
    </>
  ),
  unlock: () => (
    <>
      {L('M8 10.6V8a4 4 0 0 1 7.7-1.6')}
      {R(5.2, 10.4, 13.6, 10.4, 3.2, K.leaf)}
      {<rect class="fl" x={7} y={11.6} width={10} height={3} rx={1.5} fill={K.mint} />}
      {Ink('M12 13.6a1.6 1.6 0 0 1 1 2.85V18a1 1 0 0 1-2 0v-1.55a1.6 1.6 0 0 1 1-2.85Z')}
    </>
  ),
  speaker: () => (
    <>
      {P('M4.2 9.4h2.6l4.4-3.8a.9.9 0 0 1 1.5.7v11.4a.9.9 0 0 1-1.5.7l-4.4-3.8H4.2a1.2 1.2 0 0 1-1.2-1.2v-2.8a1.2 1.2 0 0 1 1.2-1.2Z', K.sky)}
      {L('M16 9.2a4 4 0 0 1 0 5.6M18.7 6.6a7.6 7.6 0 0 1 0 10.8')}
    </>
  ),
  mute: () => (
    <>
      {P('M4.2 9.4h2.6l4.4-3.8a.9.9 0 0 1 1.5.7v11.4a.9.9 0 0 1-1.5.7l-4.4-3.8H4.2a1.2 1.2 0 0 1-1.2-1.2v-2.8a1.2 1.2 0 0 1 1.2-1.2Z', K.lilacHi)}
      {B('M16.4 9.6l4.6 4.8M21 9.6l-4.6 4.8')}
    </>
  ),
  music: () => (
    <>
      {L('M9 17.4V7l10-2.4v10.6')}
      {B('M9 9.6l10-2.4')}
      {E(6.6, 17.6, 2.7, 2.1, K.rose, -18)}
      {E(16.6, 15.4, 2.7, 2.1, K.rose, -18)}
      {Hi(5.8, 16.8, 0.8, 0.5, -18)}
      {Hi(15.8, 14.6, 0.8, 0.5, -18)}
    </>
  ),
  settings: () => (
    <>
      <path class="s" d={gearPath(12, 12, 9.4, 7.2, 8)} fill={K.lilac} />
      {C(12, 12, 3, K.cream)}
      {Hi(7.6, 7.8, 1.2, 0.7, -40)}
    </>
  ),
  mail: () => (
    <>
      {R(3.4, 6, 17.2, 12.6, 2.6, K.cream)}
      {L('M4.2 7.2 12 13l7.8-5.8')}
      <path class="s" d={HEART} transform={heartAt(12, 13.6, 0.3)} fill={K.rose} style="stroke-width:5" />
    </>
  ),
  gift: () => gift(K.sky, K.skyHi, K.rose),
  parent: () => (
    <>
      {P('M2.8 20.6a6 6 0 0 1 12 0Z', K.sky)}
      {C(8.8, 8, 3.4, K.peach)}
      {P('M12.6 20.6a4.2 4.2 0 0 1 8.4 0Z', K.rose)}
      {C(16.8, 11.4, 2.6, K.peach)}
      <path class="s" d={HEART} transform={heartAt(17.4, 4.6, 0.22)} fill={K.rose} style="stroke-width:7" />
    </>
  ),
  calendar: () => (
    <>
      {R(3.6, 5, 16.8, 15.6, 3.2, K.cloud)}
      {P('M3.6 10V8.2A3.2 3.2 0 0 1 6.8 5h10.4a3.2 3.2 0 0 1 3.2 3.2V10Z', K.coral)}
      {L('M8 3.4v3.2M16 3.4v3.2')}
      {Dot(8, 13.4)}
      {Dot(12, 13.4)}
      {Dot(8, 17)}
      {R(14.6, 15.4, 3.2, 3.2, 1, K.rose)}
      {Dot(16, 13.4)}
    </>
  ),
  clock: () => (
    <>
      {C(12, 12.4, 8.8, K.sky)}
      {<circle class="fl" cx={12} cy={12.4} r={6.4} fill={K.cloud} />}
      {B('M12 8.4v4l2.8 1.8')}
      {Hi(7.4, 7.6, 1.3, 0.7, -40)}
    </>
  ),
  camera: () => (
    <>
      {P('M7.8 7.4 9 5.2a1.6 1.6 0 0 1 1.4-.8h3.2a1.6 1.6 0 0 1 1.4.8l1.2 2.2', K.lilacHi)}
      {R(3, 7.2, 18, 12.8, 3.6, K.sky)}
      {C(12, 13.4, 4, K.cloud)}
      {<circle class="fl" cx={12} cy={13.4} r={2.2} fill={K.lilac} />}
      {Hi(11, 12.4, 0.8, 0.6)}
      {Dot(17.6, 10, 1)}
    </>
  ),
  hand: () => (
    <>
      {P('M8 12.4V6.6a1.6 1.6 0 0 1 3.2 0V11V5a1.6 1.6 0 0 1 3.2 0v6V6.4a1.6 1.6 0 0 1 3.2 0V14c0 4.4-2.6 7-6.2 7-2.4 0-4-1.1-5.2-3L3.9 13.6a1.6 1.6 0 0 1 2.6-1.8L8 13.6', K.peach)}
      {L('M11.2 11V5.2M14.4 11V5.4')}
    </>
  ),
  info: () => (
    <>
      {C(12, 12, 9, K.sky)}
      {Dot(12, 7.8, 1.4)}
      {B('M12 11.2v5.8')}
    </>
  ),
  refresh: () => (
    <>
      {B('M19.2 12.4a7.2 7.2 0 1 1-2.3-5.6')}
      {B('M17.6 3.6v3.8h-3.8')}
    </>
  ),
  sparkle: () => (
    <>
      <path class="s" d={SPARK(11, 13, 8.6)} fill={K.lemon} />
      <path class="s" d={SPARK(18.8, 5.2, 2.8)} fill={K.lemon} />
      {Hi(9, 10.6, 0.7, 1.4, 45)}
    </>
  ),
  search: () => (
    <>
      {B('M15.2 15.2 20 20')}
      {C(10.4, 10.4, 6.4, K.skyHi)}
      {HiP('M7.2 9.6a3.4 3.4 0 0 1 2.6-2.6')}
    </>
  ),
  play: () => (
    <>
      <path class="s" d={PLAY} fill={K.leaf} />
      {Hi(10, 9, 0.7, 1.5, -30)}
    </>
  ),
  pause: () => (
    <>
      {R(6.2, 4.8, 4.4, 14.4, 2, K.sky)}
      {R(13.4, 4.8, 4.4, 14.4, 2, K.sky)}
    </>
  ),
  hint: () => (
    <>
      {P('M12 2.8a6.6 6.6 0 0 1 4 11.8c-.7.6-1 1.2-1 2v.8H9v-.8c0-.8-.3-1.4-1-2A6.6 6.6 0 0 1 12 2.8Z', K.lemon)}
      {R(9, 17.4, 6, 3.8, 1.6, K.lilac)}
      {L('M9.4 19.3h5.2')}
      {Hi(9.6, 6.8, 0.9, 1.6, 35)}
    </>
  ),
  flag: () => (
    <>
      {P('M6 4.6c3-1.6 5 1.4 8 .2 2-.8 3.6-.6 5 .2v8.2c-1.4-.8-3-1-5-.2-3 1.2-5-1.8-8-.2Z', K.coral)}
      {B('M6 3.6V21')}
      {Hi(9, 6.4, 1.2, 0.6, 10)}
    </>
  ),
  pin: () => (
    <>
      {P('M12 21.4s-7-6.6-7-11.6a7 7 0 0 1 14 0c0 5-7 11.6-7 11.6Z', K.rose)}
      {C(12, 9.8, 2.6, K.cloud)}
      {Hi(8.2, 7.4, 0.8, 1.4, 35)}
    </>
  ),
  save: () => (
    <>
      {P('M3.6 13.4H8a4 4 0 0 0 8 0h4.4V18a2.6 2.6 0 0 1-2.6 2.6H6.2A2.6 2.6 0 0 1 3.6 18Z', K.mint)}
      {B('M12 3.6v8.6M8.4 8.8 12 12.4l3.6-3.6')}
    </>
  ),
  eye: () => (
    <>
      {P('M2.6 12C5 7.6 8.3 5.6 12 5.6s7 2 9.4 6.4c-2.4 4.4-5.7 6.4-9.4 6.4s-7-2-9.4-6.4Z', K.cloud)}
      {C(12, 12, 3.6, K.sky)}
      {Dot(12, 12, 1.6)}
      <circle class="hi" cx={13.1} cy={10.9} r={0.8} />
    </>
  ),
  eyeOff: () => (
    <>
      {P('M2.6 12C5 7.6 8.3 5.6 12 5.6s7 2 9.4 6.4c-2.4 4.4-5.7 6.4-9.4 6.4s-7-2-9.4-6.4Z', K.cloud)}
      {C(12, 12, 3.6, K.lilacHi)}
      {B('M4.2 4.2 19.8 19.8')}
    </>
  ),
  swap: () => (
    <>
      {B('M4.4 8.4h13.4M14.4 5l3.4 3.4-3.4 3.4')}
      {B('M19.6 15.6H6.2M9.6 12.2l-3.4 3.4 3.4 3.4')}
    </>
  ),
  undo: () => B('M9 5.4 4.6 9.8 9 14.2M4.8 9.8h9.4a5.2 5.2 0 0 1 0 10.4h-3'),

  /* Task categories */
  hogar: () => (
    <>
      {HOUSE(K.mint, K.leaf, K.cream)}
      <path class="fl" d={HEART} transform={heartAt(12, 12.2, 0.2)} fill={K.berry} />
    </>
  ),
  estudio: () => (
    <>
      {R(4.6, 3.6, 12.4, 17, 2.6, K.sky)}
      {<rect class="fl" x={7.6} y={7} width={6.6} height={3.2} rx={1} fill={K.cloud} />}
      {L('M4.6 7h-1M4.6 11h-1M4.6 15h-1M4.6 19h-1')}
      {g('rotate(28 17 13)', R(15.4, 6, 3.4, 11, 1.2, K.lemon), P('M15.4 17h3.4l-1.7 3Z', K.sand), R(15.4, 4.2, 3.4, 2, 1, K.rose))}
    </>
  ),
  lectura: () => (
    <>
      {P('M12 6.6C9.8 5 6.6 4.6 3.4 5.2v13c3.2-.6 6.4-.2 8.6 1.4 2.2-1.6 5.4-2 8.6-1.4v-13c-3.2-.6-6.4-.2-8.6 1.4Z', K.cloud)}
      {F('M12 6.6C14.2 5 17.4 4.6 20.6 5.2v13c-3.2-.6-6.4-.2-8.6 1.4Z', K.roseHi)}
      {P('M12 6.6C9.8 5 6.6 4.6 3.4 5.2v13c3.2-.6 6.4-.2 8.6 1.4 2.2-1.6 5.4-2 8.6-1.4v-13c-3.2-.6-6.4-.2-8.6 1.4Z')}
      {L('M12 6.6v13')}
      {L('M5.8 8.6c1.6-.2 2.8 0 4 .5M5.8 11.6c1.6-.2 2.8 0 4 .5M14.2 9.1c1.2-.5 2.4-.7 4-.5')}
    </>
  ),
  cuerpo: () => (
    <>
      {P('M3 16.4V11.8a1.4 1.4 0 0 1 1.4-1.4h2.4l2.4-3.4h3c.5 2 2.4 3 4.4 3.6l2.6.8A2.6 2.6 0 0 1 21 13.9v2.5Z', K.sky)}
      {R(2.8, 16.2, 18.4, 3.6, 1.8, K.cloud)}
      {L('M10 10l1.4 1.2M12.4 9.2l1.4 1.2')}
      {Hi(5.4, 12.6, 1.2, 0.6)}
    </>
  ),
  familia: () => (
    <>
      {P('M1.8 20.6a4.6 4.6 0 0 1 9.2 0Z', K.sky)}
      {C(6.4, 9.6, 2.8, K.peach)}
      {P('M13 20.6a4.6 4.6 0 0 1 9.2 0Z', K.leaf)}
      {C(17.6, 9.6, 2.8, K.peach)}
      {P('M8.8 20.6a3.2 3.2 0 0 1 6.4 0Z', K.rose)}
      {C(12, 13.8, 2.1, K.peach)}
      <path class="fl" d={HEART} transform={heartAt(12, 5.4, 0.24)} fill={K.berry} />
    </>
  ),
  creatividad: () => (
    <>
      {P('M12 3.6c-5 0-8.6 3.6-8.6 8 0 4.4 3.6 8.4 8 8.4 1.6 0 2-1 1.4-2.2-.6-1.2 0-2.6 1.6-2.6H17c2.2 0 3.6-1.6 3.6-3.8 0-4.2-3.8-7.8-8.6-7.8Z', K.vanilla)}
      {C(7.6, 11.4, 1.5, K.coral)}
      {C(9.6, 7.6, 1.5, K.leaf)}
      {C(14, 7, 1.5, K.sky)}
      {C(17, 10.2, 1.5, K.lilac)}
    </>
  ),
  habito: () => (
    <>
      {C(12, 12, 8.6, K.mint)}
      {B('M8 12.4l2.8 2.8 5.2-5.6')}
      {L('M17.8 5.8a8.6 8.6 0 0 1 2.3 3.6')}
      {Hi(7.2, 7.4, 1.3, 0.7, -40)}
    </>
  ),
  otro: () => (
    <>
      {R(3.6, 3.6, 16.8, 16.8, 5, K.lilacHi)}
      {Dot(8, 12, 1.5)}
      {Dot(12, 12, 1.5)}
      {Dot(16, 12, 1.5)}
    </>
  ),

  /* School subjects */
  ingles: () => (
    <>
      {P('M5.6 4.4h12.8a2.8 2.8 0 0 1 2.8 2.8v7.6a2.8 2.8 0 0 1-2.8 2.8H11l-4.2 3v-3H5.6a2.8 2.8 0 0 1-2.8-2.8V7.2a2.8 2.8 0 0 1 2.8-2.8Z', K.sky)}
      {B('M8 8v6.4M12 8v6.4M8 11.2h4')}
      {B('M15.6 11.2v3.2')}
      {Dot(15.6, 8.4, 1.25)}
    </>
  ),
  mate: () => (
    <>
      {R(4, 3.6, 16, 16.8, 4, K.mint)}
      {L('M12 4v16M4.2 12h15.6')}
      {B('M8 6.4v3.2M6.4 8h3.2')}
      {B('M14.4 8h3.2')}
      {B('M6.9 14.5l2.2 2.2M9.1 14.5l-2.2 2.2')}
      {B('M14.4 14.8h3.2M14.4 17h3.2')}
    </>
  ),
  espanol: () => (
    <>
      {R(3.6, 3.6, 16.8, 16.8, 4.6, '#ffd6cc')}
      {B('M8.6 17.6v-6.6l6.8 6.6v-6.6')}
      {B('M8.9 7.4c.9-.9 1.8-.9 2.7 0s1.8.9 2.7 0')}
    </>
  ),
  ciencias: () => (
    <>
      {P('M10 3.6v5.6L5 18a1.8 1.8 0 0 0 1.6 2.6h10.8A1.8 1.8 0 0 0 19 18l-5-8.8V3.6', K.cloud)}
      {F('M7.3 14h9.4l2 3.6a1.8 1.8 0 0 1-1.6 2.6H6.9a1.8 1.8 0 0 1-1.6-2.6Z', K.aqua)}
      {P('M10 3.6v5.6L5 18a1.8 1.8 0 0 0 1.6 2.6h10.8A1.8 1.8 0 0 0 19 18l-5-8.8V3.6')}
      {L('M8.8 3.6h6.4')}
      {C(10.6, 17.2, 1, K.cloud)}
      {C(13.6, 16, 0.7, K.cloud)}
      {C(12.4, 11.4, 0.8, K.aqua)}
    </>
  ),

  /* Things: outfits, decor, finds */
  shirt: () => (
    <>
      {P('M8.6 4 4.2 6.4 2.8 10.4l3.2 1.2V19.6a1.2 1.2 0 0 0 1.2 1.2h9.6a1.2 1.2 0 0 0 1.2-1.2V11.6l3.2-1.2-1.4-4L15.4 4c-.6 1.6-1.8 2.6-3.4 2.6S9.2 5.6 8.6 4Z', K.sky)}
      <path class="s" d={roundedPoly(starPts(12, 13.6, 3, 1.5), 0.5)} fill={K.lemon} />
      {Hi(8, 9, 0.7, 1.3, 20)}
    </>
  ),
  hat: () => (
    <>
      {E(12, 16.2, 9.6, 3.6, K.sand)}
      {P('M6.8 16.2C6.8 11 8.6 7.4 12 7.4s5.2 3.6 5.2 8.8', K.vanilla)}
      {P('M7 13.6c3.2 1 6.8 1 10 0l.2 2.2c-3.4 1-7 1-10.4 0Z', K.coral)}
      {Hi(9.6, 10.4, 0.8, 1.5, 20)}
    </>
  ),
  sofa: () => (
    <>
      {R(5, 6.4, 14, 7.6, 3.2, K.rose)}
      {R(6.4, 11.6, 11.2, 5.2, 1.8, K.roseHi)}
      {R(2.8, 10, 4.2, 8.6, 2.1, K.rose)}
      {R(17, 10, 4.2, 8.6, 2.1, K.rose)}
      {L('M5.4 18.8v2M18.6 18.8v2')}
      {Hi(8, 8.6, 1.2, 0.6)}
    </>
  ),
  shell: () => (
    <>
      {P('M12 19.6 4.2 11.4C3.6 7.4 7.2 4 12 4s8.4 3.4 7.8 7.4Z', K.peach)}
      {L('M12 19.4 8.2 5.2M12 19.4V4.2M12 19.4l3.8-14.2M12 19.4 5.2 8M12 19.4 18.8 8')}
      {P('M9.8 19.2h4.4l-.6 2h-3.2Z', K.coral)}
    </>
  ),
  bug: () => (
    <>
      {L('M10.2 5.4 8.4 3M13.8 5.4l1.8-2.4')}
      <circle class="ink" cx={12} cy={7} r={2.9} />
      {C(12, 13.6, 7, K.coral)}
      {L('M12 6.8v13.6')}
      {Dot(8.8, 11.6, 1.3)}
      {Dot(15.2, 11.6, 1.3)}
      {Dot(9.2, 16.2, 1.1)}
      {Dot(14.8, 16.2, 1.1)}
      {Hi(8, 9.4, 0.9, 0.5, -30)}
    </>
  ),
  fish: () => (
    <>
      <path class="s" d={roundedPoly([[15.6, 12], [21.4, 7.2], [21.4, 16.8]], 1.6)} fill={K.aqua} />
      {P('M17.4 12c-1.6 4-4.6 6-8 6-3.4 0-5.8-2.6-6.6-6 .8-3.4 3.2-6 6.6-6 3.4 0 6.4 2 8 6Z', K.sky)}
      {L('M11.6 8.6c1 2.2 1 4.6 0 6.8')}
      {Dot(7, 11.2, 1.15)}
      {Hi(8.6, 8.4, 1.4, 0.6, -15)}
    </>
  ),
  fruit: () => (
    <>
      {L('M8 14.4c.4-4 2.6-7.4 6-10M16 15.4c-.4-4-.6-7.6-2-11')}
      {P('M14 4.4c2-1.4 4.8-1 6 .4-1.8 1.6-4.4 1.6-6-.4Z', K.leaf)}
      {C(7.6, 16.4, 4, K.berry)}
      {C(16, 17.2, 3.8, K.berry)}
      {Hi(6.2, 15, 0.9, 0.6, -35)}
      {Hi(14.6, 15.8, 0.9, 0.6, -35)}
    </>
  ),
  flower: () => (
    <>
      {[0, 72, 144, 216, 288].map((a) => (
        <circle class="s" key={a} cx={12 + Math.sin((a * Math.PI) / 180) * 5} cy={12 - Math.cos((a * Math.PI) / 180) * 5} r={3.9} fill={K.rose} />
      ))}
      {C(12, 12, 3.2, K.lemon)}
      {Hi(11, 11, 0.8, 0.6)}
    </>
  ),
  seed: () => (
    <>
      {P('M3.6 20.4c1-4.2 4.4-6 8.4-6s7.4 1.8 8.4 6Z', K.sand)}
      {L('M12 14.4V9.6')}
      {P('M12 10.4C12 6.8 9.6 4.8 6 5.2c0 3.2 2.4 5.2 6 5.2Z', K.leaf)}
      {P('M12 9.4c.4-3 2.6-4.6 6-4.4-.2 3-2.6 4.6-6 4.4Z', K.mint)}
      {Dot(8, 18, 0.7)}
      {Dot(15.6, 17.6, 0.7)}
    </>
  ),
  boxSmall: () => g('translate(3 5) scale(0.75)', gift(K.mint, '#d4f5dc', K.peach)),
  boxMedium: () => g('translate(1.6 2.2) scale(0.87)', gift(K.lilac, K.lilacHi, K.lemon)),
  boxBig: () =>
    gift(
      K.honey,
      K.lemon,
      K.berry,
      <>
        <path class="spark" d={SPARK(3, 4.6, 2.2)} />
        <path class="spark" d={SPARK(21.2, 4.2, 1.8)} />
      </>,
    ),
  coupon: () => (
    <>
      {P('M3.4 7.6a2 2 0 0 1 2-2h13.2a2 2 0 0 1 2 2v2.2a2.2 2.2 0 0 0 0 4.4v2.2a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2v-2.2a2.2 2.2 0 0 0 0-4.4Z', K.lemon)}
      <path class="s s-dash" d="M15 6.4v11.2" fill="none" />
      <path class="s" d={HEART} transform={heartAt(9.2, 12, 0.36)} fill={K.rose} style="stroke-width:5" />
    </>
  ),
  balloon: () => BALLOON,
  lighthouse: () => (
    <>
      {L('M4.6 7.4 2.8 6.6M19.4 7.4l1.8-.8')}
      {P('M8.6 20.6 9.8 9h4.4l1.2 11.6Z', K.cloud)}
      {F('M9.42 12.6h5.16l.37 3.6H9.05Z', K.coral)}
      {P('M8.6 20.6 9.8 9h4.4l1.2 11.6Z')}
      {L('M9.4 12.6h5.2M9 16.2h6')}
      {R(9.2, 5.6, 5.6, 3.6, 1.2, K.lemon)}
      {P('M8.4 5.8 12 2.8l3.6 3Z', K.coral)}
      {L('M5.6 20.6h12.8')}
    </>
  ),
  book: () => (
    <>
      {P('M5.2 17.8V5.6a2.2 2.2 0 0 1 2.2-2.2h11.4v14.4', K.coral)}
      {P('M7.4 15.6h11.4v5H7.4a2.5 2.5 0 0 1 0-5Z', K.cream)}
      {L('M8 18.1h10.4')}
      {P('M13 3.4v6.2l1.6-1.3 1.6 1.3V3.4', K.lemon)}
      {Hi(7.4, 7, 0.7, 1.6)}
    </>
  ),
  pencil: () => (
    <>
      {P('M9 7.4h6v9.2L12 21l-3-4.4Z', K.lemon)}
      {F('M9.2 16.6h5.6L12 20.8Z', K.sand)}
      {P('M9 16.6 12 21l3-4.4Z')}
      {Ink('M11 19.5 12 21l1-1.5a1.6 1.6 0 0 0-2 0Z')}
      {P('M9 7.4V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2.4Z', K.rose)}
      {L('M12 7.6v9')}
    </>
  ),
  bed: () => (
    <>
      {L('M19.8 17v3M4.8 17v3')}
      {R(3.2, 12.6, 18, 4.6, 2, K.sky)}
      {P('M11.2 12.6h8a2 2 0 0 1 2 2v2.6h-10Z', K.rose)}
      {L('M11.2 12.8v4.2')}
      {E(7.6, 11.2, 3, 1.8, K.cloud)}
      {R(2.6, 6.8, 3.4, 13.4, 1.7, K.wood)}
    </>
  ),
  broom: () => (
    <>
      {B('M18.6 2.8 12.4 11.6')}
      {P('M10.6 10.6l3.8 2.6-1.6 7.2c-2.6.8-6.6-1.6-8.6-4.6Z', K.honey)}
      {P('M10.6 10.6l3.8 2.6-.8 2.6-4.8-3.2Z', K.coral)}
      {L('M7.8 16.6l2 1.4M9.2 14.4l2.8 1.8')}
    </>
  ),
  tooth: () => (
    <>
      {P('M7.6 4c2 0 3 1 4.4 1s2.4-1 4.4-1c2.6 0 3.6 2 3.6 4.6 0 3-1.6 4.6-2 7-.4 2.4-.9 4.8-2.4 4.8-1.6 0-1.8-4-3.6-4s-2 4-3.6 4c-1.5 0-2-2.4-2.4-4.8-.4-2.4-2-4-2-7C4 6 5 4 7.6 4Z', K.cloud)}
      {Hi(8, 7.8, 1.2, 2, 20)}
      <path class="spark" d={SPARK(17.4, 7.6, 2)} />
    </>
  ),
  plate: () => (
    <>
      {C(14, 12, 7.4, K.cloud)}
      {<circle class="s s-thin" cx={14} cy={12} r={4.4} fill={K.skyHi} />}
      {L('M3.4 3.8V8a1.6 1.6 0 0 0 3.2 0V3.8M5 9.6v10.6M5 3.8v3.6')}
    </>
  ),
  paw: () => (
    <>
      {P('M12 11.2c3 0 5.6 3 5.6 5.6 0 2.2-1.8 3.4-3.4 3.4-.9 0-1.4-.5-2.2-.5s-1.3.5-2.2.5c-1.6 0-3.4-1.2-3.4-3.4 0-2.6 2.6-5.6 5.6-5.6Z', K.peach)}
      {E(5.6, 10.8, 1.9, 2.4, K.peach, -20)}
      {E(9.4, 6.4, 2, 2.6, K.peach, -8)}
      {E(14.6, 6.4, 2, 2.6, K.peach, 8)}
      {E(18.4, 10.8, 1.9, 2.4, K.peach, 20)}
    </>
  ),
  sun: () => (
    <>
      {L('M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.4 5.4l1.4 1.4M17.2 17.2l1.4 1.4M5.4 18.6l1.4-1.4M17.2 6.8l1.4-1.4')}
      {C(12, 12, 5, K.lemon)}
      {Hi(10.2, 10.2, 1.2, 0.7, -40)}
    </>
  ),
  moon: () => (
    <>
      {P('M15.2 3.6a8.4 8.4 0 1 0 5.2 12.2A7 7 0 0 1 15.2 3.6Z', K.lemon)}
      <path class="spark" d={SPARK(17.4, 9, 1.8)} />
      {Hi(7, 9.4, 0.8, 1.6, 25)}
    </>
  ),
  cloud: () => (
    <>
      {P(CLOUD, K.cloud)}
      {HiP('M7.4 12.2a2.6 2.6 0 0 1 1.8-1.2')}
    </>
  ),
  rain: () => (
    <>
      {g('translate(0 -5)', P(CLOUD, K.skyHi))}
      {B('M8 16.6l-1 2.6M12.4 16.6l-1 2.6M16.8 16.6l-1 2.6')}
    </>
  ),
  snow: () => (
    <>
      {B('M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9')}
      {C(12, 12, 2, K.sky)}
    </>
  ),
  trophy: () => (
    <>
      {L('M7.2 6.2H4.6a2.6 2.6 0 0 0 2.8 4.6M16.8 6.2h2.6a2.6 2.6 0 0 1-2.8 4.6')}
      {P('M7 4h10v5.2a5 5 0 0 1-10 0Z', K.lemon)}
      {L('M12 14.2v3')}
      {R(7.8, 17.2, 8.4, 3.6, 1.6, K.honey)}
      {Hi(9.2, 7.4, 0.7, 1.6)}
    </>
  ),
  medal: () => (
    <>
      {P('M7 3h3.6l2.4 6-3 1.8Z', K.sky)}
      {P('M17 3h-3.6L11 9l3 1.8Z', K.rose)}
      {C(12, 15, 5.6, K.lemon)}
      <path class="s s-thin" d={roundedPoly(starPts(12, 15.3, 3.1, 1.6), 0.5)} fill={K.honey} />
    </>
  ),
  santa: () => (
    <>
      {P('M4.9 16.4C5.2 9.4 9 4.2 14.2 4.4c3.4 .1 5.4 2.6 5.7 6l-2.6 .3c-.9-1.2-1.9-1.7-3-1.6 1.9 1.9 2.9 4.4 3.1 7.3Z', '#e4505f')}
      {F('M14.3 9.1c1.9 1.9 2.9 4.4 3.1 7.3h-3.2c.2-2.7 0-5.1-1-7Z', '#c93a52')}
      {P('M5 15.2h13.2a2.3 2.3 0 0 1 0 4.8H5a2.4 2.4 0 0 1 0-4.8Z', K.cream)}
      {C(18.9, 12, 2.1, K.cream)}
      {Hi(9.4, 9.6, 0.8, 2, 32)}
    </>
  ),
  crown: () => (
    <>
      <path class="s" d={roundedPoly([[3.8, 8.4], [8.2, 12], [12, 5.8], [15.8, 12], [20.2, 8.4], [18.6, 18.6], [5.4, 18.6]], [1, 1.4, 1, 1.4, 1, 1.6, 1.6])} fill={K.lemon} />
      {C(3.8, 7.6, 1.4, K.lemon)}
      {C(12, 4.8, 1.4, K.lemon)}
      {C(20.2, 7.6, 1.4, K.lemon)}
      {C(12, 14.8, 1.4, K.rose)}
      {L('M6 16.2h12')}
    </>
  ),
  key: () => (
    <>
      {B('M11.6 12h9M17.4 12v3.2M20.2 12v2.6')}
      {C(7.6, 12, 4.4, K.honey)}
      {<circle class="fl" cx={7.6} cy={12} r={1.6} fill={K.cream} />}
      {Hi(6, 9.8, 0.9, 0.5, -30)}
    </>
  ),
  bell: () => (
    <>
      {C(12, 19.6, 1.9, K.honey)}
      {P('M6 16.4v-5.2a6 6 0 0 1 12 0v5.2l1.6 2.2H4.4Z', K.lemon)}
      {L('M12 3.4v1.8')}
      {Hi(9, 9.8, 0.8, 1.8, 20)}
    </>
  ),
  note: () => (
    <>
      {P('M5 4.4h14v10.4L14.2 19.6H5Z', K.lemon)}
      {P('M19 14.8h-3.4a1.4 1.4 0 0 0-1.4 1.4v3.4', K.honey)}
      {L('M8 8.6h8M8 11.8h6')}
    </>
  ),
  dice: () => (
    <>
      {g('rotate(-8 12 12)', R(4, 4, 16, 16, 4.4, K.cloud), Dot(8.4, 8.4, 1.4), Dot(15.6, 8.4, 1.4), Dot(12, 12, 1.4), Dot(8.4, 15.6, 1.4), Dot(15.6, 15.6, 1.4))}
    </>
  ),
  puzzle: () => (
    <>
      {P('M4.6 8h3.6a2.4 2.4 0 1 1 4.4 0h3.6v3.6a2.4 2.4 0 1 1 0 4.4v3.6h-3.6a2.4 2.4 0 1 0-4.4 0H4.6Z', K.leaf)}
      {Hi(7.2, 10.8, 0.7, 1.4)}
    </>
  ),
  water: () => (
    <>
      {P('M12 3s-6.6 7-6.6 11.6a6.6 6.6 0 0 0 13.2 0C18.6 10 12 3 12 3Z', K.sky)}
      {HiP('M8.8 14.2a3.4 3.4 0 0 0 2.2 3.4')}
    </>
  ),
  // the clues of the story
  drop: () => (
    <>
      {P('M10 4.4S5 9.8 5 13.6a5 5 0 0 0 10 0C15 9.8 10 4.4 10 4.4Z', K.sky)}
      {P('M17.6 12.6s-2.7 3-2.7 5a2.7 2.7 0 0 0 5.4 0c0-2-2.7-5-2.7-5Z', K.skyHi)}
      {HiP('M7.6 13.2a2.6 2.6 0 0 0 1.6 2.6')}
    </>
  ),
  coin: () => (
    <>
      {C(12, 12, 8.6, K.honey)}
      <circle class="fl" cx={12} cy={12} r={5.8} fill={K.lemon} />
      {L('M12 8.2v7.6M14.2 9.8c-1.2-1.1-4.2-.9-4.2.8 0 1.9 4.4 1 4.4 3 0 1.7-3.2 1.9-4.6.6')}
      {Hi(7.6, 7.8, 1.5, 0.8, -40)}
    </>
  ),
  film: () => (
    <>
      {R(3.4, 9.4, 17.2, 10.8, 2, K.lilac)}
      {P('M3.6 9.2 19.4 4l.9 2.9L4.4 12Z', K.cream)}
      {Ink('M7 8.1 9.4 7.3 10.6 9.6 8.2 10.4ZM12.4 6.3l2.4-.8 1.2 2.3-2.4.8Z')}
      <path class="fl" d="M10.2 12.6v5l4.4-2.5Z" fill={K.cloud} />
    </>
  ),
  leaf: () => (
    <>
      {P('M19.8 4.2C10 3.6 4.4 8.4 5 15.4c.2 1.6.9 2.7 1.6 3.4 7.4 1.6 13.6-3.6 13.2-14.6Z', K.leaf)}
      {L('M4.2 20.6C7.4 15.2 11 11.6 15 9.4')}
      {HiP('M8 12.4c.8-2.4 2.6-4 5-4.8')}
    </>
  ),
  tree: () => (
    <>
      {P('M10.6 13.6h2.8l.4 7H10.2Z', K.wood)}
      {C(12, 9.8, 6.8, K.leaf)}
      <circle class="fl" cx={9.2} cy={11} r={1.3} fill={K.coral} />
      <circle class="fl" cx={14.4} cy={7.6} r={1.3} fill={K.coral} />
      <circle class="fl" cx={15} cy={12.4} r={1.3} fill={K.coral} />
      {Hi(8.2, 6.6, 1.4, 0.7, -40)}
      {L('M7 20.6h10')}
    </>
  ),
  pet: () => (
    <>
      {P('M5.2 9.2 5.6 4a.6.6 0 0 1 1-.4l3 2.8a9.4 9.4 0 0 1 4.8 0l3-2.8a.6.6 0 0 1 1 .4l.4 5.2c1 1.3 1.6 2.8 1.6 4.4 0 4.2-3.8 6.8-8.4 6.8s-8.4-2.6-8.4-6.8c0-1.6.6-3.1 1.6-4.4Z', K.peach)}
      {Dot(9, 13, 1.2)}
      {Dot(15, 13, 1.2)}
      {Ink('M11 15.2h2l-1 1Z')}
      {Blush(7.2, 15.2)}
      {Blush(16.8, 15.2)}
    </>
  ),
  shower: () => (
    <>
      {L('M5 21V7.4a3.4 3.4 0 0 1 3.4-3.4h3.2a3.4 3.4 0 0 1 3.4 3.4v1')}
      {P('M10.8 11.4a4.2 4.2 0 0 1 8.4 0Z', K.sky)}
      {L('M12.6 14.4l-.5 1.4M15 14.4v1.6M17.4 14.4l.5 1.4M11.8 18.6l-.4 1M15 18.8v1.2M18.2 18.6l.4 1')}
    </>
  ),
  clothes: () => (
    <>
      {R(3.6, 14.4, 16.8, 5.8, 2.2, K.sky)}
      {R(4.8, 9.6, 14.4, 5.4, 2.2, K.rose)}
      {R(6.4, 4.8, 11.2, 5.4, 2.2, K.lemon)}
      {L('M9.6 6.8h4.8')}
    </>
  ),
  trashbin: () => (
    <>
      {P('M5.6 9 6.8 19.2a1.8 1.8 0 0 0 1.8 1.6h6.8a1.8 1.8 0 0 0 1.8-1.6L18.4 9', K.leaf)}
      {L('M9.4 11.6l.4 6.4M14.6 11.6l-.4 6.4')}
      {g('rotate(-12 5 8)', R(3.8, 6, 16.4, 3, 1.5, K.mint), L('M10 6V4.6h4V6'))}
    </>
  ),
  dish: () => (
    <>
      {E(11, 17.4, 8, 2.6, K.cloud)}
      {E(11, 14.4, 8, 2.6, K.skyHi)}
      {C(17.6, 7.2, 2.8, K.cloud)}
      {C(13, 5.6, 1.8, K.cloud)}
      {C(20, 11.8, 1.3, K.cloud)}
      {HiP('M16.4 6.4a1.4 1.4 0 0 1 1-.8')}
    </>
  ),
  backpack: () => (
    <>
      {BACKPACK(K.sky, K.lemon)}
      {L('M8.4 5.8c-1.2 4-1.2 9.4.2 14.8M15.6 5.8c1.2 4 1.2 9.4-.2 14.8')}
    </>
  ),
  ball: () => (
    <>
      {C(12, 12, 8.6, K.lemon)}
      {F('M12 3.4C9 7 9 17 12 20.6 15 17 15 7 12 3.4Z', K.coral)}
      {L('M12 3.4C9 7 9 17 12 20.6M12 3.4c3 3.6 3 13.6 0 17.2')}
      {C(12, 12, 8.6)}
      {Hi(7.4, 8, 1.4, 0.8, -40)}
    </>
  ),
  bike: () => (
    <>
      {C(6, 16, 4, K.skyHi)}
      {C(18, 16, 4, K.skyHi)}
      {L('M6 16 9.6 9.4h5.8M9.6 9.4 12.6 16 16 9.4 18 16M12.6 16H6')}
      {B('M7.8 7.4h3.4')}
      {B('M15.4 9.4 14.4 6.4h2.6')}
    </>
  ),
  paint: () => (
    <>
      {P('M13.8 10.4 19.4 4.8a1.4 1.4 0 0 1 2 2l-5.6 5.6Z', K.wood)}
      {P('M12.4 11.8l2 2', K.cloud)}
      {P('M10.8 12.2c1.6-1.6 3.6-.8 3.6 1.2 0 3.2-3.2 6-7.4 6.4-1.6.2-2.4-.4-1.4-1.4 1.4-1.4.6-3.6 2-5 1-1 2.4-2 3.2-1.2Z', K.berry)}
      {P('M5 20.4c0 .8.6 1.2 1.2 1.2s1.2-.4 1.2-1.2c0-.8-1.2-2-1.2-2S5 19.6 5 20.4Z', K.berry)}
      {Hi(9.8, 14, 0.6, 1.2, 45)}
    </>
  ),
  piano: () => (
    <>
      {R(3, 5.6, 18, 13.4, 3, K.cloud)}
      {P('M3 10.6V8.6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2Z', K.lilac)}
      {L('M7.5 10.8v8M12 10.8v8M16.5 10.8v8')}
      {Ink('M6.4 10.6h2.2v4.6a.6.6 0 0 1-.6.6H7a.6.6 0 0 1-.6-.6ZM10.9 10.6h2.2v4.6a.6.6 0 0 1-.6.6h-1a.6.6 0 0 1-.6-.6ZM15.4 10.6h2.2v4.6a.6.6 0 0 1-.6.6h-1a.6.6 0 0 1-.6-.6Z')}
    </>
  ),
  pray: () => (
    <>
      {P('M12 3.6c-1.6.4-2.4 2-2.6 4l-.8 5.4c-.2 1.4-1 2.4-2.2 3.2l-1.8 1.2 2.8 3.4 4.6-3.2 4.6 3.2 2.8-3.4-1.8-1.2c-1.2-.8-2-1.8-2.2-3.2l-.8-5.4c-.2-2-1-3.6-2.6-4Z', K.peach)}
      {L('M12 4v13.6')}
      {L('M6.2 18.4l1.6 1.8M17.8 18.4l-1.6 1.8')}
      <path class="spark" d={SPARK(5.6, 6.4, 2)} />
      <path class="spark" d={SPARK(18.6, 5.2, 1.6)} />
    </>
  ),
  smile: () => (
    <>
      {P('M12 2.6a9.4 9.4 0 1 1 0 18.8 9.4 9.4 0 0 1 0-18.8Z', K.lemon)}
      {Hi(8, 6.6, 1.8, 1, -40)}
      {L('M8.6 9.4v1.4M15.4 9.4v1.4')}
      {P('M7.6 13.6h8.8c0 2.6-1.9 4.4-4.4 4.4s-4.4-1.8-4.4-4.4Z', K.berry)}
    </>
  ),
  pose: () => (
    <>
      {P('M12 2.4a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z', K.peach)}
      {P('M4.4 4.6c.8-.5 1.8-.2 2.3.6l2.2 3.9h6.2l2.2-3.9a1.7 1.7 0 0 1 2.9 1.7l-3.6 5.6v2.3l2 4.6a1.7 1.7 0 0 1-3.1 1.4L12 15.6l-3.5 5.2a1.7 1.7 0 0 1-3.1-1.4l2-4.6v-2.3L3.8 6.9c-.5-.8-.2-1.8.6-2.3Z', K.berry)}
    </>
  ),
  frame: () => (
    <>
      {P('M4.6 3h14.8c.9 0 1.6.7 1.6 1.6v14.8c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6V4.6C3 3.7 3.7 3 4.6 3Z', K.honey)}
      {P('M6.8 6.8h10.4v10.4H6.8Z', K.skyHi)}
      {P('M6.8 17.2v-3l3-2.8 2.6 2.4 1.8-1.4 3 2.6v2.2Z', K.leaf)}
    </>
  ),
  hug: () => (
    <>
      <path class="s" d={HEART} transform={heartAt(12, 10.6, 0.78)} fill={K.rose} style="stroke-width:2.6" />
      {Hi(8.6, 7.8, 1.2, 0.8, -40)}
      {P('M2.8 10.8c.2 4.8 3.8 8.4 8.6 8.6a1.7 1.7 0 0 0 .1-3.4c-3-.2-5-2.4-5.3-5.4a1.7 1.7 0 0 0-3.4.2Z', K.peach)}
      {P('M21.2 10.8c-.2 4.8-3.8 8.4-8.6 8.6a1.7 1.7 0 0 1-.1-3.4c3-.2 5-2.4 5.3-5.4a1.7 1.7 0 0 1 3.4.2Z', K.peach)}
    </>
  ),
  sleep: () => (
    <>
      {P('M10.8 6.4a7.4 7.4 0 1 0 6.8 11 6.2 6.2 0 0 1-6.8-11Z', K.lilac)}
      {B('M14.6 3.6h4.4l-4.4 4.6h4.4')}
      {L('M18.6 10.4h2.4l-2.4 2.6h2.4')}
      {Hi(6.6, 12.6, 0.7, 1.4, 20)}
    </>
  ),
  apple: () => (
    <>
      {P('M12 7.6c-2-1.4-7-1.4-7.6 3.6-.5 4.8 3 9.4 5.6 9.4 1 0 1.2-.5 2-.5s1 .5 2 .5c2.6 0 6.1-4.6 5.6-9.4C19 6.2 14 6.2 12 7.6Z', K.coral)}
      {L('M12 7.6c0-1.6.4-3 1.6-4.2')}
      {P('M13 5.6c1.4-2 4-2 5-1.4-1 1.8-3.2 2.2-5 1.4Z', K.leaf)}
      {Hi(7.6, 10.6, 1, 1.7, 20)}
    </>
  ),
  glass: () => (
    <>
      {P('M5.8 4h12.4L16.6 19.4a1.6 1.6 0 0 1-1.6 1.4H9a1.6 1.6 0 0 1-1.6-1.4Z', K.cloud)}
      {F('M6.9 11h10.2l-.9 8.3a1.2 1.2 0 0 1-1.2 1.1H9a1.2 1.2 0 0 1-1.2-1.1Z', K.sky)}
      {P('M5.8 4h12.4L16.6 19.4a1.6 1.6 0 0 1-1.6 1.4H9a1.6 1.6 0 0 1-1.6-1.4Z')}
      {HiP('M8.8 6.4l.6 4')}
    </>
  ),
  popcorn: () => (
    <>
      {C(8, 7.6, 2.6, K.vanilla)}
      {C(16, 7.6, 2.6, K.vanilla)}
      {C(12, 5.8, 3, K.cream)}
      {C(10, 9.2, 2.3, K.cream)}
      {C(14.4, 9.4, 2.2, K.vanilla)}
      {P('M5 10.6h14l-1.7 9a1.6 1.6 0 0 1-1.6 1.3H8.3a1.6 1.6 0 0 1-1.6-1.3Z', K.cream)}
      {F('M8.6 11.2h2.2l.3 9.2H9.4ZM13.3 11.2h2.2l-.9 9.2h-1.6Z', K.berry)}
      {L('M5 10.6h14')}
      {Hi(11.2, 4.6, 1, 0.6, -20)}
    </>
  ),
  tv: () => (
    <>
      {L('M8.6 2.8 12 5.8l3.4-3')}
      {R(3, 5.8, 18, 12.6, 3, K.lilac)}
      {R(5.4, 8.2, 13.2, 7.8, 1.8, K.skyHi)}
      {L('M7 18.6l-.8 2M17 18.6l.8 2')}
      {HiP('M7.2 10.2l1.6-.8')}
    </>
  ),
  phone: () => (
    <>
      {R(6.8, 2.8, 10.4, 18.4, 2.8, K.lilac)}
      {<rect class="fl" x={8.4} y={5.4} width={7.2} height={11.6} rx={1.2} fill={K.skyHi} />}
      {Dot(12, 19, 0.9)}
    </>
  ),
  /* Gran Telescopio: a chunky tube on a little tripod, pointing at a sparkle. */
  telescope: () => (
    <>
      {L('M12 13.4 7.4 20.8M12 13.4l4.6 7.4M12 13.4v7.2')}
      {g('rotate(-28 12 11)',
        R(4.4, 8.6, 12.4, 4.8, 2.2, K.lilac),
        R(15.4, 7.6, 3.6, 6.8, 1.5, K.honey),
        R(2.6, 9.6, 2.4, 2.8, 0.9, K.honey),
        HiP('M6.6 10.1h6.6'),
      )}
      {C(12, 12.4, 1.5, K.honey)}
      <path class="spark" d={SPARK(19.6, 3.6, 1.9)} />
    </>
  ),
  shovel: () => (
    <>
      {g('rotate(38 12 12)',
        R(10.8, 4.4, 2.4, 10, 1.1, K.wood),
        R(8.6, 1.9, 6.8, 3, 1.5, K.honey),
        F('M7.4 13.4h9.2v3.2c0 3-2.2 5.1-4.6 6-2.4-.9-4.6-3-4.6-6Z', K.sky),
        P('M7.4 13.4h9.2v3.2c0 3-2.2 5.1-4.6 6-2.4-.9-4.6-3-4.6-6Z'),
        HiP('M9.4 15.4v1.6'),
      )}
    </>
  ),
  potion: () => (
    <>
      {P('M9.6 4.6v3.1a6.9 6.9 0 1 0 4.8 0V4.6Z', K.cloud)}
      {F('M6 13.2c2-1.3 4 .9 6 .2s4-1.5 6-.2a6.1 6.1 0 1 1-12 0Z', K.lilac)}
      {P('M9.6 4.6v3.1a6.9 6.9 0 1 0 4.8 0V4.6Z')}
      {R(8.6, 2.2, 6.8, 2.9, 1.2, K.wood)}
      <circle class="fl" cx={10.2} cy={16.6} r={1.25} fill={K.lilacHi} />
      <circle class="fl" cx={13.9} cy={17.9} r={0.9} fill={K.lilacHi} />
      <circle class="fl" cx={13.6} cy={14.9} r={0.7} fill={K.lilacHi} />
      {HiP('M7.9 12.2c.3-.9.9-1.6 1.7-2.1')}
    </>
  ),
  /* a skateboard with a star: Paseos */
  ride: () => (
    <>
      {C(7.4, 18, 2.6, K.skyHi)}
      {C(16.8, 18, 2.6, K.skyHi)}
      {P('M2.6 11.6c-.5 1.6.6 3.6 2.8 3.8 4.4.5 8.8.5 13.2 0 2.2-.2 3.3-2.2 2.8-3.8-.3-1-1.7-.8-2.1-.1-.5.9-1.1 1.2-2 1.3-3.5.3-7 .3-10.6 0-.9-.1-1.5-.4-2-1.3-.4-.7-1.8-.9-2.1.1Z', K.rose)}
      {P('m12 2.6 1.3 2.5 2.8.4-2 2 .5 2.8L12 9l-2.6 1.3.5-2.8-2-2 2.8-.4Z', K.lemon)}
    </>
  ),
  /* a Ferris wheel: la Rueda de la Fortuna */
  wheel: () => (
    <>
      {L('M12 11 7.4 21.2M12 11l4.6 10.2M5.6 21.2h12.8')}
      {C(12, 11, 7.2, K.skyHi)}
      {L('M12 3.8v14.4M4.8 11h14.4M6.9 5.9l10.2 10.2M17.1 5.9 6.9 16.1')}
      {C(12, 3.8, 2, K.rose)}
      {C(12, 18.2, 2, K.mint)}
      {C(4.8, 11, 2, K.lemon)}
      {C(19.2, 11, 2, K.lilac)}
      {C(12, 11, 1.9, K.lemon)}
    </>
  ),
  /* A soap-box cart with its little flag. */
  cart: () => (
    <>
      {L('M5.2 12.6V4.2')}
      {P('M5.2 4.2 10 5.8 5.2 7.6Z', K.rose)}
      {P('M3 12.2h9.6l1.8-2.6h2.4c2.6 0 4.6 2 4.6 4.6v1.4a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 15.6Z', K.honey)}
      {HiP('M5.6 14.2h6.2')}
      {C(7.4, 17.6, 3, K.lilac)}
      {C(16.8, 17.6, 3, K.lilac)}
      <circle class="ink" cx={7.4} cy={17.6} r={0.8} />
      <circle class="ink" cx={16.8} cy={17.6} r={0.8} />
    </>
  ),
  bolt: () => (
    <>
      {P('M13.6 2.6 5.4 13.2c-.5.7-.1 1.4.7 1.4h4.3l-1.6 6.2c-.2.9.7 1.3 1.3.6l8.5-10.6c.5-.7.1-1.4-.7-1.4h-4.1l1.4-6c.2-.9-.9-1.5-1.6-.8Z', K.lemon)}
      {HiP('M11.6 7.4 8.8 11')}
    </>
  ),
  /* Laguna Cristal: half a geode, a cut gem, a little mallet, a crystal pin. */
  grapes: () => (
    <>
      {L('M12 6.8c0-1.7.5-3 1.7-4')}
      {C(7.3, 9.6, 2.9, K.lilac)}
      {C(16.7, 9.6, 2.9, K.violet)}
      {C(12, 9.4, 2.9, K.lilac)}
      {C(9.6, 13.9, 2.9, K.violet)}
      {C(14.4, 13.9, 2.9, K.lilac)}
      {C(12, 18.2, 2.9, K.violet)}
      {P('M12.4 5.8c1.3-2.4 4.2-2.9 6.1-1.8-1 2.5-3.8 3.4-6.1 1.8Z', K.leaf)}
      {Hi(6.4, 8.6, 0.7, 1, 30)}
      {Hi(11.1, 8.4, 0.7, 1, 30)}
      {Hi(13.5, 12.9, 0.7, 1, 30)}
    </>
  ),
  firework: () => (
    <>
      {L('M12 9V6.6M12 15v2.4M9 12H6.6M15 12h2.4M9.9 9.9 8.2 8.2M14.1 9.9l1.7-1.7M9.9 14.1l-1.7 1.7M14.1 14.1l1.7 1.7')}
      {C(12, 3.8, 1.7, K.rose)}
      {C(17.8, 6.2, 1.7, K.lemon)}
      {C(20.2, 12, 1.7, K.aqua)}
      {C(17.8, 17.8, 1.7, K.lilac)}
      {C(12, 20.2, 1.7, K.coral)}
      {C(6.2, 17.8, 1.7, K.leaf)}
      {C(3.8, 12, 1.7, K.honey)}
      {C(6.2, 6.2, 1.7, K.sky)}
    </>
  ),
  geode: () => (
    <>
      {P('M12 2.8c5.4 0 9.4 4 9.4 9.4s-4.2 9-9.4 9-9.4-3.8-9.4-9S6.6 2.8 12 2.8Z', K.lilac)}
      {P('M12 6.2c3.6 0 6 2.6 6 6s-2.6 5.8-6 5.8-6-2.4-6-5.8 2.4-6 6-6Z', K.violet)}
      {F('M8 9.4l2.2 2.4L8.6 14l-1.8-2ZM12 7.4l1.5 3-1.5 1.8-1.5-1.8ZM16 9.4l1.2 2.6-1.8 2-1.6-2.2ZM10 15l2-1.6 2 1.6-2 2Z', K.roseHi)}
      {HiP('M5 9.4c.8-1.9 2.1-3.2 3.8-4')}
    </>
  ),
  gem: () => (
    <>
      {P('M7 4h10l4.4 5.6L12 21 2.6 9.6Z', K.aqua)}
      {F('M8.6 9.6h6.8L12 19.4Z', K.skyHi)}
      {L('M2.6 9.6h18.8M7 4l1.6 5.6L12 21l3.4-11.4L17 4M8.6 9.6 12 4l3.4 5.6')}
      {HiP('M5.4 8 7 5.9')}
    </>
  ),
  hammer: () => (
    <>
      {g('rotate(40 12 12)',
        R(10.7, 9, 2.6, 13, 1.3, K.wood),
        R(5.4, 2.6, 13.2, 7.4, 2.4, K.rose),
        F('M5.8 5h2.6v2.6H5.8zM15.6 5h2.6v2.6h-2.6z', K.honey),
        HiP('M9.6 4.6h4.8'),
      )}
    </>
  ),
  bowl: () => (
    <>
      {P('M12 2.4c2 0 3.2 1.4 3.2 3.2 0 1.6-.9 2.4-.9 3.9 0 2 3.1 3.6 3.1 7 0 3.2-1.8 5.1-3.1 5.1H9.7c-1.3 0-3.1-1.9-3.1-5.1 0-3.4 3.1-5 3.1-7 0-1.5-.9-2.3-.9-3.9 0-1.8 1.2-3.2 3.2-3.2Z', K.cloud)}
      {F('M9.6 8.4h4.8l.1 1.9H9.5zM7.2 15h9.6l.4 2.2H6.8z', K.rose)}
      {P('M12 2.4c2 0 3.2 1.4 3.2 3.2 0 1.6-.9 2.4-.9 3.9 0 2 3.1 3.6 3.1 7 0 3.2-1.8 5.1-3.1 5.1H9.7c-1.3 0-3.1-1.9-3.1-5.1 0-3.4 3.1-5 3.1-7 0-1.5-.9-2.3-.9-3.9 0-1.8 1.2-3.2 3.2-3.2Z')}
      {HiP('M10.8 4.6c.2-.4.6-.7 1-.8')}
    </>
  ),
} satisfies Record<string, Glyph>;
