/* ¿Qué sigue?: a row of pieces or numbers follows a rule and one place is empty; pick what goes
   there. Six rows a round; a wrong pick shows the right one and the round goes on. The round is won
   with `CONFIG.games.patron.pass` right. */
import { useMemo, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { patronRound, tokenKey, type Token } from '../../../core/games';
import { createRng } from '../../../core/util/rng';
import { useApp } from '../../app/context';
import { Icon } from '../../kit';
import { TokenArt, tokenName } from './art';
import { useTimers, useWide, type RoundProps } from './shared';

export function Patron({ level, seed, onWin, onLose }: RoundProps) {
  const app = useApp();
  const puzzles = useMemo(() => patronRound(level, createRng(seed)), [level, seed]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [marks, setMarks] = useState<boolean[]>([]);
  const { later } = useTimers();
  const wide = useWide();
  const pz = puzzles[idx];
  const answer = tokenKey(pz.answer);
  const hole = pz.row.findIndex(t => t === null);
  const good = marks.filter(Boolean).length;
  const pass = CONFIG.games.patron.pass;

  // a long row breaks into two lines on a narrow screen
  const max = wide ? 10 : 6;
  const per = pz.row.length > max ? Math.ceil(pz.row.length / 2) : pz.row.length;
  const lines: (Token | null)[][] = [];
  for (let i = 0; i < pz.row.length; i += per) lines.push(pz.row.slice(i, i + per));

  const pick = (i: number): void => {
    if (picked !== null) return;
    const right = tokenKey(pz.options[i]) === answer;
    const all = [...marks, right];
    setPicked(i);
    setMarks(all);
    app.audio.sfx(right ? 'correct' : 'wrong');
    later(right ? 1150 : 2000, () => {
      if (idx + 1 < puzzles.length) { setIdx(idx + 1); setPicked(null); return; }
      const n = all.filter(Boolean).length;
      if (n >= pass) onWin();
      else onLose(`Lograste ${n} de ${all.length}. Con ${pass} ganas.`);
    });
  };

  // look-dev only: the scripted play-through reads which option is right
  if (import.meta.env.DEV) (window as unknown as { __patron?: number }).__patron = pz.options.findIndex(o => tokenKey(o) === answer);

  const stateOf = (i: number): string => (picked === null ? 'idle' : tokenKey(pz.options[i]) === answer ? 'right' : i === picked ? 'wrong' : 'dim');
  let at = 0;

  return (
    <>
      <div class="s-games__status">
        <span class="s-games__stat">Fila <b>{idx + 1}/{puzzles.length}</b></span>
        <span class="s-games__stat"><Icon name="check" size={20} />Bien <b>{good}</b></span>
      </div>
      <div class="s-games__board">
        <div class="g-pat">
          <p class="g-pat__ask">{hole === pz.row.length - 1 ? '¿Qué sigue?' : '¿Qué falta?'}</p>
          <div key={idx} class="g-pat__strip" style={{ '--per': per }}>
            {lines.map((line, l) => (
              <div key={l} class="g-pat__line">
                {line.map(t => {
                  const k = at++;
                  return t
                    ? <span key={k} class="g-pat__tok" role="img" aria-label={tokenName(t)}><TokenArt token={t} /></span>
                    : <span key={k} class="g-pat__tok is-hole" data-filled={picked !== null ? '1' : undefined} role="img" aria-label={picked !== null ? tokenName(pz.answer) : 'Lugar vacío'}>{picked !== null ? <TokenArt token={pz.answer} /> : '?'}</span>;
                })}
              </div>
            ))}
          </div>
          <div class="g-pat__options" style={{ '--n': pz.options.length }}>
            {pz.options.map((o, i) => (
              <button key={`${idx}-${i}`} type="button" class="g-pat__opt" data-state={stateOf(i)} aria-label={tokenName(o)} onClick={() => pick(i)}>
                <TokenArt token={o} />
              </button>
            ))}
          </div>
          <div class="g-pat__progress" role="img" aria-label={`Fila ${idx + 1} de ${puzzles.length}`}>
            {puzzles.map((_, i) => <i key={i} class={i < marks.length ? (marks[i] ? 'is-ok' : 'is-miss') : i === idx ? 'is-now' : undefined} />)}
          </div>
        </div>
      </div>
    </>
  );
}
