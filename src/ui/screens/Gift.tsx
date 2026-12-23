/**
 * Regalos, giving (`gift`, bare, world mode 'gift'): the player behind the wrapping table.
 *   who    for whom (only with two or more siblings to choose from)
 *   what   their wishes, then today's shops; the thing touched pops up over the open box
 *   wrap   paper, ribbon, bow and card: each touch wraps it again at once
 *   fly    paid and sent (`sendGift`, once): the controls are gone and Mimi takes it
 *   done   "¡Listo!": another one, or back
 *   rest   today's presents are all sent · full: nobody has room at their door
 * The world draws (`world.setGift`, `world.gift`); the rules are src/core/gifts.ts. Nothing is spent before "Enviar".
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { itemEnglish } from '../../data';
import { giftBow, giftPaper, giftRibbon } from '../../data/gifts';
import { gifts, type GiftRow, type GiftTarget } from '../../core/selectors';
import { drawnOutfit } from '../../core/dye';
import type { GiftWrap, ItemId, ProfileId } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave } from '../app/context';
import { Button, Chip, Icon, uiSound } from '../kit';
import { DiceButton, Shelf, ShelfFoot, Who, WrapFoot, Wrapping, type WrapTab } from './gift/give';
import { GiftPic, Line, Sheetlet, Tag, Veil, giftInsets, early, lookOf, useCalm, useFree, useStepBack, useTable } from './gift/shared';
import { NpcPortrait } from './shop/parts';

type Phase = 'who' | 'what' | 'wrap' | 'fly' | 'done' | 'rest' | 'full';

/** Longer than the whole flight on a device in good health (about 4 s). */
const FLIGHT_MS = 9000;
/** A finger still tapping "Envolver" must not send it: the button under it is another one now. */
const SETTLE_MS = 700;

const any = <T,>(list: readonly T[], not?: T): T => { const l = list.length > 1 ? list.filter(x => x !== not) : list; return l[Math.floor(Math.random() * l.length)]!; };

function GiftScreen({ props, close }: ScreenComponentProps<'gift'>) {
  const app = useApp();
  const { audio, world } = app;
  const pid = useProfileId(), me = useProfile();
  const info = useSave((s, env) => (pid ? gifts(s, env, pid) : null), [pid]);
  const { ribbons, bows, cards } = app.game.data.gifts!, papers = app.game.data.gifts!.papers.filter(p => !p.parents);
  const open = info?.siblings.filter(t => !t.full) ?? [];
  const alone = info?.siblings.length === 1;

  const first = (): { phase: Phase; to: ProfileId | null } => {
    if (!info?.left) return { phase: 'rest', to: null };
    if (!open.length) return { phase: 'full', to: null };
    const asked = open.find(t => t.card.id === (props.to ?? (alone ? open[0]!.card.id : null)));
    return asked ? { phase: 'what', to: asked.card.id } : { phase: 'who', to: null };
  };
  const start = useMemo(first, []);
  const [phase, setPhase] = useState<Phase>(start.phase);
  const [to, setTo] = useState<ProfileId | null>(start.to);
  const target = info?.siblings.find(t => t.card.id === to) ?? null;
  const rowOf = (t: GiftTarget | null, id: ItemId | null | undefined): GiftRow | null => (id && t ? [...t.wishes, ...t.today].find(r => r.item === id) ?? null : null);
  // the thing the door named, when it can be given today
  const [item, setItem] = useState<ItemId | null>(() => rowOf(open.find(t => t.card.id === start.to) ?? null, props.item)?.item ?? null);
  const [wrap, setWrap] = useState<GiftWrap>(() => ({ paper: papers[0]!.id, ribbon: ribbons[0]!.id, bow: bows[0]!.id, card: 0 }));
  /** What was touched last while wrapping: its name goes under the present. */
  const [part, setPart] = useState<{ n: number; tab: WrapTab }>({ n: 0, tab: 'paper' });
  const [sent, setSent] = useState<{ name: string; wrap: GiftWrap } | null>(null);
  const row = rowOf(target, item), wrapped = useRef(false), shownAt = useRef(0);
  const table = useTable(), calm = useCalm(phase);
  const line = phase === 'what' ? !!row : phase === 'wrap';
  const { panel, root } = useFree(phase, line);
  useEffect(() => { shownAt.current = performance.now(); }, [phase]);

  // ── the table ──
  const player = me ? { avatar: me.avatar, outfit: drawnOutfit(me, me.outfit) } : null;
  const doll = (target ?? info?.siblings[0])?.card.avatar.species ?? 'gatito';
  const lay = (thing: ItemId | null): void => { if (player) world.setGift({ side: 'wrap', player, item: thing, doll, look: lookOf(wrap), card: wrap.card }); };
  useLayoutEffect(() => { if (phase !== 'fly' && phase !== 'done') lay(item); }, [doll, JSON.stringify(player)]);

  // ── for whom ──
  const choose = calm((t: GiftTarget): void => {
    uiSound('tap'); audio.gift('card');
    setTo(t.card.id);
    const thing = rowOf(t, item ?? props.item)?.item ?? null;
    if (thing !== item) table.cue({ op: 'thing', item: thing });
    setItem(thing);
    table.cue({ op: 'cheer' });
    setPhase('what');
  });

  // ── what ──
  const pick = (r: GiftRow): void => {
    if (early(shownAt.current, 450)) return; // (the second touch on what was here before)
    uiSound('tap');
    if (r.item === item) return;
    setItem(r.item);
    table.cue({ op: 'thing', item: r.item });
  };
  const dress = (next: GiftWrap): void => { setWrap(next); wrapped.current = true; table.cue({ op: 'wrap', look: lookOf(next), card: next.card }); };
  /** The first wrapping is chosen for them, another each time; coming back from "Atrás" keeps theirs. */
  const surprise = (): GiftWrap => ({ paper: any(papers, papers.find(p => p.id === wrap.paper)).id, ribbon: any(ribbons, ribbons.find(p => p.id === wrap.ribbon)).id, bow: any(bows, bows.find(p => p.id === wrap.bow)).id, card: wrapped.current ? wrap.card : Math.floor(Math.random() * cards.length) });
  const toWrap = calm((): void => { if (!row?.canBuy) return; dress(wrapped.current ? wrap : surprise()); setPart({ n: 0, tab: 'paper' }); setPhase('wrap'); });

  // ── the wrapping ──
  const rewrap = (next: GiftWrap, tab: WrapTab): void => {
    if (early(shownAt.current, 450)) return; // (the second touch on "Envolver" chooses no paper)
    audio.gift(tab === 'card' ? 'card' : 'pick');
    dress(next);
    setPart(p => ({ n: p.n + 1, tab }));
    if (tab === 'card') app.say(cards[next.card]!, 'es'); else app.say((tab === 'paper' ? giftPaper(next.paper) : tab === 'ribbon' ? giftRibbon(next.ribbon) : giftBow(next.bow)).en, 'en');
  };
  const dice = (): void => { if (early(shownAt.current, 450)) return; audio.gift('pick'); dress(surprise()); setPart(p => ({ n: p.n + 1, tab: 'paper' })); };
  const unwrap = (): void => { table.cue({ op: 'unwrap' }); audio.stopSay(); setPhase('what'); };

  // ── off it goes ──
  const send = calm((): void => {
    if (!row || !target || phase !== 'wrap' || early(shownAt.current, SETTLE_MS)) return;
    // (an error leaves the present on the table and says why)
    if (!app.ok(app.actions.sendGift(target.card.id, { item: row.item, ...wrap }))) return;
    audio.stopSay(); audio.gift('coin');
    setSent({ name: target.card.name, wrap });
    setPhase('fly');
    table.cue({ op: 'send' });
    table.wait('gone', FLIGHT_MS, () => setPhase('done'));
  });
  const again = calm((): void => {
    wrapped.current = false;
    lay(null);
    setItem(null); setSent(null);
    if (alone) setPhase('what'); else { setTo(null); setPhase('who'); }
  });

  // it cannot be given any more (they got one meanwhile, a new day in the shops): back to choosing
  useEffect(() => {
    if (phase !== 'wrap' || row?.canBuy) return;
    unwrap();
    if (!row) { setItem(null); table.cue({ op: 'thing', item: null }); }
  }, [phase, row?.canBuy]);

  // they are not in the family any more
  useEffect(() => { if ((phase === 'what' || phase === 'wrap') && !target) setPhase('who'); }, [phase, !target]);

  useStepBack(() => {
    if (phase === 'wrap') { unwrap(); return true; }
    if (phase === 'what' && !alone && !props.to) { setPhase('who'); return true; }
    return false;
  });

  if (!me || !info) return null;
  if (!info.siblings.length) return <Nobody close={close} />;
  const now = part.tab === 'paper' ? giftPaper(wrap.paper) : part.tab === 'ribbon' ? giftRibbon(wrap.ribbon) : part.tab === 'bow' ? giftBow(wrap.bow) : null;
  const more = info.left > 0 && open.length > 0;

  return (
    <div class="gf" ref={root} data-phase={phase} data-item={item ?? ''} data-to={to ?? ''} data-wrap={`${wrap.paper}|${wrap.ribbon}|${wrap.bow}|${wrap.card}`}>
      {(phase === 'what' || phase === 'wrap') && target && <Tag card={target.card} small="Para" name={target.card.name} onClick={phase === 'what' && !alone ? () => { uiSound('tap'); setPhase('who'); } : undefined} />}
      {phase !== 'fly' && phase !== 'done' && <Chip icon="pearl" value={info.pearls} label="Perlas" hud class="gf-pearls" />}

      {phase === 'what' && row && <Line k={row.item} name={row.name} en={itemEnglish(row.item)} />}
      {phase === 'wrap' && (now ? <Line k={part.n} name={now.name} en={now.en} /> : <Line k={part.n} name={cards[wrap.card]!} say={{ text: cards[wrap.card]!, lang: 'es' }} />)}

      {phase === 'who' && <Sheetlet innerRef={panel} class="is-free" title="¿Para quién es?" onClose={close}><Who siblings={info.siblings} onPick={choose} /></Sheetlet>}
      {phase === 'what' && target && (
        <Sheetlet innerRef={panel} title="¿Qué le regalas?" onClose={close} footer={row && <ShelfFoot row={row} onWrap={toWrap} />}><Shelf target={target} item={item} onPick={pick} /></Sheetlet>
      )}
      {phase === 'wrap' && row && (
        <Sheetlet innerRef={panel} title="¡A envolver!" onClose={close} extra={<DiceButton onClick={dice} />} footer={<WrapFoot price={row.price} onBack={calm(unwrap)} onSend={send} />}><Wrapping wrap={wrap} onWrap={rewrap} /></Sheetlet>
      )}
      {phase === 'done' && sent && (
        <Sheetlet innerRef={panel} class="is-free is-done" title="¡Listo!" onClose={close}
          footer={<>{more && <Button size="lg" icon="gift" block onClick={again}>Hacer otro regalo</Button>}<Button variant={more ? 'secondary' : 'good'} size="lg" block onClick={calm(close)}>Volver</Button></>}>
          <div class="gf-gone" role="status"><span class="gf-gone__pic"><GiftPic part="present" look={lookOf(sent.wrap)} size={84} /><NpcPortrait npc="mimi" size={52} /></span><p>Mimi vuela a la casita de {sent.name}.</p></div>
        </Sheetlet>
      )}
      {(phase === 'rest' || phase === 'full') && (
        <Sheetlet innerRef={panel} class="is-free is-done" title={phase === 'rest' ? '¡Cuántos regalos!' : 'Puerta llena'} onClose={close} footer={<Button variant="good" size="lg" block onClick={close}>Volver</Button>}>
          <div class="gf-gone" role="status"><NpcPortrait npc="mimi" size={76} /><p>{phase === 'rest' ? `Hoy ya mandaste ${info.perDay} regalos. Mimi descansa sus alitas: ¡mañana mandas más!` : alone ? `${info.siblings[0]!.card.name} tiene muchos regalos por abrir. Cuando abra uno, le mandas otro.` : 'Ya hay muchos regalos por abrir en cada casita. ¡Espera un poquito!'}</p></div>
        </Sheetlet>
      )}
      <Veil />
    </div>
  );
}

/** Nobody to give to (no door leads here then). */
function Nobody({ close }: { close: () => void }) {
  const { panel, root } = useFree('none', false);
  return (
    <div class="gf" ref={root} data-phase="none">
      <Sheetlet innerRef={panel} class="is-free is-done" title="Regalos" onClose={close} footer={<Button variant="good" size="lg" block onClick={close}>Volver</Button>}>
        <div class="gf-gone"><Icon name="gift" size={64} /><p>Los regalos son para quien juega contigo. Por ahora solo juegas tú.</p></div>
      </Sheetlet>
      <Veil />
    </div>
  );
}

defineScreen({ id: 'gift', layout: 'bare', world: 'gift', insets: giftInsets, ownsRewards: true, component: GiftScreen });
