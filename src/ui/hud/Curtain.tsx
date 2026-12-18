/**
 * The travel curtain: soft cloud banks close from both sides with the text ("Volando a Cayo
 * Coral…") and open again when the island is on screen. At boot it shows the logo instead.
 */
import { cx, usePresence } from '../kit';
import { useUi } from '../app/context';
import { Logo } from './Logo';
import { Lumi } from './Lumi';

/**
 * Puffs of one cloud bank: `t` top (% of the height), `x` distance from the bank's inner edge
 * (% of its width; 0 = the leading edge, which bulges past it), `s` size (px on a phone, scaled up
 * with the screen width so a tablet's wide banks are just as fluffy).
 */
const PUFFS = [
  // the leading edge
  { t: -6, x: 0, s: 190 }, { t: 12, x: 0, s: 150 }, { t: 26, x: 0, s: 210 }, { t: 44, x: 0, s: 170 },
  { t: 60, x: 0, s: 220 }, { t: 78, x: 0, s: 160 }, { t: 92, x: 0, s: 200 },
  // the body: softer, bigger puffs so the bank is a cloud all the way to the side
  { t: 2, x: 26, s: 230 }, { t: 33, x: 20, s: 250 }, { t: 64, x: 28, s: 240 }, { t: 90, x: 22, s: 220 },
  { t: -8, x: 54, s: 270 }, { t: 20, x: 60, s: 220 }, { t: 48, x: 50, s: 290 }, { t: 78, x: 58, s: 250 },
];

function Bank({ side }: { side: 'l' | 'r' }) {
  return (
    <div class={`cur__bank cur__bank--${side}`} aria-hidden="true">
      {PUFFS.map((p, i) => (
        <span key={i} class={p.x ? 'cur__puff cur__puff--body' : 'cur__puff'}
          style={{ top: `${side === 'l' ? p.t : 100 - p.t - 10}%`, '--x': `${p.x}%`, '--s': p.s, '--d': `${i * 40}ms` } as Record<string, string | number>} />
      ))}
    </div>
  );
}

export function Curtain() {
  const curtain = useUi(s => s.curtain);
  const ready = useUi(s => s.worldReady);
  const open = curtain !== null || !ready;
  const [mounted, phase] = usePresence(open, 760);
  const text = curtain || '';
  if (!mounted) return null;
  return (
    <div class={cx('cur', phase === 'out' ? 'is-out' : 'is-in')} role="status" aria-live="polite" aria-label={text || 'Cargando Shimu'}>
      <div class="cur__sky" />
      <Bank side="l" />
      <Bank side="r" />
      <div class="cur__center">
        {text ? (
          <>
            <Lumi mood="happy" size={84} glow />
            <p class="cur__text">{text}</p>
          </>
        ) : (
          <>
            <Logo />
            <span class="cur__dots" aria-hidden="true"><i /><i /><i /></span>
          </>
        )}
      </div>
    </div>
  );
}
