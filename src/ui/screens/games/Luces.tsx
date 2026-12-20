/* Luces de Lumi: the lanterns light up in an order, each with its own note; repeat it. The order
   grows over a few turns. A mistake shows the same lights again; the round is lost only when the
   hearts run out (nothing is taken away). */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { lucesRound } from '../../../core/games';
import { createRng } from '../../../core/util/rng';
import { useApp } from '../../app/context';
import { Icon, cx } from '../../kit';
import { LAMPS, LampArt } from './art';
import { useTimers, useWide, type RoundProps } from './shared';

/** One note per lantern: a five-note scale, so any order sounds like a little tune. */
const NOTES = [0, 2, 4, 7, 9, 12];
const SKY = Array.from({ length: 22 }, (_, i) => {
  const r = (k: number): number => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  return { x: 3 + r(1) * 94, y: 4 + r(2) * 62, d: r(3) * 4 };
});
type Phase = 'show' | 'input' | 'good' | 'again';

export function Luces({ level, seed, onWin, onLose }: RoundProps) {
  const app = useApp();
  const round = useMemo(() => lucesRound(level, createRng(seed)), [level, seed]);
  const hearts = round.lives + 1;
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState<Phase>('show');
  const [lit, setLit] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const [pos, setPos] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const { later, clear } = useTimers();
  const wide = useWide();
  const len = round.steps[turn];

  const tone = (lamp: number, gain = 1.25): void => app.audio.sfx('tap', { pitch: 0.5 * 2 ** (NOTES[lamp % NOTES.length] / 12), gain });

  /** Show the first `count` lights, then hand over. */
  const show = (count: number, delay: number): void => {
    setPhase('show');
    setPos(0);
    setLit(null);
    for (let i = 0; i < count; i++) {
      const lamp = round.sequence[i];
      later(delay + i * round.stepMs, () => { setLit(lamp); tone(lamp); });
      later(delay + i * round.stepMs + round.stepMs * 0.62, () => setLit(null));
    }
    later(delay + count * round.stepMs + 80, () => setPhase('input'));
  };
  useEffect(() => { show(round.steps[0], 900); return clear; }, [round]);

  const tap = (lamp: number): void => {
    if (phase !== 'input') return;
    if (lamp === round.sequence[pos]) {
      tone(lamp);
      setLit(lamp);
      later(230, () => setLit(l => (l === lamp ? null : l)));
      const n = pos + 1;
      setPos(n);
      if (n < len) return;
      const last = turn >= round.steps.length - 1;
      setPhase('good');
      later(330, () => app.audio.sfx('correct'));
      later(last ? 1050 : 1250, () => {
        if (last) { onWin(); return; }
        setTurn(turn + 1);
        show(round.steps[turn + 1], 450);
      });
      return;
    }
    app.audio.sfx('wrong');
    setWrong(lamp);
    later(480, () => setWrong(null));
    const made = mistakes + 1;
    setMistakes(made);
    setPhase('again');
    if (made >= hearts) later(1100, () => onLose(`Llegaste a ${Math.max(0, len - 1)} luces seguidas.`));
    else later(1200, () => show(len, 350));
  };

  const msg = phase === 'show' ? 'Mira…' : phase === 'input' ? '¡Tu turno!' : phase === 'good' ? '¡Muy bien!' : mistakes >= hearts ? '¡Casi!' : 'Mira otra vez…';
  const per = !wide && round.lamps > 4 ? Math.ceil(round.lamps / 2) : round.lamps;

  return (
    <>
      <div class="s-games__status">
        <span class="s-games__stat"><Icon name="sparkle" size={20} />Luces <b>{len}</b></span>
        <span class="s-games__stat">Ronda <b>{turn + 1}/{round.steps.length}</b></span>
        <span class="s-games__stat g-luz__lives" role="img" aria-label={`Corazones: ${Math.max(0, hearts - mistakes)}`}>
          {Array.from({ length: hearts }, (_, i) => <span key={i} class={i >= hearts - mistakes ? 'is-lost' : undefined}><Icon name="heart" size={20} /></span>)}
        </span>
      </div>
      <div class="s-games__board">
        <div class="g-luz" data-phase={phase}>
          <div class="g-luz__sky" aria-hidden="true">
            {SKY.map((s, i) => <i key={i} style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${s.d}s` }} />)}
          </div>
          <p class="g-luz__msg" role="status">{msg}</p>
          <div class="g-luz__row" style={{ '--lamps': round.lamps, '--per': per }}>
            {Array.from({ length: round.lamps }, (_, i) => (
              <button
                key={i} type="button" class={cx('g-luz__lamp', wrong === i && 'is-wrong')} data-on={lit === i ? '1' : undefined}
                style={{ '--tilt': `${i % 2 ? 2 : -2}deg` }} aria-label={`Linterna ${LAMPS[i % LAMPS.length].name}`} onClick={() => tap(i)}
              >
                <LampArt index={i} />
              </button>
            ))}
          </div>
          <div class="g-luz__dots" aria-hidden="true">
            {Array.from({ length: len }, (_, i) => <i key={i} class={i < pos ? 'is-on' : undefined} />)}
          </div>
        </div>
      </div>
    </>
  );
}
