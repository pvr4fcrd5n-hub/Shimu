/**
 * The money of a customer: what they pay with, their purse, the till, the slate with the prices or a question with three
 * answers. Right the first time is a heart; a mistake is told with its operation (or with how much there is on the
 * plate) and put right on the spot. Tells `Aguas.tsx` when a heart is won or lost and when the money is in.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { priceLines, type AguaRound, type GlassId, type Ticket } from '../../../core/aguas';
import { AGUA_UI, billAsk, billHow, buildMiss, optionText, pesos, pesosSay, shareText } from '../../../data/aguas';
import { useApp } from '../../app/context';
import { Button, Icon, IconButton, cx, prefersReducedMotion } from '../../kit';
import { GlassArt, IceArt, PiggyArt, Rich, SliceArt, StrawArt, UmbrellaArt } from './art';
import { Money, isNote, moneyName } from './money';
import { Face, type Person, type Ref } from './serve';

const add = (a: readonly number[]): number => Math.round(a.reduce((x, y) => x + y, 0) * 2) / 2;
/** What fits on the plate: a note takes the place of a coin and a half. */
const ROOM = 12, takes = (v: number): number => (isNote(v) ? 1.7 : 1);

export interface PayProps {
  innerRef: Ref; side: boolean; who: Person; ticket: Ticket; round: AguaRound; glass: GlassId;
  /** The first answer: right or not (with the operation, for the list of the end). */
  onFirst(ok: boolean, how: string): void;
  /** The money is in: `n` coins go to the piggy bank. */
  onPaid(n: number): void;
  onSay(text: string, lang: 'es' | 'en'): void; aloud: boolean;
}
export function PayPanel(p: PayProps) {
  const { audio } = useApp(), { bill } = p.ticket, ask = billAsk(bill), lang = bill.kind === 'english' ? 'en' : 'es';
  const [done, setDone] = useState(false), timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number): void => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => { if (p.aloud) p.onSay(ask.say, lang); return () => { for (const t of timers.current) window.clearTimeout(t); }; }, []);
  const paid = (ms: number): void => { setDone(true); audio.agua('till'); later(() => p.onPaid(Math.min(8, Math.max(1, bill.paid.length > 1 ? bill.paid.length : Math.round(bill.total / 8)))), ms); };
  return (
    <div class={cx('cz-card s-agua__pay', `is-${bill.kind}`, done && 'is-done', p.side && 'is-side')} ref={p.innerRef}>
      <div class="s-agua__ask">
        <Face who={p.who} size="sm" />
        <h1 lang={lang}><Rich text={ask.text} /></h1>
        <IconButton icon="speaker" label="Oír la pregunta" tone="sky" sound={false} onClick={() => p.onSay(ask.say, lang)} />
      </div>
      {bill.kind === 'none' ? <Hop {...p} onDone={() => paid(500)} later={later} /> : bill.build ? <Build {...p} later={later} onDone={() => paid(950)} /> : <Choose {...p} later={later} onDone={ms => paid(ms)} />}
    </div>
  );
}

type Inner = PayProps & { later(fn: () => void, ms: number): void };
const Tag = ({ children, off }: { children: ComponentChildren; off?: boolean }) => <span class={cx('s-agua__price', off && 'is-off')}>{children}</span>;

// ───────────── nothing is asked: the coins hop into the piggy bank ─────────────

function Hop({ ticket, onFirst, onDone, later }: Inner & { onDone(): void }) {
  const { audio } = useApp(), coins = ticket.bill.paid, [n, setN] = useState(0);
  useEffect(() => {
    const gap = prefersReducedMotion() ? 260 : 520;
    coins.forEach((_, i) => later(() => { setN(i + 1); audio.agua('coin', 0.6); if (i === coins.length - 1) { onFirst(true, ''); later(onDone, 650); } }, 900 + i * gap));
  }, []);
  return (
    <div class="s-agua__hop">
      <div class="s-agua__plate">{coins.map((c, i) => <span key={i} class={cx(i < n && 'is-gone')}><Money value={c} scale={1.12} /></span>)}</div>
      <div class="s-agua__bank"><PiggyArt key={n} size={104} hop={n > 0} /><b aria-live="polite">{pesos(add(coins.slice(0, n)))}</b></div>
    </div>
  );
}

// ───────────── a question with three answers ─────────────

function Choose({ ticket, round, glass, side, onFirst, onDone, later }: Inner & { onDone(ms: number): void }) {
  const { audio, say } = useApp(), { bill, order } = ticket, [picked, setPicked] = useState<number | null>(null), lines = priceLines(order, round.cost), good = picked === bill.right, how = billHow(bill, lines);
  const answer = (i: number): void => {
    if (picked !== null) return;
    setPicked(i); audio.stopSay(); onFirst(i === bill.right, how);
    if (i === bill.right) { audio.sfx('correct'); if (bill.kind === 'english') say(optionText(bill, bill.options[i]!), 'en'); later(() => onDone(700), 650); } else audio.sfx('hint', { gain: 0.6 });
  };
  const drink = { ...order };
  return (
    <>
      <div class="s-agua__show">
        {bill.kind === 'count' && <div class="s-agua__plate" role="img" aria-label={bill.paid.map(moneyName).join(', ')}>{bill.paid.map((c, i) => <span key={i}><Money value={c} scale={side ? 1.12 : 1.2} /></span>)}</div>}
        {bill.kind === 'sum' && <Slate ticket={ticket} round={round} />}
        {bill.kind === 'times' && <div class="s-agua__glasses">{Array.from({ length: bill.glasses }, (_, i) => <span key={i} style={{ '--i': i }}><GlassArt glass={glass} drink={drink} parts={order.parts} size={bill.glasses > 4 ? 42 : 50} /><Tag>{pesos(bill.each)}</Tag></span>)}</div>}
        {bill.kind === 'off' && <div class="s-agua__sale"><GlassArt glass={glass} drink={drink} parts={order.parts} size={66} /><Tag>{pesos(bill.each)}</Tag><span class="s-agua__burst"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 3L60 13 73 8 78 21 92 23 90 37 99 48 89 58 93 72 79 76 75 90 61 87 50 97 39 87 25 90 21 76 7 72 11 58 1 48 10 37 8 23 22 21 27 8 40 13Z" /></svg><b>−{bill.off}%</b></span></div>}
        {bill.kind === 'english' && <div class="s-agua__facts"><span><i lang="en">It costs</i><Tag>{pesos(bill.total)}</Tag></span><span><i lang="en">I pay with</i><Money value={bill.paid[0]!} scale={1.1} /></span></div>}
      </div>
      <div class={cx('s-agua__options', picked !== null && 'is-done', bill.kind === 'english' && 'is-words')}>
        {bill.options.map((o, i) => (
          <button key={i} type="button" lang={bill.kind === 'english' ? 'en' : undefined} disabled={picked !== null} class={cx(picked !== null && i === bill.right && 'is-right', picked === i && i !== bill.right && 'is-wrong')} aria-label={bill.kind === 'english' ? undefined : pesosSay(o)} onClick={() => answer(i)}>
            <span>{optionText(bill, o)}</span>{picked !== null && i === bill.right && <Icon name="check" size={26} />}
          </button>
        ))}
      </div>
      {picked !== null && !good && <div class="s-agua__how"><p>{how}</p><Button size="md" iconRight="next" onClick={() => { if (bill.kind === 'english') audio.stopSay(); onDone(250); }}>Seguir</Button></div>}
    </>
  );
}

/** The price board of the stand, like a slate: what this glass has, and what each thing costs. */
function Slate({ ticket: { order: o }, round }: { ticket: Ticket; round: AguaRound }) {
  const c = round.cost, water = priceLines(o, c)[0]!, part = o.pours.reduce((n, p) => n + p.marks, 0);
  const lines: [ComponentChildren, string, number, number][] = [
    [<GlassArt drink={o} parts={o.parts} size={26} />, part >= o.parts ? 'vaso' : 'vaso, ' + shareText(part, o.parts, 'fraction').text, 1, water],
    ...(o.ice ? [[<IceArt size={30} />, o.ice === 1 ? 'hielo' : 'hielos', o.ice, c.ice] as [ComponentChildren, string, number, number]] : []), ...(o.slices ? [[<SliceArt size={30} />, o.slices === 1 ? 'rodaja' : 'rodajas', o.slices, c.slice] as [ComponentChildren, string, number, number]] : []),
    ...(o.straw ? [[<StrawArt size={30} />, 'popote', 1, c.straw] as [ComponentChildren, string, number, number]] : []), ...(o.umbrella ? [[<UmbrellaArt size={30} />, 'sombrillita', 1, c.umbrella] as [ComponentChildren, string, number, number]] : []),
  ];
  return <ul class={cx('s-agua__slate', lines.length > 3 && 'is-many')}>{lines.map(([art, name, n, price]) => <li key={name}>{art}<span>{n > 1 && <b>{n} </b>}{name}</span><b>{n > 1 && <small>{n} × </small>}{pesos(price)}</b></li>)}</ul>;
}

// ───────────── coins to put together: out of a purse, or out of the till ─────────────

interface Piece { id: number; v: number; /** Its place in the purse (or the drawer of the till). */ from: number }
function Build({ ticket, onFirst, onDone, later }: Inner & { onDone(): void }) {
  const { audio } = useApp(), { bill } = ticket, { target, coins, once } = bill.build!;
  const [on, setOn] = useState<Piece[]>([]), [note, setNote] = useState<{ text: string; tone: 'miss' | 'full' | 'yes' } | null>(null), first = useRef(true), seq = useRef(0), full = useRef(false);
  const root = useRef<HTMLDivElement>(null), start = useRef<Map<number, DOMRect>>(new Map()), has = add(on.map(p => p.v)), won = note?.tone === 'yes';
  // biggest first, as money is counted
  const plate = [...on].sort((a, b) => b.v - a.v || a.id - b.id);
  const slot = (i: number): HTMLElement | null => root.current?.querySelector<HTMLElement>(`[data-slot="${i}"]`) ?? null;
  // a piece that has just been put flies to its place from where the finger was
  useLayoutEffect(() => {
    if (!start.current.size || prefersReducedMotion()) { start.current.clear(); return; }
    for (const [id, r] of start.current) {
      const el = root.current?.querySelector<HTMLElement>(`[data-piece="${id}"]`), to = el?.getBoundingClientRect();
      if (el && to) el.animate([{ transform: `translate(${r.left + r.width / 2 - to.left - to.width / 2}px, ${r.top + r.height / 2 - to.top - to.height / 2}px) scale(1.05)`, zIndex: 5 }, { transform: 'translate(0, -16px) scale(1.16)', offset: 0.72 }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.3,.7,.4,1)' });
    }
    start.current.clear();
  }, [on]);
  const take = (i: number): void => {
    if (won) return;
    const v = coins[i]!;
    if (on.reduce((n, p) => n + takes(p.v), 0) + takes(v) > ROOM) { full.current = true; setNote({ text: AGUA_UI.plateFull, tone: 'full' }); audio.sfx('hint', { gain: 0.5 }); return; }
    const id = ++seq.current, r = slot(i)?.getBoundingClientRect();
    if (r) start.current.set(id, r);
    audio.agua('coin', 0.5); setNote(null); setOn([...on, { id, v, from: i }]);
  };
  const back = (piece: Piece): void => { if (won) return; audio.agua('hop', 0.4); setNote(null); setOn(on.filter(p => p.id !== piece.id)); };
  const check = (): void => {
    if (won || !on.length) return;
    const ok = has === target;
    if (first.current) { first.current = false; onFirst(ok, bill.kind === 'change' ? billHow(bill) : `Juntar ${pesos(target)}`); }
    if (!ok) { audio.sfx('hint', { gain: 0.6 }); setNote({ text: buildMiss(bill, has), tone: 'miss' }); return; }
    setNote({ text: AGUA_UI.exact, tone: 'yes' }); audio.sfx('correct'); later(onDone, 450);
  };
  const used = new Set(once ? on.map(p => p.from) : []), notes = coins.map((v, i) => ({ v, i })).filter(c => isNote(c.v)), small = coins.map((v, i) => ({ v, i })).filter(c => !isNote(c.v));
  if (once) small.sort((a, b) => b.v - a.v || a.i - b.i);
  const drawer = (list: typeof small) => list.map(({ v, i }) => <button key={i} type="button" data-slot={i} data-value={v} class={cx(isNote(v) && 'is-note', used.has(i) && 'is-out')} disabled={used.has(i) || won} aria-label={`Poner ${moneyName(v)}`} onClick={() => take(i)}><Money value={v} /></button>);
  return (
    <div class="s-agua__build" ref={root}>
      {bill.kind === 'change' && <div class="s-agua__facts"><span><i>{AGUA_UI.costs}</i><Tag>{pesos(bill.total)}</Tag></span><span><i>{AGUA_UI.pays}</i><Money value={bill.paid[0]!} scale={1.05} /></span></div>}
      <div class={cx('s-agua__plate is-build', won && 'is-right')}>
        {!on.length && <p>{AGUA_UI.plate}</p>}
        {plate.map(p => <button key={p.id} type="button" data-piece={p.id} class={cx(isNote(p.v) && 'is-note')} aria-label={`Quitar ${moneyName(p.v)}`} onClick={() => back(p)}><Money value={p.v} scale={0.92} /></button>)}
      </div>
      <p class={cx('s-agua__sum', note && `is-${note.tone}`)} key={note?.text ?? 'sum'} role="status">{note?.tone === 'yes' && <Icon name="check" size={24} />}<span><Rich text={note?.text ?? AGUA_UI.on(has)} /></span></p>
      <div class={cx(once ? 's-agua__purse' : 's-agua__till')}>
        {once && <span class="s-agua__clasp" aria-hidden="true"><i /><i /></span>}
        <div>{drawer(small)}</div>{!!notes.length && <div>{drawer(notes)}</div>}
      </div>
      <Button size="lg" block class="s-agua__charge" icon="coin" disabled={!on.length || won} sound={false} onClick={check}>{once ? AGUA_UI.charge : AGUA_UI.change}</Button>
    </div>
  );
}
