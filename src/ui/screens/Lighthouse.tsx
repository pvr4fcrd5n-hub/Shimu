/**
 * Faro de Estrellas (`lighthouse`, sheet): the family's stars together (never per child), how bright
 * the lamp is, and the shared milestones; each player claims their own copy of a reached one.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { lighthouse } from '../../core/selectors';
import type { Reward } from '../../core/types';
import type { TeamMilestoneView } from '../../core/team';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Icon, ItemTile, Panel, confetti, cx, formatNumber, useCountUp } from '../kit';
import { LighthouseArt } from './lighthouse/LighthouseArt';
import { BOX_ICON, BOX_NAME, centerOf } from './quests/shared';
import './Lighthouse.css';

function LighthouseScreen({ close }: ScreenComponentProps<'lighthouse'>) {
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? lighthouse(s, env, pid) : null), [pid]);
  const shown = useCountUp(info?.familyStars ?? 0);
  const listRef = useRef<HTMLOListElement>(null);

  // Bring the interesting milestone into view: the first to claim, else the next to reach.
  const focusId = info ? (info.claimable[0] ?? info.next?.id ?? null) : null;
  useEffect(() => {
    if (!focusId) return;
    const el = listRef.current?.querySelector(`[data-id="${focusId}"]`) as HTMLElement | null;
    el?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }, []);

  if (!info) return null;
  const narrow = window.innerHeight < 900 && window.innerWidth < 700;
  const pct = Math.round(info.glow * 100);
  const msg = info.glow >= 1 ? '¡El faro brilla con toda su fuerza!' : info.glow >= 0.5 ? '¡Ya brilla muchísimo!' : info.familyStars > 0 ? 'Cada estrella lo hace brillar más.' : 'Hagan tareas para encenderlo.';

  return (
    <Panel title="Faro de Estrellas" icon="lighthouse" iconTone="honey" onClose={close} class="s-light">
      <div class="s-light__hero">
        <LighthouseArt glow={info.glow} size={narrow ? 92 : 118} />
        <div class="s-light__count">
          <p class="s-light__num t-num"><Icon name="star" size={40} />{formatNumber(shown)}</p>
          <p class="s-light__label">Estrellas de la familia</p>
          <p class="s-light__msg">{msg}</p>
          <div class="s-light__glow" role="progressbar" aria-label="Luz del faro" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <span style={{ width: `${Math.max(4, pct)}%` }} />
          </div>
        </div>
      </div>
      <p class="s-light__team"><Icon name="hug" size={26} /><span>Las juntan entre todos. ¡Cada quien recibe su premio!</span></p>
      <ol class="s-light__track" ref={listRef} aria-label="Premios del faro">
        {info.milestones.map((m, i) => (
          <MilestoneRow key={m.id} m={m} total={info.familyStars} prev={i ? info.milestones[i - 1].stars : 0} isNext={info.next?.id === m.id} />
        ))}
      </ol>
    </Panel>
  );
}

function MilestoneRow({ m, total, prev, isNext }: { m: TeamMilestoneView; total: number; prev: number; isNext: boolean }) {
  const app = useApp();
  const btn = useRef<HTMLDivElement>(null);
  const [just, setJust] = useState(false);
  const claimable = m.reached && !m.claimed;
  // How much of the rope below this stop is lit (from the previous stop to this one).
  const fill = m.reached ? 1 : Math.max(0, Math.min(1, (total - prev) / Math.max(1, m.stars - prev)));
  const claim = (): void => {
    const from = centerOf(btn.current);
    const r = app.ok(app.actions.claimTeamMilestone(m.id));
    if (!r) return;
    setJust(true);
    confetti({ origin: from, count: 70 });
  };
  return (
    <li data-id={m.id} class={cx('s-light__row', m.reached && 'is-reached', claimable && 'is-claimable', m.claimed && 'is-claimed', isNext && 'is-next', just && 'is-just')}>
      <span class="s-light__rope" aria-hidden="true"><span style={{ height: `${fill * 100}%` }} /></span>
      <span class="s-light__stop" aria-label={`${m.stars} estrellas`}>
        <Icon name="star" size={30} />
        <b class="t-num">{m.stars}</b>
      </span>
      <div class="s-light__card">
        <RewardIcons reward={m.reward} />
        <div class="s-light__state" ref={btn}>
          {claimable ? (
            <Button variant="good" size="md" icon="gift" onClick={claim} sound="success" class="s-light__claim">Reclamar</Button>
          ) : m.claimed ? (
            <span class="s-light__stamp is-done"><Icon name="check" size={20} mono />¡Listo!</span>
          ) : (
            <span class="s-light__stamp is-locked"><Icon name="lock" size={20} />Faltan {formatNumber(m.stars - total)}<Icon name="star" size={20} /></span>
          )}
        </div>
      </div>
    </li>
  );
}

function RewardIcons({ reward }: { reward: Reward }) {
  return (
    <ul class="s-light__rewards" aria-label="Premio">
      {reward.boxes?.map((b, i) => (
        <li key={`b${i}`} class="s-light__reward">
          <span class="s-light__box"><Icon name={BOX_ICON[b] ?? 'gift'} size={40} /></span>
          <span class="s-light__rname">{BOX_NAME[b] ?? 'Caja'}</span>
        </li>
      ))}
      {reward.items?.map(it => <ItemReward key={it.item} item={it.item} />)}
      {reward.pearls ? (
        <li class="s-light__reward"><span class="s-light__box"><Icon name="pearl" size={36} /></span><span class="s-light__rname">{reward.pearls}</span></li>
      ) : null}
    </ul>
  );
}

function ItemReward({ item }: { item: string }) {
  const app = useApp();
  const thumb = useThumb({ kind: 'item', item, size: 128 });
  const def = app.game.data.items[item];
  const name = def?.kind === 'sticker' ? 'Estampa' : def?.kind === 'outfit' ? 'Ropa' : def?.name ?? '';
  return (
    <li class="s-light__reward">
      <ItemTile thumb={thumb ?? <span />} label={def?.name ?? item} rarity={(def?.rarity ?? 1) as 1 | 2 | 3 | 4} size="sm" class="s-light__tile" />
      <span class="s-light__rname">{name}</span>
    </li>
  );
}

defineScreen({ id: 'lighthouse', layout: 'sheet', component: LighthouseScreen });
