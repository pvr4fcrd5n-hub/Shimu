/** What is on the screen while racing: the place and the lap, the line of faces, and the bolts with the turbo. */
import { useEffect, useRef } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import type { RaceShow } from '../../../engine/api';
import { useApp, useThumb } from '../../app/context';
import { Icon, cx } from '../../kit';
import { Face, placeText } from './bits';

/** Bolts of a full bar (the world counts them; `full` comes with the tenth). */
export const BAR = 10;

export function PlacePill({ place, lap }: { place: number; lap: number }) {
  return (
    <div class="s-race__place" aria-live="polite">
      {place > 0 && <b key={place}>{placeText(place)}</b>}
      <span>Vuelta {lap}<i> de {CONFIG.race.laps}</i></span>
    </div>
  );
}

/** A race is long and the carts go close together: their distance to the player is drawn this many times wider, up to `FAR` of the line. */
const WIDER = 8, FAR = 0.3;

/** A thin road from start to goal with the four faces on it. Moved without drawing the screen again. */
export function Track({ show }: { show: RaceShow }) {
  const { world } = useApp();
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => world.on('raceAt', ({ me, rivals }) => {
    line.current?.querySelectorAll<HTMLElement>('[data-r]').forEach(el => {
      const gap = el.dataset.r === 'me' ? 0 : ((rivals[Number(el.dataset.r)] ?? 0) - me) * WIDER, at = me + Math.min(FAR, Math.max(-FAR, gap));
      el.style.left = `${Math.min(100, Math.max(0, at * 100))}%`;
    });
  }), []);
  const me = useThumb({ kind: 'avatar', avatar: show.you.avatar, outfit: show.you.outfit, size: 96, pose: 'bust' });
  return (
    <div class="s-race__track" ref={line} aria-hidden="true">
      <div class="s-race__road">
        {Array.from({ length: CONFIG.race.laps - 1 }, (_, i) => <i key={i} style={{ left: `${((i + 1) / CONFIG.race.laps) * 100}%` }} />)}
        <Icon name="flag" size={24} />
        {show.rivals.map((r, i) => <span key={r.npc} class="s-race__dot" data-r={i}><Face who={r.npc} /></span>)}
        <span class="s-race__dot is-me" data-r="me">{me && <img src={me} alt="" draggable={false} />}</span>
      </div>
    </div>
  );
}

export function Bolts({ n, onTurbo }: { n: number; onTurbo(): void }) {
  const full = n >= BAR;
  return (
    <div class={cx('s-race__power', full && 'is-full')}>
      <div class="s-race__bar" role="img" aria-label={`${n} de ${BAR} rayitos`}>
        {Array.from({ length: BAR }, (_, i) => <i key={i} class={cx(i < n && 'is-on')} />)}
      </div>
      <button type="button" class="s-race__turbo" aria-label="¡Turbo!" aria-disabled={!full} onClick={onTurbo}>
        <Icon name="bolt" size={42} /><span>¡Turbo!</span>
      </button>
    </div>
  );
}
