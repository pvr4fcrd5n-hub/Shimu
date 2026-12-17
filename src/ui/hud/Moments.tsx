/**
 * Celebration moments (`ui.moments[0]`), one at a time, big and joyful: level up, día completo,
 * a new island, a complete collection, a friend's new heart, a streak milestone, a team goal.
 * "¡Genial!" → `ui.nextMoment()`.
 */
import { useEffect, useRef } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import type { BoxTier, ItemId, Reward } from '../../core/types';
import { Button, Hearts, Icon, confetti, cx, formatNumber, type IconName, type Tone } from '../kit';
import { useApp, useThumb, useUi } from '../app/context';
import type { Moment } from '../app/uiState';
import { Lumi } from './Lumi';
import './moments.css';

const BOX_ICON: Record<BoxTier, IconName> = { small: 'boxSmall', medium: 'boxMedium', big: 'boxBig' };
const BOX_NAME: Record<BoxTier, string> = { small: 'Cajita', medium: 'Caja', big: 'Cajota' };

function ItemPrize({ item, qty }: { item: ItemId; qty: number }) {
  const app = useApp();
  const url = useThumb({ kind: 'item', item, size: 128 });
  const name = app.game.data.items[item]?.name ?? '';
  return (
    <li class="m-prize m-prize--item">
      <span class="m-prize__thumb">{url ? <img src={url} alt="" /> : <Icon name="sparkle" size={30} />}</span>
      <span class="m-prize__label">{qty > 1 ? `${name} ×${qty}` : name}</span>
    </li>
  );
}

/** What the moment paid, as big friendly tokens. */
export function RewardRow({ reward }: { reward: Reward | undefined }) {
  if (!reward) return null;
  const boxes = (reward.boxes ?? []).reduce<Partial<Record<BoxTier, number>>>((m, t) => ({ ...m, [t]: (m[t] ?? 0) + 1 }), {});
  const has = reward.pearls || reward.stars || reward.xp || reward.boxes?.length || reward.items?.length;
  if (!has) return null;
  return (
    <ul class="m-prizes" aria-label="Premios">
      {(Object.keys(boxes) as BoxTier[]).map(t => (
        <li key={t} class="m-prize">
          <span class="m-prize__icon tone-lilac"><Icon name={BOX_ICON[t]} size={40} /></span>
          <span class="m-prize__label">{boxes[t]! > 1 ? `${boxes[t]} ${BOX_NAME[t]}s` : BOX_NAME[t]}</span>
        </li>
      ))}
      {reward.items?.map(g => <ItemPrize key={g.item} item={g.item} qty={g.qty} />)}
      {reward.pearls ? (
        <li class="m-prize"><span class="m-prize__icon tone-paper"><Icon name="pearl" size={38} /></span><span class="m-prize__label">+{formatNumber(reward.pearls)}</span></li>
      ) : null}
      {reward.stars ? (
        <li class="m-prize"><span class="m-prize__icon tone-honey"><Icon name="star" size={38} /></span><span class="m-prize__label">+{formatNumber(reward.stars)}</span></li>
      ) : null}
      {reward.xp && !reward.pearls && !reward.stars ? (
        <li class="m-prize"><span class="m-prize__icon tone-lilac"><Icon name="xp" size={38} /></span><span class="m-prize__label">+{formatNumber(reward.xp)}</span></li>
      ) : null}
    </ul>
  );
}

function NpcArt({ npc }: { npc: string }) {
  const url = useThumb({ kind: 'npc', npc, size: 256 });
  return <span class="m-art__portrait">{url ? <img src={url} alt="" /> : <Icon name="heart" size={64} />}</span>;
}

function PieceThumb({ item }: { item: ItemId }) {
  const url = useThumb({ kind: 'item', item, size: 160 });
  return <span class="m-piece">{url ? <img src={url} alt="" /> : <Icon name="sparkle" size={30} />}</span>;
}

interface View {
  eyebrow: string;
  title: string;
  text?: string;
  tone: Tone;
  art: preact.ComponentChildren;
  reward?: Reward;
  extra?: preact.ComponentChildren;
  /** Optional second action. */
  go?: { label: string; icon: IconName; run: () => void };
  ok?: string;
}

function medal(icon: IconName, tone: Tone, label?: string) {
  return (
    <span class={cx('m-art__medal', `tone-${tone}`)}>
      <Icon name={icon} size={76} />
      {label && <span class="m-art__num">{label}</span>}
    </span>
  );
}

function useView(m: Moment): View {
  const app = useApp();
  const { data } = app.game;
  const e = m.event;
  const after = (fn: () => void) => () => { app.ui.nextMoment(); fn(); };
  switch (e.type) {
    case 'level_up':
      return {
        eyebrow: '¡Subiste de nivel!', title: `¡Nivel ${e.level}!`, tone: 'lilac',
        text: 'En la Boutique hay cosas nuevas para ti.',
        art: <span class="m-art__level"><span class="m-art__levelword">Nivel</span><span class="m-art__levelnum">{e.level}</span></span>,
        reward: e.reward,
      };
    case 'day_complete':
      return { eyebrow: 'Mi día', title: '¡Día completo!', text: 'Hiciste todo lo de hoy. ¡Bien hecho!', tone: 'honey', art: medal('trophy', 'honey'), reward: e.reward };
    case 'island_unlocked': {
      const isl = data.islands.find(i => i.id === e.island);
      return {
        eyebrow: '¡Isla nueva!', title: isl?.name ?? 'Una isla nueva', text: isl?.tagline, tone: 'sky',
        art: (
          <span class="m-art__island" style={{ '--isl': isl?.accent ?? 'var(--c-aqua)' } as Record<string, string>}>
            <span class="m-art__islandsea" />
            <span class="m-art__islandland" />
            <span class="m-art__balloon"><Icon name="balloon" size={64} /></span>
          </span>
        ),
        go: { label: '¡Volar ahora!', icon: 'balloon', run: after(() => app.ui.open('map', {})) },
        ok: 'Luego',
      };
    }
    case 'collection_complete': {
      const col = data.collections.find(c => c.id === e.collection);
      return {
        eyebrow: '¡Colección completa!', title: col?.name ?? 'Colección', text: 'Tu premio te espera en el Álbum.', tone: 'berry',
        art: col ? <span class="m-art__pieces">{col.pieces.slice(0, 4).map(p => <PieceThumb key={p} item={p} />)}</span> : medal('trophy', 'berry'),
        go: { label: 'Ir al Álbum', icon: 'book', run: after(() => app.ui.open('album', { tab: 'collections' })) },
      };
    }
    case 'friend_level': {
      const npc = data.npcs[e.npc];
      const name = npc?.name ?? 'Tu amistad';
      return {
        eyebrow: 'Amistad', title: '¡Su amistad creció!', tone: 'berry',
        text: `${name} ya tiene ${e.level} ${e.level === 1 ? 'corazón' : 'corazones'} contigo.`,
        art: <span class="m-art__friend"><NpcArt npc={e.npc} /></span>,
        extra: <Hearts value={e.level} size={34} label={`Amistad con ${name}`} class="m-hearts" />,
      };
    }
    case 'streak':
      return {
        eyebrow: 'Racha', title: `¡${e.days} días seguidos!`, text: 'Cada día cuenta. ¡Sigue así!', tone: 'peach',
        art: medal('streak', 'peach', String(e.days)),
      };
    case 'team_goal': {
      const ms = CONFIG.team.milestones.find(t => t.id === e.milestone);
      return {
        eyebrow: 'Faro de Estrellas', title: '¡Lo lograron juntos!', tone: 'honey',
        text: ms ? `Entre todos juntaron ${formatNumber(ms.stars)} estrellas.` : 'El Faro brilla más que nunca.',
        art: medal('lighthouse', 'honey'), reward: e.reward,
      };
    }
  }
}

function MomentCard({ m }: { m: Moment }) {
  const app = useApp();
  const v = useView(m);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      confetti({ origin: card.current ?? undefined, count: 70 });
    }, 180);
    return () => clearTimeout(t);
  }, [m.key]);

  return (
    <div class="m-host" role="dialog" aria-modal="true" aria-labelledby={`m-t-${m.key}`}>
      <div class="m-scrim" />
      <div class={cx('m-card', `tone-${v.tone}`)} ref={card} key={m.key}>
        <Lumi mood="cheer" size={78} glow class="m-card__lumi" />
        <span class="m-card__eyebrow u-washi">{v.eyebrow}</span>
        <div class="m-art">
          <span class="m-art__rays" aria-hidden="true" />
          {v.art}
        </div>
        <h2 class="m-card__title" id={`m-t-${m.key}`}>{v.title}</h2>
        {v.extra}
        {v.text && <p class="m-card__text">{v.text}</p>}
        <RewardRow reward={v.reward} />
        <div class="m-card__actions">
          {v.go && <Button variant="primary" size="lg" icon={v.go.icon} onClick={v.go.run} block>{v.go.label}</Button>}
          <Button variant={v.go ? 'secondary' : 'primary'} size="lg" icon={v.go ? undefined : 'sparkle'} block class="m-card__ok"
            onClick={() => app.ui.nextMoment()}>
            {v.ok ?? '¡Genial!'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function MomentHost() {
  const moment = useUi(s => s.moments[0] ?? null);
  if (!moment) return null;
  return <MomentCard key={moment.key} m={moment} />;
}
