/**
 * Illustrations for the fiesta screens (our own drawings, raw colours allowed here):
 *   PinataArt   a seven-point star piñata with a happy face, tassels on every point; cracks
 *               after each hit; `broken` sends the points flying and candies falling.
 *   RoscaArt    a Rosca de Reyes seen from above at an angle: golden bread ring, sugar paste
 *               and candied-fruit strips; `cut` slides a slice out.
 */
import { cx } from '../../kit';
import './FiestaArt.css';

const CONE_COLORS = ['#ff6fa8', '#ffd25e', '#5fd0d8', '#9b84dc', '#7fd494', '#ff9e6b', '#ff8fc6'];
const STRIPE = ['#fff6e4', '#e86a9e', '#fff6e4', '#ffe27a', '#fff6e4', '#fff6e4', '#ffe27a'];
const TASSEL = ['#ffe27a', '#ff6fa8', '#ff9e6b', '#5fd0d8', '#ff6fa8', '#9b84dc', '#7fd494'];
const CANDY = ['#ff6fa8', '#ffd25e', '#5fd0d8', '#7fd494', '#9b84dc', '#ff9e6b', '#ff6fa8', '#ffd25e'];

const CX = 150;
const CY = 170;
const BALL = 54;
const TIP = 128;

function conePath(angle: number): string {
  const a = (angle * Math.PI) / 180;
  const half = 0.28;
  const b1 = [CX + Math.cos(a - half) * (BALL - 6), CY + Math.sin(a - half) * (BALL - 6)];
  const b2 = [CX + Math.cos(a + half) * (BALL - 6), CY + Math.sin(a + half) * (BALL - 6)];
  const t = [CX + Math.cos(a) * TIP, CY + Math.sin(a) * TIP];
  return `M${b1[0].toFixed(1)} ${b1[1].toFixed(1)} L${t[0].toFixed(1)} ${t[1].toFixed(1)} L${b2[0].toFixed(1)} ${b2[1].toFixed(1)} Z`;
}

function stripe(angle: number, r: number, w: number): [number, number, number, number] {
  const a = (angle * Math.PI) / 180;
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  const x = CX + Math.cos(a) * r;
  const y = CY + Math.sin(a) * r;
  return [x - nx * w, y - ny * w, x + nx * w, y + ny * w];
}

/** hits 0–3 (cracks grow); broken → pieces fly away and candies fall. */
export function PinataArt({ hits = 0, broken = false, sleepy = false, class: cls }: { hits?: number; broken?: boolean; sleepy?: boolean; class?: string }) {
  const angles = Array.from({ length: 7 }, (_, i) => -90 + i * (360 / 7));
  return (
    <svg class={cx('s-fart s-fart--pinata', broken && 'is-broken', cls)} viewBox="0 0 300 320" aria-hidden="true">
      {/* rope */}
      <path class="s-fart__rope" d="M150 -10 C150 10 150 25 150 42" stroke="#9a6b4f" stroke-width="5" fill="none" stroke-linecap="round" />
      <g class="s-fart__body">
        {angles.map((ang, i) => {
          const s1 = stripe(ang, 80, 9);
          const s2 = stripe(ang, 104, 5.5);
          const tip = [CX + Math.cos((ang * Math.PI) / 180) * TIP, CY + Math.sin((ang * Math.PI) / 180) * TIP];
          return (
            <g key={i} class="s-fart__cone" style={{ '--a': `${ang}deg`, '--i': i } as Record<string, string | number>}>
              <path d={conePath(ang)} fill={CONE_COLORS[i]} stroke="#4a3b5c" stroke-width="4" stroke-linejoin="round" />
              <line x1={s1[0]} y1={s1[1]} x2={s1[2]} y2={s1[3]} stroke={STRIPE[i]} stroke-width="7" stroke-linecap="round" />
              <line x1={s2[0]} y1={s2[1]} x2={s2[2]} y2={s2[3]} stroke={STRIPE[i]} stroke-width="5" stroke-linecap="round" />
              {/* tassel: three little ribbons */}
              {i !== 0 && [-1, 0, 1].map(k => (
                <path key={k} class="s-fart__tassel"
                  d={`M${tip[0].toFixed(1)} ${tip[1].toFixed(1)} q${(k * 6).toFixed(1)} 10 ${(k * 3).toFixed(1)} 22`}
                  stroke={TASSEL[(i + k + 7) % 7]} stroke-width="5" stroke-linecap="round" fill="none" />
              ))}
            </g>
          );
        })}
        {/* the ball: two halves so it can split */}
        <g class="s-fart__half s-fart__half--l">
          <path d={`M${CX} ${CY - BALL} A${BALL} ${BALL} 0 0 0 ${CX} ${CY + BALL} Z`} fill="#ffb3cf" />
        </g>
        <g class="s-fart__half s-fart__half--r">
          <path d={`M${CX} ${CY - BALL} A${BALL} ${BALL} 0 0 1 ${CX} ${CY + BALL} Z`} fill="#ffc4da" />
        </g>
        <g class="s-fart__ball">
          <circle cx={CX} cy={CY} r={BALL} fill="none" stroke="#4a3b5c" stroke-width="4.5" />
          {/* tissue fringe rows */}
          <path d={`M${CX - 46} ${CY - 26} q12 -8 23 0 t23 0 t23 0 t23 0`} stroke="#fff6e4" stroke-width="5" fill="none" stroke-linecap="round" />
          <path d={`M${CX - 50} ${CY + 30} q12 -8 25 0 t25 0 t25 0 t25 0`} stroke="#ffe27a" stroke-width="5" fill="none" stroke-linecap="round" />
          {/* face */}
          {sleepy ? (
            <>
              <path d={`M${CX - 24} ${CY - 2} q7 6 14 0`} stroke="#4a3b5c" stroke-width="4" fill="none" stroke-linecap="round" />
              <path d={`M${CX + 10} ${CY - 2} q7 6 14 0`} stroke="#4a3b5c" stroke-width="4" fill="none" stroke-linecap="round" />
            </>
          ) : (
            <>
              <ellipse cx={CX - 17} cy={CY - 2} rx="5.5" ry={hits >= 2 ? 3 : 7} fill="#4a3b5c" />
              <ellipse cx={CX + 17} cy={CY - 2} rx="5.5" ry={hits >= 2 ? 3 : 7} fill="#4a3b5c" />
            </>
          )}
          <circle cx={CX - 30} cy={CY + 12} r="7" fill="#ff7fae" opacity="0.6" />
          <circle cx={CX + 30} cy={CY + 12} r="7" fill="#ff7fae" opacity="0.6" />
          {hits >= 1
            ? <ellipse cx={CX} cy={CY + 16} rx="7" ry="8" fill="#4a3b5c" />
            : <path d={`M${CX - 9} ${CY + 12} q9 9 18 0`} stroke="#4a3b5c" stroke-width="4" fill="none" stroke-linecap="round" />}
          {/* cracks */}
          {hits >= 1 && <path class="s-fart__crack" d={`M${CX + 22} ${CY - 50} l-6 14 l9 6 l-8 14`} stroke="#4a3b5c" stroke-width="3.5" fill="none" stroke-linejoin="round" stroke-linecap="round" />}
          {hits >= 2 && <path class="s-fart__crack" d={`M${CX - 50} ${CY + 14} l14 -2 l4 10 l12 -4`} stroke="#4a3b5c" stroke-width="3.5" fill="none" stroke-linejoin="round" stroke-linecap="round" />}
        </g>
      </g>
      {/* candies falling when it breaks */}
      {broken && (
        <g class="s-fart__candies">
          {CANDY.map((c, i) => (
            <g key={i} class="s-fart__candy" style={{ '--i': i, '--x': `${(i - 3.5) * 26}px`, '--y': `${284 - ((i * 37) % 5) * 7}px`, '--r': `${160 + ((i * 53) % 90)}deg` } as Record<string, string | number>}>
              <path d="M-14 0 l-8 -7 v14 Z M14 0 l8 -7 v14 Z" fill={c} stroke="#4a3b5c" stroke-width="2.5" stroke-linejoin="round" />
              <ellipse rx="12" ry="9" fill={c} stroke="#4a3b5c" stroke-width="3" />
              <path d="M-5 -4 q5 -3 9 1" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.8" />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

// ───────────── Rosca de Reyes ─────────────

const RX = 160;
const RY = 112;
const OUT = { x: 138, y: 76 };
const INN = { x: 66, y: 32 };
const SLICE: [number, number] = [62, 108];

function pt(rx: number, ry: number, deg: number, dy = 0): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [RX + Math.cos(a) * rx, RY + dy + Math.sin(a) * ry];
}

/** Ring segment from a0 to a1 (degrees, clockwise on screen), shifted down by dy. */
function seg(a0: number, a1: number, dy = 0): string {
  const large = a1 - a0 > 180 ? 1 : 0;
  const o0 = pt(OUT.x, OUT.y, a0, dy);
  const o1 = pt(OUT.x, OUT.y, a1, dy);
  const i1 = pt(INN.x, INN.y, a1, dy);
  const i0 = pt(INN.x, INN.y, a0, dy);
  const f = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  return `M${f(o0)} A${OUT.x} ${OUT.y} 0 ${large} 1 ${f(o1)} L${f(i1)} A${INN.x} ${INN.y} 0 ${large} 0 ${f(i0)} Z`;
}

const FRUIT = [
  { a: 0, c: '#e25d5d' }, { a: 36, c: '#6cc58a' }, { a: 85, c: '#e25d5d' }, { a: 130, c: '#f5c84b' },
  { a: 172, c: '#6cc58a' }, { a: 214, c: '#e25d5d' }, { a: 256, c: '#f5c84b' }, { a: 296, c: '#6cc58a' }, { a: 330, c: '#f5c84b' },
];
const SUGAR = [14, 50, 122, 158, 196, 236, 276, 314];

function Strips({ from, to }: { from: number; to: number }) {
  const inside = (a: number) => (from <= to ? a >= from && a <= to : a >= from || a <= to);
  const mid = { x: (OUT.x + INN.x) / 2, y: (OUT.y + INN.y) / 2 };
  return (
    <>
      {SUGAR.filter(inside).map(a => {
        const [x, y] = pt(mid.x, mid.y, a);
        return <ellipse key={`s${a}`} cx={x} cy={y} rx="22" ry="11" fill="#fff3dc" stroke="#e7c48c" stroke-width="2" transform={`rotate(${(a + 90) % 180 - 90} ${x} ${y})`} />;
      })}
      {FRUIT.filter(f => inside(f.a)).map(f => {
        const [x, y] = pt(mid.x, mid.y, f.a);
        const rot = Math.atan2(Math.cos((f.a * Math.PI) / 180) * mid.y, -Math.sin((f.a * Math.PI) / 180) * mid.x) * (180 / Math.PI) + 90;
        return <rect key={`f${f.a}`} x={x - 6} y={y - 17} width="12" height="34" rx="6" fill={f.c} stroke="#4a3b5c" stroke-width="2.5" transform={`rotate(${rot.toFixed(1)} ${x} ${y})`} />;
      })}
    </>
  );
}

/** The whole ring (no seam), shifted down by dy. */
function ring(dy = 0): string {
  const e = (rx: number, ry: number) =>
    `M${RX - rx} ${RY + dy} A${rx} ${ry} 0 1 1 ${RX + rx} ${RY + dy} A${rx} ${ry} 0 1 1 ${RX - rx} ${RY + dy} Z`;
  return `${e(OUT.x, OUT.y)} ${e(INN.x, INN.y)}`;
}

/** cut → a slice slides toward the viewer, leaving a gap. */
export function RoscaArt({ cut = false, class: cls }: { cut?: boolean; class?: string }) {
  const side = cut ? seg(SLICE[1], SLICE[0] + 360, 16) : ring(16);
  const top = cut ? seg(SLICE[1], SLICE[0] + 360) : ring();
  return (
    <svg class={cx('s-fart s-fart--rosca', cut && 'is-cut', cls)} viewBox="0 0 320 240" aria-hidden="true">
      <ellipse cx={RX} cy={RY + 30} rx="150" ry="74" fill="#4a3b5c" opacity="0.12" />
      {/* plate */}
      <ellipse cx={RX} cy={RY + 16} rx="154" ry="88" fill="#fdfbff" stroke="#c9b4f4" stroke-width="3" />
      <ellipse cx={RX} cy={RY + 16} rx="132" ry="72" fill="none" stroke="#efe9fd" stroke-width="3" />
      <g class="s-fart__ring">
        <path d={side} fill="#c98636" fill-rule="evenodd" stroke="#4a3b5c" stroke-width="3.5" stroke-linejoin="round" />
        <path d={top} fill="#eaa953" fill-rule="evenodd" stroke="#4a3b5c" stroke-width="3.5" stroke-linejoin="round" />
        <Strips from={cut ? SLICE[1] : 0} to={cut ? SLICE[0] : 360} />
      </g>
      <g class="s-fart__slice">
        <path d={seg(SLICE[0], SLICE[1], 16)} fill="#c98636" stroke="#4a3b5c" stroke-width="3.5" stroke-linejoin="round" />
        <path d={seg(SLICE[0], SLICE[1])} fill="#eaa953" stroke="#4a3b5c" stroke-width="3.5" stroke-linejoin="round" />
        <Strips from={SLICE[0]} to={SLICE[1]} />
      </g>
    </svg>
  );
}
