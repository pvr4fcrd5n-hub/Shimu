/** A rubber stamp of the Pasaporte de inglés: the ink on the paper, and how it gets there. */
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { ChatInfo } from '../../../core/chats';
import { cx } from '../../kit';
import { EDGES, ENGLISH_NAMES, MOTIFS, TOPICS } from './stampArt';
import './stamp.css';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/** Days since 1970 → "23 DEC". */
export function stampDate(day: number): string {
  if (!(day > 0)) return '';
  const d = new Date(day * 86_400_000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

const code = (s: string): number => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Where the rubber did not press: specks and worn patches, once for all of them (a picture, so it costs nothing while it moves). */
let worn: string[] | null = null;
function wornInk(): string[] {
  if (worn) return worn;
  worn = [];
  if (typeof document === 'undefined') return worn;
  for (let v = 0; v < 3; v++) {
    const c = document.createElement('canvas'); c.width = c.height = 240;
    const g = c.getContext('2d'); if (!g) return (worn = []);
    let n = 97 + v * 389;
    const rnd = (): number => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    g.fillStyle = '#000'; g.fillRect(0, 0, 240, 240);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) { // it was pressed harder on one side
      const x = rnd() * 240, y = rnd() * 240, r = 26 + rnd() * 44, s = g.createRadialGradient(x, y, 0, x, y, r);
      s.addColorStop(0, `rgba(0,0,0,${0.1 + rnd() * 0.24})`); s.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.75})`;
      g.beginPath(); g.arc(rnd() * 240, rnd() * 240, rnd() ** 3 * 2.1 + 0.25, 0, 7); g.fill();
    }
    worn.push(c.toDataURL('image/png'));
  }
  return worn;
}

export interface StampProps {
  chat: Pick<ChatInfo, 'id' | 'npc' | 'level' | 'gold'>;
  size?: number;
  /** Golden ink, also when the chat says nothing of it yet. */
  gold?: boolean;
  /** Days since 1970. */
  day?: number;
  class?: string;
}

/** The ink. `aria-hidden`: whoever shows it says in words what it is. */
export function Stamp({ chat, size = 132, gold = chat.gold, day = 0, class: k }: StampProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, ''), n = code(chat.id), mask = wornInk()[n % 3];
  const edge = EDGES[(code(chat.npc) + chat.level * 3) % EDGES.length]!, date = stampDate(day), tilt = ((n % 27) - 13) || 5;
  const style = { width: `${size}px`, height: `${size}px`, transform: `rotate(${tilt}deg)`, ...(mask ? { WebkitMaskImage: `url(${mask})`, maskImage: `url(${mask})` } : {}) };
  const paint = gold ? `url(#g${id})` : 'currentColor';
  return (
    <span class={cx('s-stamp', `is-l${chat.level}`, gold && 'is-gold', k)} style={style} aria-hidden="true">
      <svg viewBox="-7 -7 214 214" width="100%" height="100%" focusable="false">
        <defs>
          <path id={`t${id}`} d="M37 100A63 63 0 0 1 163 100" />
          <path id={`b${id}`} d="M24.500 100A75.500 75.500 0 0 0 175.500 100" />
          {gold && <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B9780F" /><stop offset="0.3" stop-color="#EBB23A" /><stop offset="0.48" stop-color="#C98A17" /><stop offset="0.7" stop-color="#F2C355" /><stop offset="1" stop-color="#AE6F0C" /></linearGradient>}
        </defs>
        <g stroke={paint} fill="none">
          <path d={edge} stroke-width="6" stroke-linejoin="round" />
          <circle cx="100" cy="100" r="83" stroke-width="2" />
          <circle cx="100" cy="100" r="56" stroke-width="2.600" />
        </g>
        <g fill={paint} class="s-stamp__words">
          <text dy="0"><textPath href={`#t${id}`} startOffset="50%">{TOPICS[chat.id] ?? 'HELLO!'}</textPath></text>
          <text class="is-name"><textPath href={`#b${id}`} startOffset="50%">{(ENGLISH_NAMES[chat.npc] ?? '').toUpperCase()}</textPath></text>
          <circle cx="30.500" cy="106" r="3.200" /><circle cx="169.500" cy="106" r="3.200" />
          {date && <text class="is-date" x="100" y="146.5">{date}</text>}
        </g>
        <g transform={date ? 'translate(60 50) scale(0.8)' : 'translate(58 58) scale(0.84)'} style={gold ? { color: '#C98A17' } : undefined}>{MOTIFS[chat.npc]}</g>
      </svg>
    </span>
  );
}

/**
 * The stamp comes down on the paper: the handle, a thump, and the ink that it leaves. `onHit` at the moment it touches
 * (the sound, the shake). With less motion asked for, the ink is simply there.
 */
export function StampFall({ onHit, wait = 0, size = 132, ...p }: StampProps & { onHit?: () => void; wait?: number }) {
  const [step, setStep] = useState<'wait' | 'down' | 'up'>('wait'), hit = useRef(onHit);
  hit.current = onHit;
  useEffect(() => {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, t: number[] = [];
    if (calm) { t.push(window.setTimeout(() => { setStep('up'); hit.current?.(); }, wait)); return () => t.forEach(clearTimeout); }
    t.push(window.setTimeout(() => setStep('down'), wait), window.setTimeout(() => { setStep('up'); hit.current?.(); }, wait + 230));
    return () => t.forEach(clearTimeout);
  }, [p.chat.id, wait]);
  return (
    <span class={cx('s-stampfall', `is-${step}`, `is-l${p.chat.level}`)} style={{ width: `${size}px`, height: `${size}px` }}>
      <Stamp {...p} size={size} />
      <span class="s-stampfall__ring" aria-hidden="true" />
      <svg class="s-stampfall__tool" viewBox="0 0 120 150" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="stamp-wood" x1="0" x2="1"><stop offset="0" stop-color="#B9774A" /><stop offset="0.38" stop-color="#E3A873" /><stop offset="1" stop-color="#9C5F38" /></linearGradient>
          <linearGradient id="stamp-base" x1="0" x2="1"><stop offset="0" stop-color="#5B48B4" /><stop offset="0.4" stop-color="#8F80E4" /><stop offset="1" stop-color="#4C3B9E" /></linearGradient>
        </defs>
        <path d="M44 100C50 86 44 74 40 62C34 58 28 48 28 38C28 20 42 8 60 8C78 8 92 20 92 38C92 48 86 58 80 62C76 74 70 86 76 100Z" fill="url(#stamp-wood)" />
        <ellipse cx="50" cy="26" rx="11" ry="8" fill="#FFE2BF" opacity="0.7" transform="rotate(-28 50 26)" />
        <rect x="10" y="98" width="100" height="26" rx="9" fill="url(#stamp-base)" />
        <rect x="16" y="102" width="88" height="6" rx="3" fill="#C9C0F7" opacity="0.65" />
        <rect x="15" y="123" width="90" height="13" rx="4" fill="#E87A8E" />
      </svg>
    </span>
  );
}
