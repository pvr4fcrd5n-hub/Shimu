/** The chat is over: its stamp falls on the friend's page of the passport, what was won, and where to go now. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ChatInfo, ChatResult } from '../../../core/chats';
import { chats as chatsOf } from '../../../core/selectors';
import type { ChatDef } from '../../../data/schema';
import { useApp, useProfileId, useSave } from '../../app/context';
import { Button, Icon, confetti, cx, prefersReducedMotion } from '../../kit';
import { ThingTile } from '../bag/things';
import { Got, Ribbon, useCover } from '../cuarzo/parts';
import { StampFall } from '../passport/Stamp';
import { NpcPortrait } from '../shop/parts';

const LEVEL_NAME = { 1: 'Para empezar', 2: 'Libro 1', 3: 'Libro 2' } as const;

export function ChatEnd({ chat, res, onClose, onPassport, onNext }: { chat: ChatDef; res: ChatResult | null; onClose(): void; onPassport(): void; onNext(c: ChatInfo): void }) {
  const app = useApp(), pid = useProfileId(), card = useRef<HTMLDivElement>(null);
  const next = useSave((s, env) => (pid ? chatsOf(s, env, pid)?.today.find(c => !c.done && c.id !== chat.id) ?? null : null), [pid, chat.id]);
  const friend = app.game.data.npcs[chat.npc], prize = res?.prize ? app.game.data.items[res.prize] : undefined, first = !!res?.first;
  const [hit, setHit] = useState(false), [size] = useState(() => (window.innerHeight < 640 ? (prize ? 94 : 114) : window.innerWidth >= 700 ? 178 : 148));
  useCover(card, []);
  useEffect(() => { app.audio.sfx('page', { gain: 0.7 }); }, []);
  const thump = (): void => {
    setHit(true);
    app.audio.sfx('stamp');
    if (!first) return;
    window.setTimeout(() => app.audio.sfx('questDone'), 260);
    if (!prefersReducedMotion() && (res?.gold || prize)) confetti({ count: prize ? 120 : 60 });
  };
  return (
    <div ref={card} class={cx('cz-card cz-end s-chat__card-end', prize && 'has-prize')} role="dialog" aria-label="Fin de la plática">
      <Ribbon tone={res?.gold ? 'gold' : 'sky'}>{first ? (res?.gold ? '¡Sello dorado!' : '¡Sello nuevo!') : res?.goldNow ? '¡Ahora es dorado!' : '¡Qué buena plática!'}</Ribbon>
      <div class={cx('s-chat__page', hit && 'is-hit')}>
        <div class="s-chat__owner"><NpcPortrait npc={chat.npc} size={size > 130 ? 78 : 62} /><b>{friend?.name}</b><small>{LEVEL_NAME[chat.level]}</small></div>
        <span class="s-chat__stamp" style={{ '--size': `${size}px` }}><StampFall chat={{ id: chat.id, npc: chat.npc, level: chat.level, gold: !!res?.gold }} size={size} wait={520} onHit={thump} />{hit && Array.from({ length: 9 }, (_, i) => <i key={i} class="s-chat__dust" style={{ '--a': `${i * 40}deg` }} />)}</span>
        <p class="s-chat__title">{chat.title}</p>
      </div>
      <div class="s-chat__gains"><div class="s-chat__won">
        <Got reward={res?.reward ?? null} />
        {!!res?.reward?.friendship && <div class="cz-got"><span><Icon name="heart" size={26} />+{res.reward.friendship.points}</span></div>}
        {!res?.reward && <p class="cz-note">Platicar es la mejor manera de aprender.</p>}
      </div>
      {prize && <div class="s-chat__prize"><ThingTile item={prize.id} size={window.innerHeight < 640 ? 'sm' : 'md'} isNew /><span><small>Tu pasaporte te trajo</small><b>{prize.name}</b></span></div>}</div>
      <div class="cz-actions s-chat__acts">
        {next && <Button size="lg" icon="ingles" block class="s-chat__btn" onClick={() => onNext(next)}>Otra plática</Button>}
        <div><Button variant="secondary" size="lg" icon="book" class={cx(!next && 's-chat__btn')} onClick={onPassport}>Ver mi pasaporte</Button><Button variant="secondary" size="lg" onClick={onClose}>Salir</Button></div>
      </div>
    </div>
  );
}
