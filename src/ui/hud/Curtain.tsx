/**
 * The travel curtain: soft cloud banks close from both sides with the text ("Volando a Cayo
 * Coral…") and open again when the island is on screen. At boot it shows the logo instead.
 */
import { cx, usePresence } from '../kit';
import { useUi } from '../app/context';
import { Logo } from './Logo';
import { Lumi } from './Lumi';

const PUFFS = [
  { t: -6, s: 190 }, { t: 12, s: 150 }, { t: 26, s: 210 }, { t: 44, s: 170 }, { t: 60, s: 220 }, { t: 78, s: 160 }, { t: 92, s: 200 },
];

function Bank({ side }: { side: 'l' | 'r' }) {
  return (
    <div class={`cur__bank cur__bank--${side}`} aria-hidden="true">
      {PUFFS.map((p, i) => (
        <span key={i} class="cur__puff" style={{ top: `${side === 'l' ? p.t : 100 - p.t - 10}%`, width: `${p.s}px`, height: `${p.s}px`, '--d': `${i * 40}ms` } as Record<string, string>} />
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
