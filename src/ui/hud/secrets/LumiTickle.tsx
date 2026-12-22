/**
 * Lumi, ticklish (Secretos "Estornudo de estrellas"). A tap makes it giggle; seven in a row and it swells,
 * "A… a…", and sneezes stars over the whole screen; then dizzy eyes and "Perdón.".
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact';
import { foundSecret } from './actions';
import { useApp } from '../../app/context';
import { cx, prefersReducedMotion } from '../../kit';
import { Lumi, type LumiMood } from '../Lumi';
import './tickle.css';

const TAPS = 7;
/** Taps further apart than this are not tickles. */
const GAP = 1100;
const TONES = ['#ffd873', '#ff9cc0', '#a8ddf5', '#c9b4f4', '#9fe3b4', '#ffc08a', '#fff3c4'];

function Shower({ from }: { from: { x: number; y: number } }) {
  const stars = useMemo(() => {
    const n = prefersReducedMotion() ? 16 : 54, w = window.innerWidth, h = window.innerHeight;
    // up in a burst from the sneeze, and down as rain over everything
    return Array.from({ length: n }, (_, i) => {
      const any = (q: number): number => { const v = Math.sin(i * 12.9898 + q * 78.233) * 43758.5453; return v - Math.floor(v); }, x = ((i + any(1)) / n) * w, k = any(2);
      return { i, style: { '--x0': `${from.x}px`, '--y0': `${from.y}px`, '--x1': `${(from.x + x) / 2}px`, '--y1': `${-h * 0.05 + k * h * 0.18}px`, '--x2': `${x}px`, '--y2': `${h + 40}px`, '--r': `${Math.round(k * 900 - 450)}deg`, '--s': `${26 + Math.round(k * 34)}px`, '--c': TONES[i % 7]!, animationDelay: `${Math.round(any(3) * 420)}ms`, animationDuration: `${2300 + Math.round(any(4) * 1300)}ms` } as Record<string, string> };
    });
  }, []);
  return createPortal(<div class="lt-rain" aria-hidden="true">{stars.map(s => <svg key={s.i} viewBox="0 0 24 24" class="lt-star" style={s.style}><path d="M12 2.8l2.7 5.7 6.2.8-4.6 4.3 1.2 6.2-5.5-3.1-5.5 3.1 1.2-6.2L3.1 9.3l6.2-.8z" /></svg>)}</div>, document.body);
}

export function LumiTickle({ mood, size, class: cls }: { mood: LumiMood; size: number; class?: string }) {
  const app = useApp();
  const [n, setN] = useState(0);
  const [act, setAct] = useState<'' | 'swell' | 'sneeze' | 'dizzy'>('');
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  const last = useRef(0), box = useRef<HTMLButtonElement>(null), timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(t => window.clearTimeout(t)), []);
  const at = (ms: number, fn: () => void): void => { timers.current.push(window.setTimeout(fn, ms)); };

  const tickle = (): void => {
    if (act) return;
    const now = performance.now(), k = now - last.current > GAP ? 1 : n + 1;
    last.current = now;
    setN(k);
    if (k < TAPS) { app.audio.sfx('bubble', { pitch: 2 ** (k * 2 / 12) }); if (k === 3 || k === 5) app.audio.sfx('teehee', { pitch: 1.2, gain: 0.7 }); return; }
    setAct('swell'); setN(0);
    app.audio.sfx('sneeze');
    at(1540, () => {
      const r = box.current?.getBoundingClientRect();
      setAct('sneeze'); setFrom(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight * 0.7 });
      app.say('¡Achís!', 'es', { who: 'lumi' });
    });
    at(2500, () => setAct('dizzy'));
    at(3300, () => { app.say('Perdón.', 'es', { who: 'lumi' }); });
    at(4600, () => foundSecret(app, 'lumi'));
    at(5600, () => { setAct(''); setFrom(null); });
  };
  const words = act === 'swell' ? 'A… a…' : act === 'sneeze' ? '¡ACHÍS!' : act === 'dizzy' ? 'Perdón.' : '';
  return (
    <span class={cx('lt', cls)}>
      <button type="button" ref={box} class={cx('lt__star', act && `is-${act}`)} aria-label="Lumi" onClick={tickle}>
        <span key={act ? 'act' : n} class={cx('lt__in', n > 0 && !act && 'is-tickled')} style={{ '--k': n } as Record<string, number>}>
          <Lumi mood={act === 'dizzy' || act === 'sneeze' ? 'dizzy' : n >= 2 || act ? 'cheer' : mood} size={size} bob={!act} />
        </span>
      </button>
      {words && <span class={cx('lt__say', `is-${act}`)} key={act} role="status">{words}</span>}
      {from && <Shower from={from} />}
    </span>
  );
}
