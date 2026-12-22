/** Before a round: Cuarzo's line, the ten levels as stones on a string, what today pays, the gems, and "¡A martillar!". */
import { useMemo, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import type { GeodesInfo } from '../../../core/selectors';
import type { BoxTier, ProfileStage } from '../../../core/types';
import { GEODES_SAY, GEODE_LEVELS } from '../../../data/geodes';
import { Button, Icon, cx, uiSound } from '../../kit';
import { BOX_ICON, BOX_NAME } from '../quests/shared';
import { GemPic } from './GemPic';
import { Host, Stars, StonePic } from './bits';

/** The box a level gives the first time it is cleared. */
const boxOf = (n: number): BoxTier | undefined => (CONFIG.games.levelBoxes as Record<number, readonly BoxTier[]>)[n]?.[0];
const pickOne = (l: readonly string[]): string => l[Math.floor(Math.random() * l.length)]!;
export const helloLine = (info: GeodesInfo): string => (!info.wins ? GEODES_SAY.first : info.game.best >= info.game.max && Math.random() < 0.4 ? GEODES_SAY.master : pickOne(GEODES_SAY.hello));

export function GeodesCard({ innerRef, info, stage, level, hello, onLevel, onSay, onGems, onGo }: {
  innerRef: { current: HTMLDivElement | null }; info: GeodesInfo; stage: ProfileStage; level: number; hello: string;
  onLevel(n: number): void; onSay(): void; onGems(): void; onGo(): void;
}) {
  const { game, daily } = info, levels = useMemo(() => Array.from({ length: game.max }, (_, i) => i + 1), [game.max]);
  const [no, setNo] = useState<{ n: number; k: number } | null>(null);
  const choose = (n: number): void => {
    if (n > game.level) { uiSound('error'); setNo(q => ({ n, k: (q?.k ?? 0) + 1 })); return; }
    uiSound('tap'); setNo(null); onLevel(n);
  };
  const box = level > game.best ? boxOf(level) : undefined;
  const fresh = level > game.best ? info.fresh.next : info.fresh.again;
  const missing = info.gems.find(g => !g.n)?.id;
  return (
    <div class="s-geodes__card s-geodes__menu" ref={innerRef} role="dialog" aria-label="Geodas">
      <Host text={hello} onSay={onSay} />
      <div class="s-geodes__string" role="group" aria-label="Niveles">
        {[0, 1].map(row => (
          <div key={row} class={cx('s-geodes__row', row === 1 && 'is-low')}>
            <svg class="s-geodes__rope" viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true"><path d={row ? 'M0 12C60 30 120 6 180 18S270 28 300 14' : 'M0 14C50 30 110 26 160 16S260 8 300 22'} fill="none" stroke="#C39A6B" stroke-width="3.4" vector-effect="non-scaling-stroke" /><path d={row ? 'M0 12C60 30 120 6 180 18S270 28 300 14' : 'M0 14C50 30 110 26 160 16S260 8 300 22'} fill="none" stroke="#F0D3A6" stroke-width="1.4" vector-effect="non-scaling-stroke" /></svg>
            {levels.slice(row * 5, row * 5 + 5).map(n => {
              const state = n <= game.best ? 'open' : n === game.level ? 'next' : 'closed', gift = n > game.best && boxOf(n);
              return (
                <button key={n} type="button" data-level={n} class={cx('s-geodes__level', `is-${state}`, n === level && 'is-on', no?.n === n && 'is-no')} aria-pressed={n === level}
                  aria-label={`Nivel ${n}${state === 'closed' ? ', cerrado' : state === 'open' ? `, ${info.stars[n - 1]} de 3 estrellas` : ''}`} style={{ '--i': n }} onClick={() => choose(n)}>
                  <span class="s-geodes__rock" key={no?.n === n ? no.k : 0}><StonePic state={state} n={n} /></span>
                  {state === 'open' ? <Stars n={info.stars[n - 1]!} size={17} /> : gift ? <span class="s-geodes__gift"><Icon name={BOX_ICON[gift] ?? 'gift'} size={24} /></span> : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p class="s-geodes__about" aria-live="polite">{no ? <><Icon name="lock" size={20} />Se abre cuando termines el nivel {no.n - 1}.</> : <><b>Nivel {level}</b>{GEODE_LEVELS[stage][level - 1]}</>}</p>
      <div class="s-geodes__pays">
        {fresh && missing && <p class="s-geodes__new"><GemPic id={missing} missing size={40} /><span>{level > game.best && !info.fresh.again ? 'La piedra grande guarda una gema que no tienes' : 'Hoy la piedra grande guarda una gema que no tienes'}</span></p>}
        {(!game.paidToday || box) ? (
          <p class="s-geodes__prize">
            {!game.paidToday && <span>Hoy<Icon name="pearl" size={22} />+{daily.pearls}<b class="s-geodes__xp">+{daily.xp} XP</b></span>}
            {box && <span>Al abrirlas<Icon name={BOX_ICON[box] ?? 'gift'} size={26} />{BOX_NAME[box] ?? 'Caja'}</span>}
          </p>
        ) : <p class="s-geodes__prize is-paid"><span><Icon name="check" size={20} />Premio de hoy: listo</span></p>}
      </div>
      <div class="s-geodes__go">
        <button type="button" class="s-geodes__mine" onClick={onGems}><Icon name="gem" size={30} /><span><b>Mis gemas</b>{info.found} de {info.gems.length}</span></button>
        <Button variant="primary" size="lg" icon="hammer" block onClick={onGo}>¡A martillar!</Button>
      </div>
    </div>
  );
}
