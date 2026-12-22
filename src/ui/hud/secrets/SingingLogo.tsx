/**
 * The title's five letters sound when they are touched (Secretos "La canción del título"): S-H-I-M-U is
 * do re mi fa sol. In that order the whole logo plays the title's little tune and dances.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { useApp } from '../../app/context';
import { cx } from '../../kit';
import { Logo } from '../Logo';
import { singTitle } from './state';
import './logo-sings.css';

const SCALE = [0, 2, 4, 5, 7], NAMES = ['do', 're', 'mi', 'fa', 'sol'];
const DANCE_MS = 5200;

export function SingingLogo() {
  const app = useApp();
  const [hop, setHop] = useState<{ i: number; k: number } | null>(null);
  const [dance, setDance] = useState(false);
  const next = useRef(0), timer = useRef(0), wait = useRef(0);
  useEffect(() => () => { window.clearTimeout(timer.current); window.clearTimeout(wait.current); }, []);
  const touch = (i: number): void => {
    if (dance) return;
    app.audio.unlock();
    app.audio.sfx('titleNote', { pitch: 2 ** (SCALE[i]! / 12) });
    setHop(h => ({ i, k: (h?.k ?? 0) + 1 }));
    next.current = i === next.current ? i + 1 : i === 0 ? 1 : 0;
    if (next.current < SCALE.length) return;
    next.current = 0;
    singTitle();
    // the last note rings, a silence, and off they go
    wait.current = window.setTimeout(() => { setDance(true); app.audio.sfx('titleTune'); timer.current = window.setTimeout(() => setDance(false), DANCE_MS); }, 620);
  };
  return (
    <div class={cx('lsing', dance && 'is-dancing')}>
      <Logo touch={touch} names={NAMES} hop={hop} />
      {dance && <div class="lsing__notes" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <span key={i} style={{ '--i': i } as Record<string, number>}>{i % 3 ? '♪' : '♫'}</span>)}</div>}
    </div>
  );
}
