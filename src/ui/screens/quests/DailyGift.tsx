/** Regalo del día: the 7-step strip and the big "¡Abrir!" button (Mi día, top of Tareas de hoy). */
import { useRef, useState } from 'preact/hooks';
import type { Reward } from '../../../core/types';
import type { DailyGiftInfo } from '../../../core/selectors';
import { useApp } from '../../app/context';
import { Button, Icon, confetti, cx, formatNumber, type IconName } from '../../kit';
import { BOX_ICON, BOX_NAME, burstReward, centerOf } from './shared';

function stepIcon(r: Reward): { icon: IconName; text: string } {
  if (r.boxes?.length) return { icon: BOX_ICON[r.boxes[0]] ?? 'gift', text: BOX_NAME[r.boxes[0]] ?? 'Caja' };
  return { icon: 'pearl', text: formatNumber(r.pearls ?? 0) };
}

export function DailyGiftCard({ info, onClaimed }: { info: DailyGiftInfo; onClaimed?: () => void }) {
  const app = useApp();
  const btn = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<number | null>(null);
  const step = opened ?? info.step;
  const today = stepIcon(info.preview);

  const claim = (): void => {
    const from = centerOf(btn.current);
    const at = info.step;
    const r = app.ok(app.actions.claimDailyGift());
    if (!r) return;
    setOpened(at);
    onClaimed?.();
    burstReward(from, r);
    if (r.boxes?.length) confetti({ origin: from, count: 40 });
  };

  return (
    <section class={cx('s-quests__gift tone-honey', opened !== null && 'is-opened')} aria-label="Regalo del día">
      <div class="s-quests__gift-head">
        <span class="s-quests__gift-medal" aria-hidden="true">
          <Icon name="gift" size={46} />
          <span class="u-sparkle" style={{ top: '-2px', right: '-4px' }} />
        </span>
        <div class="s-quests__gift-text">
          <h3 class="t-heading">{opened !== null ? '¡Ya abriste tu regalo!' : '¡Tu regalo del día!'}</h3>
          <p class="s-quests__gift-sub">
            {opened !== null ? 'Mañana hay otro.' : <>Hoy te toca: <b class="s-quests__gift-today"><Icon name={today.icon} size={22} /> {today.text}</b></>}
          </p>
        </div>
      </div>
      <ol class="s-quests__gift-strip" aria-label="Regalos de la semana">
        {info.cycle.map((r, i) => {
          const s = stepIcon(r);
          const past = i < step || (opened !== null && i === step);
          const now = i === step && opened === null;
          return (
            <li key={i} class={cx('s-quests__gift-step', past && 'is-past', now && 'is-now', r.boxes?.length && 'is-box')} aria-label={`Día ${i + 1}: ${s.text}${past ? ', abierto' : ''}`}>
              <span class="s-quests__gift-day" aria-hidden="true">{i + 1}</span>
              <span class="s-quests__gift-ico" aria-hidden="true"><Icon name={s.icon} size={now ? 34 : 28} /></span>
              {!r.boxes?.length && <span class="s-quests__gift-amt" aria-hidden="true">{s.text}</span>}
              {past && <span class="s-quests__gift-check" aria-hidden="true"><Icon name="check" size={16} mono /></span>}
            </li>
          );
        })}
      </ol>
      {opened === null && (
        <div class="s-quests__gift-action" ref={btn}>
          <Button size="lg" icon="gift" onClick={claim} sound="open" block>¡Abrir!</Button>
        </div>
      )}
    </section>
  );
}
