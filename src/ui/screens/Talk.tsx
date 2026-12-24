/**
 * Platicar (`talk`, bare, world `dialogue`: the camera frames the player and the friend).
 *   open      `actions.talk(npc)` once: the friend's lines (first meeting, a heart beat, the fiesta,
 *             or today's chat) plus an encouraging "cheer" line; the first talk of the day sends a
 *             little heart into the Amistad meter on top.
 *   lines     kit SpeechBubble, tap to continue.
 *   choices   on the last line: Regalar · the friend's service (Tito Tiendita, Brisa Volar,
 *             Mimi Buzón, Nana Coco Premios) · the builder's "Taller" (Castor: wallpapers, floors
 *             and Ampliar mi casita) · Saludar · Adiós.
 *   Regalar   a sheet with the Mochila things a friend can get (known loves marked with a heart,
 *             the thing an Aventura asks for flagged) → `giveGift` → the friend's reaction line;
 *             loved gifts make hearts fly and the friend cheers. Already gave today → a kind line.
 *   Saludar   `world.emote('wave')` + the friend waves back + `actions.emoteNear(npc)`.
 *   En inglés a little chat in English with this friend (`chat`); it leads while they wear the "Hi!" sign.
 *   Estudiar  a teacher with an open study quest of the active player says a short inviting line and
 *             offers "Estudiar: <title>" as the first choice, which opens the lesson (`lesson`).
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { friendChat, friendInfo, inventory, npcServices, questLog, studyToday, type BagItem } from '../../core/selectors';
import type { NpcId } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave } from '../app/context';
import { Button, EmptyState, Hearts, Icon, IconButton, Sheet, SpeechBubble, confetti, cx, rewardBurst, type SpeechChoice } from '../kit';
import { GIFT_ALREADY, GIFT_DEFAULT, GIFT_EMPTY, TALK_HELLO, WAVE_BACK, talkIntro } from '../spoken';
import { NpcPortrait, ThumbTile, centerOf, npcTone, useOnce } from './shop/parts';
import { shortTitle, subjectIcon } from './lesson/shared';
import { INVITE_LINES } from './lesson/text';
import { enterLibrary } from './library/enter';
import './Talk.css';

type Choice = 'study' | 'chat' | 'gift' | 'service' | 'workshop' | 'wave' | 'bye';

const SERVICE: Record<string, { label: string; icon: 'shop' | 'balloon' | 'mail' | 'coupon' | 'potion' | 'book' | 'geode'; open: 'shop' | 'map' | 'mail' | 'premios' | 'potions' | 'library' | 'geodes' }> = {
  shop: { label: 'Tiendita', icon: 'shop', open: 'shop' },
  balloon: { label: 'Volar', icon: 'balloon', open: 'map' },
  mail: { label: 'Buzón', icon: 'mail', open: 'mail' },
  cafe: { label: 'Premios', icon: 'coupon', open: 'premios' },
  potions: { label: 'Pociones', icon: 'potion', open: 'potions' },
  library: { label: 'Cuentos', icon: 'book', open: 'library' },
  geodes: { label: 'Geodas', icon: 'geode', open: 'geodes' },
};

const GIFTABLE_OTHER = new Set(['material']);

function TalkScreen({ props, close }: ScreenComponentProps<'talk'>) {
  const app = useApp();
  const pid = useProfileId();
  const npc = props.npc as NpcId;
  const def = app.game.data.npcs[npc];
  const info = useSave((s, env) => (pid ? friendInfo(s, env, pid, npc) : null), [pid, npc]);
  const bag = useSave((s, env) => (pid ? inventory(s, env, pid) : null), [pid]);
  const asked = useSave((s, env) => {
    if (!pid) return [] as string[];
    const log = questLog(s, env, pid);
    return (log?.island ?? []).filter(q => q.status === 'open' && q.goal.type === 'deliver' && q.goal.npc === npc).map(q => (q.goal as { item: string }).item);
  }, [pid, npc]);
  // this friend is a teacher with a lesson waiting for the active player today
  const lesson = useSave((s, env) => {
    if (!pid) return null;
    const c = studyToday(s, env, pid)?.cards.find(cc => cc.npc === npc && cc.status === 'open');
    return c ? { id: c.id, title: c.title, subject: c.subject } : null;
  }, [pid, npc]);

  // a chat in English with this friend
  const chat = useSave((s, env) => { const c = pid ? friendChat(s, env, pid, npc) : null; return c ? { id: c.chat.id, sign: c.sign } : null; }, [pid, npc]);

  // the builder's workshop (Castor): wallpapers and floors, and Ampliar mi casita
  const builder = useSave((s, env) => (pid ? npcServices(s, env, pid, npc).some(x => x.id === 'styles' || x.id === 'expand') : false), [pid, npc]);

  const [queue, setQueue] = useState<string[]>([]);
  const [i, setI] = useState(0);
  const [giving, setGiving] = useState(false);
  const [beat, setBeat] = useState(0); // bumps the hearts meter
  const started = useRef(false);
  const meter = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void): void => { timers.current.push(setTimeout(fn, ms)); };
  const once = useOnce();

  const heartsFly = (amount: number, count?: number): void => {
    const from = centerOf(bubble.current?.querySelector('.k-say__card')) ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.7 };
    rewardBurst({ from, to: meter.current?.querySelector('.k-hearts') ?? meter.current ?? undefined, icon: 'heart', amount, count, onArrive: () => setBeat(b => b + 1) });
  };

  useEffect(() => {
    if (started.current || !pid) return;
    started.current = true;
    app.audio.sfx('talkOpen');
    const r = app.actions.talk(npc);
    if (!r.ok) {
      setQueue([def ? talkIntro(def.name) : '¡Hola!']);
      return;
    }
    const lines = r.value.lines.length ? r.value.lines.slice() : [TALK_HELLO];
    if (r.value.cheer) lines.push(r.value.cheer);
    if (lesson) lines.push(INVITE_LINES[app.game.env().day.length % INVITE_LINES.length]);
    setQueue(lines);
    setI(0);
    app.world.npcEmote(npc, r.value.kind === 'first' ? 'wave' : r.value.kind === 'level' ? 'cheer' : 'talk');
    const pts = r.value.reward?.friendship?.points;
    if (pts) later(900, () => heartsFly(pts, 2));
  }, [pid, npc]);

  // the friend's recorded lines, ready before they are asked for
  useEffect(() => { if (queue.length) app.audio.prepare(queue.map(l => ({ text: l, lang: 'es', who: npc }))); }, [queue]);

  const say = (line: string): void => { setQueue([line]); setI(0); };

  const giftable = useMemo(() => (bag ? [...bag.gifts, ...bag.finds, ...bag.seeds, ...bag.other.filter(o => GIFTABLE_OTHER.has(o.kind))] : []), [bag]);
  // why "Regalar" cannot be used right now (null = it can)
  const noGift: string | null = info && !info.canGift && !asked.length
    ? 'Ya le diste hoy'
    : !giftable.length ? 'Mochila vacía' : null;
  const choices = useMemo((): SpeechChoice<Choice>[] => {
    const list: SpeechChoice<Choice>[] = [];
    if (lesson) list.push({ value: 'study', label: `Estudiar: ${shortTitle(lesson.title)}`, icon: subjectIcon(lesson.subject), variant: 'good' });
    const english: SpeechChoice<Choice> | null = chat && { value: 'chat', label: 'En inglés', icon: 'ingles', variant: 'primary', class: cx('s-talk__en', chat.sign && 'is-new') };
    if (english && chat?.sign) list.push(english);
    list.push({ value: 'gift', label: 'Regalar', icon: 'gift', variant: lesson || chat?.sign ? 'secondary' : 'primary', disabled: !!noGift, hint: noGift ?? undefined });
    const svc = def?.service ? SERVICE[def.service] : undefined;
    if (svc) list.push({ value: 'service', label: svc.label, icon: svc.icon, variant: 'good' });
    if (builder) list.push({ value: 'workshop', label: 'Taller', icon: 'home', variant: 'good' });
    if (english && !chat?.sign) list.push(english);
    list.push({ value: 'wave', label: 'Saludar', icon: 'hand', variant: 'secondary' });
    list.push({ value: 'bye', label: 'Adiós', icon: 'close', variant: 'secondary' });
    return list;
  }, [def?.service, builder, noGift, lesson?.id, lesson?.title, chat?.id, chat?.sign]);

  const choose = (c: Choice): void => {
    if (c === 'study') {
      if (!lesson) return;
      app.world.npcEmote(npc, 'cheer');
      app.ui.replace('lesson', { quest: lesson.id });
      return;
    }
    if (c === 'chat') {
      if (chat) app.ui.replace('chat', { npc, id: chat.id });
      return;
    }
    if (c === 'bye') { app.world.npcEmote(npc, 'wave'); close(); return; }
    if (c === 'wave') {
      app.world.emote('wave');
      app.world.npcEmote(npc, 'wave');
      app.actions.emoteNear(npc);
      app.audio.sfx('chime');
      say(WAVE_BACK[Math.floor(Math.random() * WAVE_BACK.length)]);
      return;
    }
    if (c === 'service') {
      const svc = def?.service ? SERVICE[def.service] : undefined;
      if (svc?.open === 'library') enterLibrary(app);
      else if (svc) app.ui.open(svc.open, {});
      return;
    }
    if (c === 'workshop') { app.ui.open('workshop', {}); return; }
    setGiving(true);
  };

  /** "Regalar" was tapped while it is off: the friend says why, kindly. */
  const giftOff = (): void => {
    app.world.npcEmote(npc, 'nod');
    say(info && !info.canGift && !asked.length
      ? GIFT_ALREADY
      : GIFT_EMPTY);
  };

  const give = once((item: string): void => {
    setGiving(false);
    const r = app.ok(app.actions.giveGift(npc, item));
    if (!r) return;
    const line = r.line ?? (r.loved ? GIFT_DEFAULT.loved : GIFT_DEFAULT.liked);
    say(line);
    if (r.loved) {
      app.audio.sfx('heart');
      app.world.npcEmote(npc, 'cheer');
      later(450, () => { heartsFly(r.points, 6); confetti({ origin: meter.current ?? undefined, count: 40 }); });
    } else {
      app.audio.sfx('gift');
      app.world.npcEmote(npc, 'nod');
      if (r.points) later(450, () => heartsFly(r.points, 3));
    }
  });

  if (!def) {
    return (
      <div class="s-talk">
        <div class="s-talk__lost k-hud">
          <EmptyState icon="info" title="No encontramos a ese amigo" action={<Button onClick={close} icon="back">Volver</Button>} />
        </div>
      </div>
    );
  }

  const tone = npcTone(npc);
  const hearts = info ? info.hearts + (info.progress.max ? 0 : info.progress.pct) : 0;
  const last = i >= queue.length - 1;
  const text = queue[i] ?? '';

  return (
    <div class="s-talk">
      <div class="s-talk__top">
        <div ref={meter} class={cx('s-talk__meter k-hud', `tone-${tone}`)} key={`m${beat}`} data-beat={beat > 0 ? '' : undefined}>
          <span class="s-talk__who">
            <b>{def.name}</b>
            <small>{def.role}</small>
          </span>
          <Hearts value={hearts} size={30} label={`Amistad con ${def.name}`} />
        </div>
        <IconButton icon="close" label="Adiós" size="md" hud onClick={close} sound="close" class="s-talk__close" />
      </div>

      <div ref={bubble} class="s-talk__bottom">
        {text && (
          <SpeechBubble<Choice>
            key={`${queue.join('|')}#${i}`}
            name={def.name}
            text={text}
            tone={tone}
            avatar={<NpcPortrait npc={npc} size={84} />}
            choices={last ? choices : undefined}
            onChoice={choose}
            onDisabledChoice={giftOff}
            onNext={last ? undefined : () => setI(n => n + 1)}
            onSpeak={() => app.say(text, 'es', { who: npc })}
            class={cx('s-talk__say', last && lesson && 'has-study')}
          />
        )}
      </div>

      <GiftSheet
        open={giving}
        name={def.name}
        tone={tone}
        bag={bag}
        loves={info?.knownLoves ?? []}
        asked={asked}
        canGift={info?.canGift ?? true}
        onGive={give}
        onShop={() => { setGiving(false); app.ui.open('shop', { tab: 'buy' }); }}
        onClose={() => setGiving(false)}
      />
    </div>
  );
}

function GiftSheet({ open, name, bag, loves, asked, canGift, onGive, onShop, onClose }: {
  open: boolean; name: string; tone: string; bag: ReturnType<typeof inventory> | null; loves: string[]; asked: string[]; canGift: boolean;
  onGive: (item: string) => void; onShop: () => void; onClose: () => void;
}) {
  const items: BagItem[] = useMemo(() => {
    if (!bag) return [];
    const all = [...bag.gifts, ...bag.finds, ...bag.seeds, ...bag.other.filter(o => GIFTABLE_OTHER.has(o.kind))];
    const rank = (b: BagItem) => (asked.includes(b.item) ? 0 : loves.includes(b.item) ? 1 : b.kind === 'gift' ? 2 : 3);
    return all.sort((a, b) => rank(a) - rank(b));
  }, [bag, loves, asked]);
  const list = canGift ? items : items.filter(b => asked.includes(b.item));

  return (
    <Sheet open={open} onClose={onClose} title={`Un regalo para ${name}`} icon="gift" iconTone="berry" size="md" class="s-talk__sheet">
      <div class="s-talk__gift">
        <p class="s-talk__hint">
          <Icon name="heart" size={26} />
          {canGift ? <span>Un regalo al día. ¡Lo que más le gusta vale <b>doble</b>!</span> : <span>Hoy ya le diste un regalo, pero puedes entregarle lo que te pidieron.</span>}
        </p>
        {list.length ? (
          <div class="s-talk__grid">
            {list.map(b => (
              <div key={b.item} class="s-talk__cell">
                <ThumbTile item={b.item} count={b.qty} size="md" showLabel onClick={() => onGive(b.item)} />
                {asked.includes(b.item) ? (
                  <span class="s-talk__flag is-asked"><Icon name="flag" size={20} />¡Te lo pidió!</span>
                ) : loves.includes(b.item) ? (
                  <span class="s-talk__flag is-loved"><Icon name="heart" size={20} />Le encanta</span>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon="bag"
            title="Tu Mochila está vacía"
            text="Busca conchas, frutas y flores en la isla, o compra un pastelito con Tito."
            action={<Button variant="secondary" icon="shop" onClick={onShop}>Ir a la Tiendita</Button>}
            class="s-talk__empty"
          />
        )}
      </div>
    </Sheet>
  );
}

defineScreen({
  id: 'talk',
  layout: 'bare',
  ownsRewards: true,
  world: 'dialogue',
  insets: (w, h) => (w > h ? { top: 96, bottom: Math.round(Math.min(300, h * 0.36)) } : { top: 110, bottom: Math.round(Math.min(380, h * 0.42)) }),
  component: TalkScreen,
});
