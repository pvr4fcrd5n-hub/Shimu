/**
 * Buzón (`mail`, full): Mimi hosts.
 *   top      the Cariñito for the twin: "Mandar" (opens `visitor`) or "¡Listo por hoy!".
 *   list     letters newest first (`mailbox`) as envelopes: who sent it (papás, a friend's
 *            portrait, the twin, Lumi), the title, "Nueva" when unread, a bouncing gift when there
 *            is one to take.
 *   present  a wrapped present (`wrap`, docs/GAME_DESIGN.md "Regalos") shows as it stands at the door, and is opened on
 *            its table (`present`), never here; opened, it can still be thanked for. "Regalo" beside the Cariñito gives one.
 *   letter   lined paper: from, title, body, a speaker to hear it; the gift with "Abrir regalo"
 *            (`claimLetter`, pearls fly to the chip, confetti); "Borrar" after the gift was taken
 *            (confirm first). Opening marks it read (`readLetter`).
 * Phone: the letter replaces the list (with "Volver"). Tablet: list and letter side by side.
 * `props.compose` opens the Cariñito straight away.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { carinito, mailbox, otherProfiles, present, type ProfileCard } from '../../core/selectors';
import { drawnOutfit } from '../../core/dye';
import type { Letter, ProfileId } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { AvatarFrame, Badge, Button, Chip, ConfirmDialog, EmptyState, Icon, IconButton, Panel, confetti, cx, rewardBurst, toast } from '../kit';
import { Host, NpcPortrait, RewardPills, centerOf, useOnce } from './shop/parts';
import { giverOf } from '../../core/surprise';
import { GiftPic, Seal, lookOf } from './gift/shared';
import { ThankButton } from './gift/thanks';
import { Lumi } from '../hud/Lumi';
import './Mail.css';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function when(at: number, now: number): string {
  const a = new Date(at), b = new Date(now);
  const day = (d: Date) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
  const diff = day(b) - day(a);
  if (diff <= 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  return `${a.getDate()} de ${MONTHS[a.getMonth()]}`;
}

function MailScreen({ props, close }: ScreenComponentProps<'mail'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const box = useSave(s => (pid ? mailbox(s, pid) : null), [pid]);
  const twins = useSave(s => (pid ? otherProfiles(s, pid) : []), [pid]);
  const car = useSave((s, env) => (pid ? carinito(s, env, pid) : null), [pid]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [asking, setAsking] = useState<Letter | null>(null);
  const composed = useRef(false);

  useEffect(() => {
    if (composed.current || !props.compose || !car) return;
    composed.current = true;
    const t = car.canSend ? car.targets[0] : undefined;
    if (t) app.ui.open('visitor', { profile: t.id });
  }, [props.compose, car]);

  if (!box || !profile) return null;
  const letters = box.letters;
  const open = openId ? letters.find(l => l.id === openId) ?? null : null;
  const now = app.game.clock.now();

  const read = (l: Letter): void => {
    setOpenId(l.id);
    app.audio.sfx('cardFlip');
    if (!l.read) app.actions.readLetter(l.id);
  };
  const remove = (): void => {
    const l = asking;
    setAsking(null);
    if (!l || !app.ok(app.actions.deleteLetter(l.id))) return;
    app.audio.sfx('whoosh');
    setOpenId(null);
    toast({ text: 'Carta borrada.', icon: 'trash', id: 'mail-del' });
  };

  const line = box.unread
    ? `¡Zum, zum! Tienes ${box.unread === 1 ? 'una carta nueva' : `${box.unread} cartas nuevas`}.`
    : letters.length ? '¡Hola! Aquí guardo todas tus cartas.' : '¡Zum! Todavía no llegan cartas. ¡Pronto!';

  // a present that waits comes before anything else
  const waiting = letters.filter(l => l.wrap && !l.claimed), others = letters.filter(l => !l.wrap || l.claimed);
  const list = (some: Letter[], label: string) => (
    <ul class="s-mail__list" aria-label={label}>
      {some.map((l, i) => (
        <li key={l.id} style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
          <Envelope l={l} now={now} selected={l.id === openId} onOpen={() => read(l)} />
        </li>
      ))}
    </ul>
  );

  return (
    <Panel
      title="Buzón"
      icon="mail"
      iconTone="sky"
      onClose={close}
      class={cx('s-mail', open && 'is-reading', !letters.length && 'is-empty')}
      headerExtra={<Chip icon="pearl" value={profile.wallet.pearls} label="Perlas" size="sm" fxTarget="pearl" />}
    >
      <div class="s-mail__cols">
        <div class="s-mail__side">
          <Host npc="mimi" text={line} />
          {waiting.length > 0 && list(waiting, 'Regalos por abrir')}
          {twins.map(t => <CarinitoCard key={t.id} twin={t} canSend={!!car?.canSend && car.targets.some(x => x.id === t.id)} />)}
          {others.length > 0 && list(others, 'Cartas')}
          {!letters.length && (
            <EmptyState icon="mail" title="Tu buzón está vacío" text="Mimi te avisa cuando llegue una carta." class="s-mail__empty" />
          )}
        </div>
        <div class="s-mail__main">
          {open ? (
            <Reader key={open.id} l={open} now={now} onBack={() => setOpenId(null)} onDelete={() => setAsking(open)} />
          ) : letters.length ? (
            <div class="s-mail__pick" aria-hidden="true">
              <span class="s-mail__pickArt"><Icon name="mail" size={84} /></span>
              <p>Toca una carta para leerla.</p>
            </div>
          ) : null}
        </div>
      </div>
      <ConfirmDialog
        open={!!asking}
        title="¿Borrar esta carta?"
        message="Ya no la vas a poder leer otra vez."
        icon="trash"
        iconTone="coral"
        confirmLabel="Sí, borrar"
        confirmIcon="trash"
        confirmVariant="warn"
        cancelLabel="No, guardarla"
        onConfirm={remove}
        onCancel={() => setAsking(null)}
      />
    </Panel>
  );
}

function Sender({ l, size }: { l: Letter; size: number }) {
  const { data } = useApp().game;
  const twin = useSave(s => (l.from.kind === 'twin' && l.from.id ? s.profiles[l.from.id as ProfileId] ?? null : null), [l.from.id]);
  const thumb = useThumb(twin ? { kind: 'avatar', avatar: twin.avatar, outfit: drawnOutfit(twin, twin.outfit), pose: 'bust', size: size * 2 } : null);
  // the game's own news and the pilot's letters carry only a friend's name: his face, not a parent's icon
  const friend = l.from.kind === 'npc' ? l.from.id : l.from.kind !== 'twin' && (l.from.kind !== 'parent' || l.id.startsWith('remote_novedades-')) ? data.npcList.find(n => n.name === l.from.name)?.id : undefined;
  if (friend) return <NpcPortrait npc={friend} size={size} />;
  if (l.from.kind === 'twin') return <AvatarFrame src={thumb} label={l.from.name} size={size} tone="lilac">{!thumb && <Icon name="hug" size={size * 0.5} />}</AvatarFrame>;
  // a letter signed by Lumi (the island's own news, also when it comes through the family feed) shows Lumi
  if (l.from.name === 'Lumi') return <AvatarFrame label="Lumi" size={size} tone="honey"><Lumi size={Math.round(size * 0.8)} bob={false} /></AvatarFrame>;
  const by = l.wrap ? giverOf(data, l.from) : null;
  if (by) return <Seal by={by} size={size} />;
  if (l.from.kind === 'parent') return <AvatarFrame label={l.from.name} size={size} tone="peach"><Icon name="parent" size={size * 0.55} /></AvatarFrame>;
  return <AvatarFrame label={l.from.name} size={size} tone="honey"><Icon name="star" size={size * 0.6} /></AvatarFrame>;
}

function Envelope({ l, now, selected, onOpen }: { l: Letter; now: number; selected: boolean; onOpen: () => void }) {
  const gift = !!l.gift && !l.claimed;
  const wrapped = useWrap(l);
  return (
    <button type="button" class={cx('s-mail__env', !l.read && 'is-new', selected && 'is-selected')} onClick={onOpen}>
      <Sender l={l} size={56} />
      <span class="s-mail__envText">
        <small>{l.from.name} · {when(l.sentAt, now)}</small>
        <b>{l.title}</b>
      </span>
      {gift && <span class="s-mail__envGift" aria-label="Trae regalo">{wrapped ? <GiftPic part="present" look={wrapped} size={52} /> : <Icon name="gift" size={34} />}</span>}
      {!l.read && <Badge variant="new" text="Nueva" class="s-mail__new" />}
    </button>
  );
}

/** How a present that waits is wrapped (null = any other letter, or it is open). */
function useWrap(l: Letter) {
  const pid = useProfileId();
  const p = useSave((s, env) => (pid && l.wrap && !l.claimed ? present(s, env, pid, l.id) : null), [pid, l.id, l.claimed]);
  return p ? lookOf(p.wrap) : null;
}

function Reader({ l, now, onBack, onDelete }: { l: Letter; now: number; onBack: () => void; onDelete: () => void }) {
  const app = useApp();
  const giftBox = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  const once = useOnce();
  const take = once((): void => {
    const from = centerOf(giftBox.current);
    const r = app.ok(app.actions.claimLetter(l.id));
    if (!r) return;
    app.audio.sfx('gift');
    setOpened(true);
    confetti({ origin: from, count: 70 });
    if (r.pearls && from) rewardBurst({ from, to: 'pearl', icon: 'pearl', amount: r.pearls });
    if (r.boxes?.length) toast({ text: '¡Una caja nueva en tu Mochila!', icon: 'boxSmall', tone: 'berry' });
  });
  const wrapped = useWrap(l);
  const hasGift = !!l.gift && (l.gift.pearls || l.gift.stars || l.gift.boxes?.length || l.gift.items?.length || l.gift.xp);
  return (
    <article class={cx('s-mail__letter', l.wrap && 'has-present')} aria-label={l.title}>
      <div class="s-mail__bar">
        <Button variant="secondary" size="sm" icon="back" onClick={onBack} class="s-mail__back">Volver</Button>
        <span class="s-mail__barGap" />
        <IconButton icon="speaker" label="Escuchar la carta" size="sm" onClick={() => app.say(`${l.title}. ${l.body}`)} />
        {(!l.gift || l.claimed) && <IconButton icon="trash" label="Borrar la carta" size="sm" onClick={onDelete} />}
      </div>
      <div class="s-mail__paper">
        <header class="s-mail__from">
          <Sender l={l} size={64} />
          <span><small>De</small><b>{l.from.name}</b><small>{when(l.sentAt, now)}</small></span>
        </header>
        <h3 class="s-mail__title">{l.title}</h3>
        <p class="s-mail__body">{l.body}</p>
      </div>
      {wrapped ? (
        <div class="s-mail__gift is-wrapped">
          <span class="s-mail__giftArt"><GiftPic part="present" look={wrapped} size={132} /></span>
          <Button size="lg" icon="gift" onClick={() => app.ui.open('present', { letter: l.id })} class="s-mail__take">Abrir mi regalo</Button>
        </div>
      ) : hasGift ? (
        <div ref={giftBox} class={cx('s-mail__gift', l.claimed && 'is-taken', opened && 'is-opened')}>
          <span class="s-mail__giftArt"><Icon name="gift" size={52} /></span>
          <div class="s-mail__giftText">
            <b>{l.claimed ? (opened ? '¡Es tuyo!' : 'Ya tomaste tu regalo') : '¡Trae un regalo!'}</b>
            <RewardPills reward={l.gift} />
          </div>
          {!l.claimed && <Button variant="good" size="lg" icon="gift" onClick={take} class="s-mail__take">Abrir regalo</Button>}
          {l.wrap && <ThankButton letter={l.id} />}
        </div>
      ) : null}
    </article>
  );
}

function CarinitoCard({ twin, canSend }: { twin: ProfileCard; canSend: boolean }) {
  const app = useApp();
  const thumb = useThumb({ kind: 'avatar', avatar: twin.avatar, outfit: twin.outfit, pose: 'bust', size: 128 });
  return (
    <div class={cx('s-mail__car', !canSend && 'is-sent')}>
      <AvatarFrame src={thumb} label={twin.name} size={60} tone="berry">{!thumb && <Icon name="hug" size={30} />}</AvatarFrame>
      <span class="s-mail__carText">
        <b>Cariñito para {twin.name}</b>
        <small>{canSend ? 'Mándale un abrazo y unas perlitas.' : '¡Listo por hoy! Mañana mandas otro.'}</small>
      </span>
      <span class="s-mail__carDo">
        {canSend
          ? <Button variant="primary" size="md" icon="heart" onClick={() => app.ui.open('visitor', { profile: twin.id })}>Mandar</Button>
          : <span class="s-mail__carDone"><Icon name="check" size={26} mono /></span>}
        <Button variant="secondary" size="md" icon="gift" onClick={() => app.ui.open('gift', { to: twin.id })} data-gift-to={twin.id}>Regalo</Button>
      </span>
    </div>
  );
}

defineScreen({ id: 'mail', layout: 'full', ownsRewards: true, component: MailScreen });
