/**
 * Celebration moments (`ui.moments`), one at a time, big and joyful: level up, día completo,
 * a new island, a complete collection, a friend's new heart, a streak milestone, a team goal, a chapter
 * of El secreto del Faro (a longer card with everybody at its end).
 * "¡Genial!" → `dismissMoment(app)`.
 *
 * A moment waits for a calm screen: not while the travel curtain is up, not during Lumi's welcome,
 * not while the Zona de papás (or the title / creator / a lesson / a chat with a friend) is open,
 * and not on top of a screen that is celebrating the same reward itself
 * (`ScreenDef.ownsRewards`): there it starts a little later,
 * when the screen's own burst is over. Only the active player's moments show; a sister's wait in
 * the queue for her turn. Dots under the card say when more are waiting. Never shows a raw id.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { levelNews } from '../../core/selectors';
import type { BoxTier, ItemId, Reward } from '../../core/types';
import { Button, Hearts, Icon, confetti, cx, formatNumber, type IconName, type Tone } from '../kit';
import { IslandArt } from '../screens/map/IslandArt';
import { useApp, useSave, useThumb, useUi, type App } from '../app/context';
import { screenDef } from '../app/screens';
import type { Moment, ScreenId } from '../app/uiState';
import { Face, SPARKS, guestOf } from '../screens/story/Faces';
import { Rainbow } from '../screens/story/Rainbow';
import { wearsSpecs } from '../screens/story/ultraLook';
import { Lumi } from './Lumi';
import { useWelcomeOpen } from './util';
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

function CastFace({ npc }: { npc: string }) {
  const url = useThumb({ kind: 'npc', npc, size: 96 });
  return <span class="m-cast__npc">{url && <img src={url} alt="" />}</span>;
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
  /** The card is a little wider and taller (the end of the story). */
  big?: boolean;
  /** Its button comes this much later (ms): the finger that tapped through a scene would close the card unseen. */
  rest?: number;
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
  const after = (fn: () => void) => () => { dismissMoment(app); fn(); };
  switch (e.type) {
    case 'level_up': {
      // say only what is true for this level: a gift piece, a shop tier that opened, a casita that can grow
      const news = levelNews(e.level);
      const gift = !!e.reward.items?.length;
      const text = gift && news.shops ? '¡Un regalo especial para ti! Y hay cosas nuevas en las tiendas.'
        : gift ? '¡Un regalo especial por llegar tan lejos!'
        : news.shops && news.room ? 'Hay cosas nuevas en las tiendas. ¡Y tu casita ya puede crecer!'
        : news.shops ? 'Hay cosas nuevas en las tiendas para ti.'
        : news.room ? '¡Tu casita ya puede crecer! Pregúntale a Castor.'
        : '¡Qué bien vas! Aquí está tu premio.';
      return {
        eyebrow: '¡Subiste de nivel!', title: `¡Nivel ${e.level}!`, tone: 'lilac', text,
        art: <span class="m-art__level"><span class="m-art__levelword">Nivel</span><span class="m-art__levelnum">{e.level}</span></span>,
        reward: e.reward,
      };
    }
    case 'day_complete':
      return { eyebrow: 'Mi día', title: '¡Día completo!', text: 'Cumpliste con tu día. ¡Bien hecho!', tone: 'honey', art: medal('trophy', 'honey'), reward: e.reward };
    case 'island_unlocked': {
      const isl = data.islands.find(i => i.id === e.island);
      return {
        eyebrow: '¡Isla nueva!', title: isl?.name ?? 'Una isla nueva', text: isl?.tagline, tone: 'sky',
        art: (
          <span class="m-art__island">
            <span class="m-art__postcard"><IslandArt id={e.island} accent={isl?.accent ?? '#8fd3ee'} /></span>
            <span class="m-art__balloon"><Icon name="balloon" size={56} /></span>
          </span>
        ),
        go: { label: '¡Volar ahora!', icon: 'balloon', run: after(() => app.ui.open('map', {})) },
        ok: 'Luego',
      };
    }
    case 'collection_complete': {
      const col = data.collections.find(c => c.id === e.collection);
      return {
        eyebrow: '¡Colección completa!', title: col?.name ?? '¡Lo juntaste todo!', text: 'Tu premio te espera en el Álbum.', tone: 'berry',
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
    case 'story_chapter': {
      const story = data.campaign, c = story?.chapters[e.chapter];
      const spark = SPARKS.findIndex(s => s.id === c?.spark), who = SPARKS[spark];
      const lamp = SPARKS.map(s => !!story?.chapters.some((x, i) => i <= e.chapter && x.spark === s.id));
      if (who) {
        return {
          eyebrow: `Capítulo ${e.chapter + 1}`, title: c?.title ?? '', tone: 'lilac', text: `¡${who.name} ya está en casa!`,
          art: <span class="m-art__bow"><Rainbow lamp={lamp} fresh={spark} faces={false} /><Face who={who.id} feel="cheer" size={92} class="m-art__spark" /></span>,
          reward: e.reward, ok: '¡Qué bien!', rest: 1200,
        };
      }
      const guest = c && guestOf(c.id);
      if (guest) {
        const look = wearsSpecs(app.game.store.get().profiles[e.profile]) ? 'whole' : 'lines';
        return {
          eyebrow: `Capítulo ${e.chapter + 1}`, title: c.title, tone: 'lilac', text: `¡${guest.name} ya está en casa!`,
          art: <span class="m-art__bow"><Rainbow lamp={lamp} hidden fresh={SPARKS.length} faces={false} /><Face who={guest.id} look={look} feel="cheer" size={92} class="m-art__spark" /></span>,
          reward: e.reward, ok: '¡Qué bien!', rest: 1200,
        };
      }
      return {
        eyebrow: 'El secreto del Faro', title: '¡Caso resuelto!', tone: 'lilac', big: true,
        text: '¡Resolviste el misterio! Gracias por buscar, por escuchar y por no dejar a nadie solo.',
        art: <span class="m-art__bow is-end"><Rainbow lamp={lamp} faces={false} /><Face who="bruma" feel="happy" size={96} class="m-art__spark" /></span>,
        extra: <span class="m-cast" aria-hidden="true">{SPARKS.map(s => <Face key={s.id} who={s.id} feel="cheer" size={44} />)}{Object.keys(data.npcs).map(n => <CastFace key={n} npc={n} />)}</span>,
        reward: e.reward, ok: '¡Gracias a ti!', rest: 2400,
      };
    }
    default:
      // an event this card does not know yet: still a happy, wordless celebration (never an id)
      return { eyebrow: '¡Sorpresa!', title: '¡Bien hecho!', tone: 'honey', art: medal('sparkle', 'honey') };
  }
}

function MomentCard({ m, more }: { m: Moment; more: number }) {
  const app = useApp();
  const v = useView(m);
  const card = useRef<HTMLDivElement>(null);
  const [resting, setResting] = useState(!!v.rest);

  useEffect(() => {
    const t = setTimeout(() => {
      confetti({ origin: card.current ?? undefined, count: 70 });
    }, 180);
    const r = v.rest ? setTimeout(() => setResting(false), v.rest) : 0;
    return () => { clearTimeout(t); clearTimeout(r); };
  }, [m.key]);

  return (
    <div class="m-host" role="dialog" aria-modal="true" aria-labelledby={`m-t-${m.key}`}>
      <div class="m-scrim" />
      <div class={cx('m-card', `tone-${v.tone}`, v.big && 'is-big')} ref={card} key={m.key}>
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
        {more > 0 && (
          <p class="m-more" aria-label={more === 1 ? 'Hay una sorpresa más' : `Hay ${more} sorpresas más`}>
            <span class="m-more__dots" aria-hidden="true">
              <i class="is-on" />
              {Array.from({ length: Math.min(more, 4) }, (_, i) => <i key={i} />)}
            </span>
            {more === 1 ? '¡Hay una sorpresa más!' : `¡Hay ${more} sorpresas más!`}
          </p>
        )}
        <div class={cx('m-card__actions', resting && 'is-resting')}>
          {v.go && <Button variant="primary" size="lg" icon={v.go.icon} onClick={v.go.run} block>{v.go.label}</Button>}
          <Button variant={v.go ? 'secondary' : 'primary'} size="lg" icon={v.go ? undefined : 'sparkle'} block class="m-card__ok"
            onClick={() => dismissMoment(app)}>
            {v.ok ?? (more > 0 ? '¡Genial! Ver más' : '¡Genial!')}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** How long a moment waits when the screen on top celebrates the reward itself. */
const AFTER_SCREEN_MS = 2400;
/** Screens a celebration never covers: the grown-ups' zone and the "who plays" / creator screens. */
// (a lesson ends with its own summary and prizes: a level-up waits until the child closes it;
//  a chat with a friend is never interrupted: the new heart shows when they say goodbye;
//  a treasure hunt pays when the hole is dug, and nothing may cover the chest that comes out of it)
const HOLD_UNDER = new Set<ScreenId>(['parent', 'title', 'creator', 'lesson', 'talk', 'maps', 'race', 'scene', 'geodes', 'chimes', 'bowling', 'aguas', 'uvas', 'bee', 'chat', 'reyes']);
/** On this screen (or over it) the cards wait until it closes. */
export const holdsMoments = (stack: readonly { id: ScreenId }[]): boolean => stack.some(e => HOLD_UNDER.has(e.id));

let showing: Moment | null = null;
const showingSubs = new Set<(v: boolean) => void>();
function setShowing(m: Moment | null): void {
  if (showing === m) return;
  const was = !!showing;
  showing = m;
  if (was !== !!m) for (const fn of [...showingSubs]) fn(!!m);
}
/** True while a celebration card is on screen (back / Escape dismiss it first). */
export function isMomentShowing(): boolean { return !!showing; }
export function useMomentShowing(): boolean {
  const [v, setV] = useState(!!showing);
  useEffect(() => { setV(!!showing); showingSubs.add(setV); return () => { showingSubs.delete(setV); }; }, []);
  return v;
}
/**
 * Dismiss the card on screen. Moments of the other players stay queued (they wait for their turn),
 * so this removes exactly the one shown rather than the head of the queue.
 */
export function dismissMoment(app: App): void {
  const m = showing;
  if (!m) return;
  app.ui.set({ moments: app.ui.get().moments.filter(x => x.key !== m.key) });
}

export function MomentHost() {
  const app = useApp();
  const pid = useSave(save => save.activeProfile);
  // the first moment of the player who is playing; the sisters' moments wait for their turn
  const all = useUi(s => s.moments);
  const mine = useMemo(() => all.filter(m => !!pid && m.event.profile === pid), [all, pid]);
  const calm = useUi(s => s.curtain === null && s.worldReady && !holdsMoments(s.stack));
  const topId = useUi(s => s.stack[s.stack.length - 1]?.id ?? null);
  const welcome = useWelcomeOpen();
  const [waited, setWaited] = useState<number | null>(null);
  const head = mine[0] ?? null;

  const owns = !!topId && !!screenDef(topId)?.ownsRewards;
  useEffect(() => {
    if (!head || !owns || waited === head.key) return;
    const t = setTimeout(() => setWaited(head.key), AFTER_SCREEN_MS);
    return () => clearTimeout(t);
  }, [head?.key, owns, waited]);

  const ready = !!head && calm && !welcome && (!owns || waited === head.key);
  useEffect(() => { setShowing(ready ? head : null); }, [ready, head?.key]);
  useEffect(() => () => setShowing(null), []);
  if (!ready || !head) return null;
  return <MomentCard key={head.key} m={head} more={mine.length - 1} />;
}
