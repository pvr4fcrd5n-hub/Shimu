/**
 * Juegos de pensar (`games`, full): Doctora Luna's games table (docs/GAME_DESIGN.md "Juegos de pensar").
 *   hub    the three games as big cards: drawing, name, what to do, the level and today's prize
 *   play   one round at the player's level (games/Parejas, games/Luces, games/Patron); the back
 *          arrow leaves the round, which costs nothing
 *   end    a win is told to the game at once (`winGame`: the prize of the day, a new level, a box
 *          on levels 3, 6 and 10) and the card offers the next level; a lost round is never told to
 *          the game: "¡Casi!" and another try
 * Rounds are dealt here, from a seed, by the pure generators of core/games. `props.game` opens a
 * game directly.
 */
import { useState } from 'preact/hooks';
import type { GameId, GameResult } from '../../core/games';
import { games as gamesOf } from '../../core/selectors';
import type { Reward } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Icon, IconButton, confetti, cx, uiSound, type IconName } from '../kit';
import { GameArt } from './games/art';
import { Luces } from './games/Luces';
import { Parejas } from './games/Parejas';
import { Patron } from './games/Patron';
import { BOX_ICON, BOX_NAME } from './quests/shared';
import './Games.css';

const NAMES: Record<GameId, string> = { parejas: 'Parejas', luces: 'Luces de Lumi', patron: '¿Qué sigue?' };
const WHAT: Record<GameId, string> = {
  parejas: 'Encuentra las dos cartas que van juntas.',
  luces: 'Mira las luces y repite el orden.',
  patron: 'Descubre qué sigue en la fila.',
};

interface Round { game: GameId; level: number; seed: number }
type End = { result: 'win'; res: GameResult | null } | { result: 'lose'; note?: string };

const newSeed = (): number => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;

function GamesScreen({ props, close }: ScreenComponentProps<'games'>) {
  const app = useApp();
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? gamesOf(s, env, pid) : null), [pid]);
  const luna = useThumb({ kind: 'npc', npc: 'luna', size: 128 });
  const [round, setRound] = useState<Round | null>(() => {
    const g = props.game ? info?.games.find(x => x.id === props.game) : undefined;
    return g ? { game: g.id, level: g.level, seed: newSeed() } : null;
  });
  const [end, setEnd] = useState<End | null>(null);
  if (!info) return null;

  const start = (game: GameId, level?: number): void => {
    const g = info.games.find(x => x.id === game);
    if (!g) return;
    setEnd(null);
    setRound({ game, level: Math.min(level ?? g.level, g.level), seed: newSeed() });
  };
  const toHub = (): void => { setEnd(null); setRound(null); };

  const won = (): void => {
    if (!round) return;
    const r = app.actions.winGame(round.game, round.level);
    if (r.ok) {
      app.audio.sfx(r.value.levelUp ? 'success' : 'correct');
      confetti({ count: r.value.levelUp ? 70 : 40 });
      setEnd({ result: 'win', res: r.value });
    } else setEnd({ result: 'win', res: null });
  };
  const lost = (note?: string): void => { app.audio.sfx('hint'); setEnd({ result: 'lose', note }); };

  const paid = info.games.filter(g => g.paidToday).length;
  const line = info.wins === 0 ? '¡Hola! Aquí se juega con la cabeza. Elige un juego.'
    : paid >= info.games.length ? '¡Hoy ya ganaste los tres premios! Sigue jugando para subir de nivel.'
    : 'Tu primera victoria del día en cada juego tiene premio.';

  return (
    <div class="s-games" data-view={round ? round.game : 'hub'}>
      <header class="s-games__top">
        <IconButton icon="back" label={round ? 'Volver a los juegos' : 'Salir'} onClick={round ? toHub : close} />
        <h1 class="s-games__title"><Icon name="puzzle" size={26} />{round ? NAMES[round.game] : 'Juegos de pensar'}</h1>
        {round ? <span class="s-games__level">Nivel {round.level}</span> : <span class="s-games__spacer" />}
      </header>

      <div class="s-games__body">
        {!round && (
          <div class="s-games__hub">
            <div class="s-games__host">
              <span class="s-games__host-face">{luna ? <img src={luna} alt="" draggable={false} /> : <Icon name="sparkle" size={40} />}</span>
              <p class="s-games__say"><b>Doctora Luna</b>{line}</p>
            </div>
            <div class="s-games__cards">
              {info.games.map(g => (
                <button key={g.id} type="button" class="s-games__card" data-game={g.id} onClick={() => { uiSound('tap'); start(g.id); }}>
                  <span class="s-games__card-art"><GameArt game={g.id} /></span>
                  <span class="s-games__card-name">{NAMES[g.id]}</span>
                  <span class="s-games__card-what">{WHAT[g.id]}</span>
                  <span class="s-games__card-level">
                    Nivel {g.level}
                    <span class="s-games__pips" role="img" aria-label={`${g.best} de ${g.max} niveles logrados`}>
                      {Array.from({ length: g.max }, (_, i) => <i key={i} class={i < g.best ? 'is-on' : undefined} />)}
                    </span>
                  </span>
                  <span class={cx('s-games__card-prize', g.paidToday && 'is-paid')}>
                    {g.paidToday
                      ? <><Icon name="check" size={16} />Premio de hoy: listo</>
                      : <>Premio de hoy&nbsp;<Icon name="pearl" size={16} />+{info.daily.pearls ?? 0}&nbsp;<Icon name="xp" size={16} />+{info.daily.xp ?? 0}</>}
                  </span>
                  {g.best >= g.max && <span class="s-games__card-crown" role="img" aria-label="Todos los niveles logrados"><Icon name="crown" size={22} /></span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {round && (
          <div class="s-games__play" key={`${round.game}-${round.seed}`}>
            {round.game === 'parejas' && <Parejas level={round.level} seed={round.seed} onWin={won} onLose={lost} />}
            {round.game === 'luces' && <Luces level={round.level} seed={round.seed} onWin={won} onLose={lost} />}
            {round.game === 'patron' && <Patron level={round.level} seed={round.seed} onWin={won} onLose={lost} />}
          </div>
        )}
      </div>

      {round && end && <EndCard round={round} end={end} onPlay={level => start(round.game, level)} onHub={toHub} onClose={close} />}
    </div>
  );
}

function EndCard({ round, end, onPlay, onHub, onClose }: { round: Round; end: End; onPlay(level?: number): void; onHub(): void; onClose(): void }) {
  const win = end.result === 'win';
  const res = end.result === 'win' ? end.res : null;
  const hasNext = !!res && res.next > round.level;
  let title = '¡Casi!';
  let sub = end.result === 'lose' ? end.note ?? '¡Inténtalo otra vez!' : '';
  if (win) {
    if (res?.levelUp && hasNext) { title = `¡Nivel ${round.level} logrado!`; sub = `Se abrió el nivel ${res.next}.`; }
    else if (res?.levelUp) { title = '¡Lograste todos los niveles!'; sub = '¡Qué mente tan brillante!'; }
    else { title = '¡Ganaste!'; sub = `${NAMES[round.game]}, nivel ${round.level}.`; }
  }
  const parts = res ? rewardParts(res.reward) : [];
  return (
    <div class="s-games__end" data-result={end.result} role="dialog" aria-modal="true" aria-label={title}>
      <div class="s-games__end-card">
        <div class="s-games__end-art" aria-hidden="true"><GameArt game={round.game} /></div>
        <div class="s-games__end-text">
          <h2 class="s-games__end-title">{title}</h2>
          <p class="s-games__end-sub">{sub}</p>
          {parts.length > 0 && (
            <div class="s-games__end-reward">
              {parts.map(p => <span key={p.key} class="s-games__stat"><Icon name={p.icon} size={24} />{p.text}</span>)}
            </div>
          )}
          {win && parts.length === 0 && <p class="s-games__end-note">El premio de hoy ya es tuyo. ¡Mañana hay otro!</p>}
          {!win && <p class="s-games__end-note">No pierdes nada por intentar.</p>}
        </div>
        <div class="s-games__end-actions">
          {win
            ? hasNext
              ? <Button variant="primary" size="lg" iconRight="next" block onClick={() => onPlay(res!.next)}>Siguiente nivel</Button>
              : <Button variant="primary" size="lg" icon="refresh" block onClick={() => onPlay(round.level)}>Jugar otra vez</Button>
            : <Button variant="primary" size="lg" icon="refresh" block onClick={() => onPlay(round.level)}>Otra vez</Button>}
          <div class="s-games__end-row">
            <Button variant="secondary" onClick={onHub}>Otros juegos</Button>
            <Button variant="secondary" onClick={onClose}>Salir</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function rewardParts(r: Reward): { icon: IconName; text: string; key: string }[] {
  const parts: { icon: IconName; text: string; key: string }[] = [];
  if (r.pearls) parts.push({ icon: 'pearl', text: `+${r.pearls}`, key: 'p' });
  if (r.xp) parts.push({ icon: 'xp', text: `+${r.xp}`, key: 'x' });
  for (const [k, b] of (r.boxes ?? []).entries()) parts.push({ icon: BOX_ICON[b] ?? 'gift', text: BOX_NAME[b] ?? 'Caja', key: `b${k}` });
  return parts;
}

defineScreen({ id: 'games', layout: 'full', ownsRewards: true, component: GamesScreen });
