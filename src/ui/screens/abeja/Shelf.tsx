/** Abecé's shelf: Miss Robin, the ten jars on their boards, what the chosen one practises, today's prize and "¡A deletrear!". */
import { CONFIG } from '../../../core/config';
import type { BeeInfo, BeeRound } from '../../../core/bee';
import { BEE_HOST, BEE_LEVELS } from '../../../data/beeWords';
import { Button, Icon, IconButton, cx } from '../../kit';
import { DailyLine, Host, Stars } from '../cuarzo/parts';
import { Jar } from './art';

export function Shelf({ info, level, hello, onPick, onSay, onGo, onClose }: {
  info: BeeInfo; level: BeeRound; hello: string; onPick(l: BeeRound): void; onSay(): void; onGo(): void; onClose(): void;
}) {
  const at = typeof level === 'number' ? BEE_LEVELS[level - 1]! : null;
  const jar = (n: number) => {
    const open = n <= info.level, full = n <= info.best, l = BEE_LEVELS[n - 1]!;
    return (
      <button key={n} type="button" disabled={!open} aria-pressed={level === n} class={cx(level === n && 'is-at', !open && 'is-locked', full && 'is-full')} onClick={() => onPick(n)}
        aria-label={`Frasco ${n}: ${l.name}${open ? (full ? `, ${info.stars[n - 1]} de 3 estrellas` : '') : ', todavía cerrado'}`}>
        <Jar n={n} k={full ? 1 : 0} />
        {full ? <Stars n={info.stars[n - 1]!} size={15} /> : <i class="s-abeja__none">{!open && <Icon name="lock" size={17} />}</i>}
      </button>
    );
  };
  return (
    <div class="cz-card s-abeja__card" role="dialog" aria-label="La abejita que deletrea">
      <span class="cz-x"><IconButton icon="close" label="Salir" onClick={onClose} /></span>
      <button type="button" class="s-abeja__host" onClick={onSay} aria-label={`Miss Robin dice: ${hello}`}><Host npc={BEE_HOST} text={hello} /></button>
      <div class="s-abeja__shelf">
        <div>{[1, 2, 3, 4, 5].map(jar)}</div>
        <div>{[6, 7, 8, 9, 10].map(jar)}</div>
      </div>
      {info.contest && (
        <button type="button" class={cx('s-abeja__contest', level === 'concurso' && 'is-at')} aria-pressed={level === 'concurso'} onClick={() => onPick('concurso')}>
          <Jar n="★" k={info.contestStars ? 1 : 0.5} gold /><span><b>Gran Concurso</b><small>Ocho palabras, con las luces encendidas</small></span><Stars n={info.contestStars} size={20} />
        </button>
      )}
      <p class="s-abeja__about">{at ? <><b>{at.name}</b><span>{at.tip}</span></> : <><b>Gran Concurso</b><span>El dibujo espera escondido: escucha bien.</span></>}</p>
      <DailyLine paid={info.paidToday} daily={CONFIG.games.daily} />
      <Button size="lg" icon="flower" block onClick={onGo}>¡A deletrear!</Button>
    </div>
  );
}
