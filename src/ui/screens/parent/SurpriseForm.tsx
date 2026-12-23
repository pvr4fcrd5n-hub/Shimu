/**
 * Regalo sorpresa (docs/GAME_DESIGN.md, core/surprise.ts): a parent leaves a wrapped present at a child's door, from
 * themselves, from Santa, from the Reyes Magos… Everything but the thing itself is chosen when it opens, so on a phone it is a
 * few touches: for whom, what, from whom (which brings its paper, its day and its card), when, the paper, the card. It
 * cannot be taken back, so it is said once more in a sentence. Under it, what became of the ones they left.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { giverOfSeason, surpriseDays, surpriseShelf, surprisesSent, usualDay, type GiverId, type SentSurprise, type SurpriseRow } from '../../../core/surprise';
import type { DayKey, ItemId, ProfileId } from '../../../core/types';
import { addDays, hourOfDay } from '../../../core/util/time';
import type { GiftGiver } from '../../../data/schema';
import { useApp, useSave } from '../../app/context';
import { Button, ConfirmDialog, Icon, TextField, confetti, cx, uiSound, type IconName } from '../../kit';
import { playsElsewhere } from '../../cloud/elsewhere';
import { GiftPic } from '../gift/shared';
import { ItemPic, useOnce } from '../shop/parts';
import { Choices, Note, Section, TextArea, icon } from './common';
import { awayLine, confirmLine, doneLine, giverLabel, longDate, names, ofThem, whenLine, type Plan } from './surpriseText';
import './SurpriseForm.css';

type Group = 'wishes' | 'rides' | 'clothes' | 'furniture' | 'garden';
const GROUPS: { value: Group; label: string; icon: IconName }[] = [
  { value: 'wishes', label: 'Lo que desea', icon: 'heart' },
  { value: 'rides', label: 'Paseos', icon: 'ride' },
  { value: 'clothes', label: 'Ropa', icon: 'outfits' },
  { value: 'furniture', label: 'Muebles', icon: 'bed' },
  { value: 'garden', label: 'Jardín', icon: 'flower' },
];
/** Things shown at a time, and presents already left. */
const PAGE = 12, SENT = 6;

/** What the parent changed by hand: another giver does not touch it. */
interface Own { paper?: string; ribbon?: string; note?: string; day?: DayKey }

export function SurpriseForm() {
  const app = useApp(), once = useOnce();
  const { papers, ribbons, givers } = app.game.data.gifts!;
  const kids = useSave(save => save.order.filter(id => save.profiles[id]).map(id => ({ id, name: save.profiles[id]!.name, away: playsElsewhere(save, id) })));
  const [today, hour] = useSave((save, env) => [env.day, save.family.options.dayStartHour] as const);
  const root = useRef<HTMLDivElement>(null);

  const [picked, setTo] = useState<string>(kids[0]?.id ?? 'all');
  const to: ProfileId | 'all' = kids.some(k => k.id === picked) || (picked === 'all' && kids.length > 1) ? picked : kids[0]?.id ?? 'all';
  const shelf = useSave((save, env) => surpriseShelf(save, env, to), [to]);
  const [wanted, setGroup] = useState<Group>('wishes');
  const [shown, setShown] = useState(PAGE);
  const [item, setItem] = useState<ItemId | null>(null);
  const [giverId, setGiver] = useState<GiverId>(() => giverOfSeason(today));
  const [typed, setTyped] = useState('');
  const [own, setOwn] = useState<Own>({});
  const [other, setOther] = useState(false);
  // what the present before this one left chosen: it stays for the next one, but another giver starts from their own
  const [kept, setKept] = useState<Own>({});
  const [miss, setMiss] = useState<'item' | 'name' | 'day' | null>(null);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState('');

  // ── what is in the box ──
  const rows: Record<Group, SurpriseRow[]> = { wishes: shelf.wishes, ...shelf.groups };
  const groups = GROUPS.filter(g => rows[g.value].length).map(g => (g.value === 'wishes' && to === 'all' ? { ...g, label: 'Lo que desean' } : g));
  const group = groups.some(g => g.value === wanted) ? wanted : groups[0]?.value ?? 'rides';
  // (a child who has it already: it is no longer chosen)
  const thing = item ? Object.values(rows).flat().find(r => r.item === item) ?? null : null;
  const list = rows[group].slice(0, shown);

  // ── who, when, how ──
  const giver: GiftGiver = givers.find(g => g.id === giverId) ?? givers[0]!;
  const usual = usualDay(giver, today) ?? today, first = addDays(today, 1), last = addDays(today, CONFIG.gifts.surprise.daysAhead);
  const day = own.day !== undefined && (own.day === '' || own.day >= today) ? own.day : usual;
  const paper = own.paper ?? giver.paper, ribbon = own.ribbon ?? giver.ribbon, note = own.note ?? giver.note;
  const look = { paper, ribbon, bow: giver.bow };
  const from = ofThem(giver, typed.trim());
  const going = to === 'all' ? kids : kids.filter(k => k.id === to);
  const plan: Plan = { kids: going.map(k => k.name), away: going.filter(k => k.away).map(k => k.name), day: day && day !== today ? day : null };
  // after midnight and before the family's day starts, "today" is still yesterday for the game: "Mañana" is this very morning
  const small = hourOfDay(app.game.clock.now()) < hour;
  const special = surpriseDays(giver, today), named = [CONFIG.gifts.surprise.eve, giver.day].some(d => first.endsWith(d ?? '-'));
  const days = [
    { value: today, label: small ? 'Ahora' : 'Hoy' },
    { value: first, label: small ? 'Esta mañana' : 'Mañana', hint: named || small ? longDate(first) : undefined },
    ...special.map(d => ({ value: d, label: longDate(d) })),
    { value: 'other', label: 'Otro día', icon: 'calendar' as const },
  ];
  const byHand = other || !days.some(d => d.value === day);

  // what is new is seen from the top of the form (it is long, and the button is at its end)
  useEffect(() => { if (done) root.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [done]);
  const giveFrom = (v: GiverId): void => {
    if (v === giver.id) return;
    const next: Own = { ...own };
    for (const k of Object.keys(kept) as (keyof Own)[]) if (next[k] === kept[k]) delete next[k];
    setOwn(next); setKept({}); setGiver(v); setMiss(null); setDone('');
    if (next.day === undefined) setOther(false);
  };
  const change = (patch: Own): void => { setOwn(o => ({ ...o, ...patch })); setDone(''); };

  const ask = (): void => {
    const bad = !thing ? 'item' : giver.id === 'otro' && !typed.trim() ? 'name' : !day || day > last ? 'day' : null;
    setMiss(bad);
    if (!bad) { setAsking(true); return; }
    uiSound('error');
    root.current?.querySelector(`[data-part="${bad === 'item' ? 'what' : bad === 'name' ? 'from' : 'when'}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const leave = once((): void => {
    setAsking(false);
    if (!thing) return;
    const r = app.ok(app.actions.sendSurprise(to, { item: thing.item, giver: giver.id, name: typed, note, paper, ribbon, bow: giver.bow, ...(plan.day ? { day: plan.day } : {}) }));
    if (!r) return;
    app.audio.sfx('gift');
    confetti({ count: 80 });
    setDone(doneLine(plan));
    setItem(null); setGroup('wishes'); setShown(PAGE);
    // (the card was written for this one)
    const next: Own = { ...own, note: undefined };
    setOwn(next); setKept(next);
    // ready for the next one: the first child without a present for that day, with the same giver, day and paper
    const save = app.game.store.get(), has = (id: ProfileId): boolean => surprisesSent(save, app.game.env(), id).some(s => s.state !== 'open' && (s.day ?? null) === plan.day);
    if (to !== 'all') setTo(kids.find(k => !has(k.id))?.id ?? to);
  });

  if (!kids.length) return null;
  return (
    <div class="s-parent__stack s-surp" ref={root}>
      <Section title="Regalo sorpresa" icon="gift" tone="coral" class="s-surp__form">
        {done ? <Note icon="check" tone="leaf" class="s-surp__done"><b role="status">{done}</b></Note>
          : <p class="s-parent__muted">Aparece envuelto en la puerta de su casita, el día que ustedes digan. No cuesta perlas.</p>}

        {kids.length > 1 && (
          <Choices label="Para" value={to} onChange={v => { setTo(v); setShown(PAGE); setDone(''); }} options={[...kids.map(k => ({ value: k.id, label: k.name })), { value: 'all', label: 'Todos', icon: 'hug' as const, hint: 'Uno igual para cada quien' }]} />
        )}

        <div class="s-surp__part" data-part="what">
          <Choices label="¿Qué hay dentro?" size="sm" value={group} onChange={v => { setGroup(v); setShown(PAGE); }} options={groups} />
          {!shelf.hearts && <p class="s-parent__muted">{to === 'all' ? 'Aún no marcan deseos. En la Boutique, con el corazón, dicen lo que quieren.' : 'Aún no marca deseos. En la Boutique, con el corazón, dice lo que quiere.'}</p>}
          {miss === 'item' && <Miss>Escoge lo que va dentro.</Miss>}
          <div class="s-surp__grid" role="radiogroup" aria-label="Cosas para regalar" key={`${to}${group}`}>
            {list.map(r => (
              <button type="button" role="radio" key={r.item} aria-checked={r.item === thing?.item} class={cx('s-surp__thing', r.item === thing?.item && 'is-on')} data-item={r.item}
                onClick={() => { uiSound('tap'); setItem(r.item); setMiss(null); setDone(''); }}>
                <ItemPic item={r.item} size={78} tone={group === 'wishes' ? 'berry' : r.kind === 'ride' ? 'honey' : r.kind === 'clothes' ? 'sky' : r.kind === 'garden' ? 'leaf' : 'peach'} />
                <span lang="es">{r.name}</span>
                {r.item === thing?.item && <i class="s-surp__check" aria-hidden="true"><Icon name="check" size={20} mono /></i>}
              </button>
            ))}
          </div>
          {rows[group].length > shown && <Button variant="secondary" size="sm" icon="plus" class="s-surp__more" onClick={() => setShown(n => n + PAGE)}>Ver más</Button>}
        </div>

        <div class="s-surp__part" data-part="from">
          <Choices label="De parte de" value={giver.id} onChange={giveFrom} options={givers.map(g => ({ value: g.id, label: giverLabel(g), icon: icon(g.icon, 'gift'), tone: 'coral' }))} />
          {giver.id === 'otro' && (
            <TextField label="¿Quién lo deja?" value={typed} onInput={v => { setTyped(v); setMiss(null); }} placeholder="Tu madrina" maxLength={CONFIG.gifts.surprise.nameMax}
              hint={typed.trim() ? `Va a leer: “¡${typed.trim()} dejó un regalo en tu puerta!”` : 'Así lo va a leer en su puerta'} error={miss === 'name' ? 'Escribe de parte de quién' : undefined} />
          )}
        </div>

        <div class="s-surp__part" data-part="when">
          <Choices label="¿Cuándo aparece?" value={byHand ? 'other' : day} options={days} onChange={v => {
            setMiss(null);
            if (v === 'other') { setOther(true); change({ day: day > today ? day : first }); } else { setOther(false); change({ day: v === usual && v !== today ? undefined : v }); } // (the giver's own day is not a choice against it)
          }} />
          {byHand && (
            <label class="k-field s-surp__date"><span class="k-field__label">¿Qué día?</span>
              <span class="k-field__box"><Icon name="calendar" size={26} class="k-field__icon" />
                <input class="k-field__input" type="date" value={day} min={first} max={last} onInput={e => { const v = e.currentTarget.value; setMiss(null); change({ day: v >= first && v <= last ? v : '' }); }} /></span>
            </label>
          )}
          {day ? <p class="s-surp__when"><Icon name={plan.day ? 'calendar' : 'home'} size={24} /><span>{whenLine(plan, hour)}</span></p> : <p class={cx('s-surp__when', miss === 'day' && 'is-miss')}><Icon name="info" size={24} /><span>Escoge un día, del {longDate(first)} al {longDate(last)}.</span></p>}
          {day && awayLine(plan) && <p class="s-surp__when is-away"><Icon name="cloud" size={24} /><span>{awayLine(plan)}</span></p>}
        </div>

        <div class="s-surp__part s-surp__wrap">
          <span class="k-field__label">Papel y moño</span>
          <div class="s-surp__stage">
            <GiftPic part="present" look={look} size={140} class="s-surp__present" />
            <span class={cx('s-surp__tag', Math.max(...[...(plan.kids.length > 1 ? [] : plan.kids), ...(giver.name || typed).split(' ')].map(w => w.length)) > 8 && 'is-small')}><small>Para</small><b>{plan.kids.length > 1 ? 'Cada quien' : plan.kids[0]}</b><small>De</small><b>{giver.name || typed.trim() || '…'}</b></span>
          </div>
          <div class="s-surp__papers" role="radiogroup" aria-label="Papel">
            {[...papers].sort((a, b) => +!!b.parents - +!!a.parents).map(p => (
              <button type="button" role="radio" key={p.id} aria-checked={p.id === paper} aria-label={p.name} class={cx('s-surp__paper', p.id === paper && 'is-on')} data-paper={p.id} onClick={() => { uiSound('tap'); change({ paper: p.id }); }}>
                <GiftPic part="paper" look={{ ...look, paper: p.id }} size={54} />
              </button>
            ))}
          </div>
          <div class="s-surp__ribbons" role="radiogroup" aria-label="Listón">
            {ribbons.map(r => (
              <button type="button" role="radio" key={r.id} aria-checked={r.id === ribbon} aria-label={r.name} class={cx('s-surp__ribbon', r.id === ribbon && 'is-on')} data-ribbon={r.id} onClick={() => { uiSound('tap'); change({ ribbon: r.id }); }}>
                <i style={{ background: r.color }}>{r.id === ribbon && <Icon name="check" size={22} mono />}</i>
              </button>
            ))}
          </div>
        </div>

        <TextArea label="La tarjeta dice" value={note} onInput={v => change({ note: v })} placeholder={giver.note} maxLength={CONFIG.gifts.surprise.noteMax} rows={3} />

        <Button variant="primary" size="lg" icon="gift" block onClick={ask} class="s-surp__go">Dejar el regalo</Button>
      </Section>

      <Sent />
      <ConfirmDialog open={asking} title="¿Dejamos este regalo?" icon="gift" iconTone="coral" confirmLabel="Dejar el regalo" confirmIcon="gift" cancelLabel="Volver" onConfirm={leave} onCancel={() => setAsking(false)}
        message={<><p>{thing ? confirmLine(plan, thing.name, from) : ''}</p><p class="s-surp__once">Después ya no se puede cambiar.</p></>} />
    </div>
  );
}

const Miss = ({ children }: { children: string }) => <p class="s-surp__miss" role="alert"><Icon name="info" size={22} />{children}</p>;

/** The presents they left, each with what became of it and the thanks. */
function Sent() {
  const [shown, setShown] = useState(SENT);
  const all = useSave((save, env) => save.order.flatMap(id => surprisesSent(save, env, id).map(s => ({ s, to: save.profiles[id]!.name, sending: !!save.cloud?.outbox.some(c => c.body.t === 'letter' && c.body.letter.id === s.letterId) }))).sort((a, b) => b.s.sentAt - a.s.sentAt));
  if (!all.length) return null;
  return (
    <Section title="Regalos que dejaste" icon="heart" tone="berry" class="s-surp__sent">
      <ul>{all.slice(0, shown).map(x => <SentRow key={x.s.letterId} {...x} />)}</ul>
      {all.length > shown && <Button variant="secondary" size="sm" icon="plus" class="s-surp__more" onClick={() => setShown(n => n + SENT)}>Ver más</Button>}
    </Section>
  );
}

/** `sending`: the child's device has not taken it yet, so it is not at the door there. */
function SentRow({ s, to, sending }: { s: SentSurprise; to: string; sending: boolean }) {
  const [tone, ic, text] = s.state === 'coming' ? ['honey', 'calendar', `Llega el ${longDate(s.day!)}`] as const : s.state === 'waiting' && sending ? ['honey', 'cloud', 'Cuando se conecte'] as const : s.state === 'waiting' ? ['sky', 'home', 'En su puerta'] as const : ['leaf', 'check', 'Abierto'] as const;
  return (
    <li data-state={s.state}>
      <ItemPic item={s.item} size={60} />
      <span class="s-surp__sentText"><b>{s.name}</b><span>Para {to} · De {s.from.replace(/^Tus a/, 'sus a').replace(/^Los R/, 'los R')}</span></span>
      <span class={cx('s-parent__tag', `tone-${tone}`)}><Icon name={ic} size={18} />{text}</span>
      {s.thanks && <q>{s.thanks}</q>}
    </li>
  );
}
