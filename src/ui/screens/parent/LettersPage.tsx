/**
 * Cartas y estrellas: write a letter to one child or everyone, with an optional gift of up to 100
 * pearls and/or a Cajita (`sendLetter`); give bonus stars with a short note (`grantBonusStars`,
 * 1–5 at a time, 10 per child per day: what is left today is shown). "Regalo sorpresa" (SurpriseForm.tsx) goes first from
 * December 1 to January 6, after the letter the rest of the year.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { parentOverview } from '../../../core/selectors';
import type { ProfileId } from '../../../core/types';
import { useApp, useSave } from '../../app/context';
import { Button, EmptyState, Icon, Stepper, TextField, Toggle, confetti, cx, uiSound } from '../../kit';
import { ChildAvatar, Choices, Section, TextArea, type PageIntent, notify } from './common';
import { SurpriseForm } from './SurpriseForm';
import { inSeason } from '../../../core/util/time';
import { DELIVER_LATER, playsElsewhere, reachesLater } from '../../cloud/elsewhere';

const TEMPLATES = [
  { label: 'Gracias', title: '¡Gracias por ayudar!', body: 'Hoy nos ayudaste mucho en casa. ¡Gracias! Te queremos.' },
  { label: 'Bien hecho', title: '¡Bien hecho!', body: 'Vimos todo lo que hiciste hoy. ¡Qué buen trabajo! Sigue así.' },
  { label: 'Sorpresa', title: 'Una sorpresa para ti', body: 'Esta carta trae un regalito. ¡Disfrútalo mucho!' },
  { label: 'Buenas noches', title: 'Buenas noches', body: 'Gracias por este día tan bonito. Que sueñes cosas lindas.' },
];
const PEARLS = [0, 10, 20, 50, 100];

export function LettersPage({ intent }: { intent: PageIntent }) {
  const kids = useSave((save, env) => parentOverview(save, env));
  // from Inicio → "Dar estrellas": the page opens at the stars (of that child), not at the letter
  const root = useRef<HTMLDivElement>(null);
  const first = useSave((_, env) => inSeason(env.day, CONFIG.gifts.surprise.season));
  useEffect(() => {
    if (intent.surprise) root.current?.querySelector('.s-surp')?.scrollIntoView({ block: 'start' });
    if (!intent.stars) return;
    const at = root.current?.querySelector<HTMLElement>(intent.stars === true ? '.s-parent__stars' : `[data-bonus="${intent.stars}"]`);
    at?.scrollIntoView({ block: intent.stars === true ? 'start' : 'center' });
  }, [intent.key]);
  if (!kids.length) return <EmptyState icon="mail" title="Aún no hay jugadores" text="Cuando haya jugadores podrás escribirles cartas aquí." />;
  return (
    <div class="s-parent__stack s-parent__letters" ref={root}>
      {first && <SurpriseForm />}
      <LetterForm intent={intent} />
      {!first && <SurpriseForm />}
      <Section title="Estrellas extra" icon="star" tone="honey" class="s-parent__stars">
        <p class="s-parent__muted">Para un esfuerzo especial. Hasta {CONFIG.parentBonus.maxStars} a la vez y {CONFIG.parentBonus.maxPerDay} por día. Iluminan el Faro y abren islas.</p>
        <ul class="s-parent__bonus-list">
          {kids.map(k => <BonusRow key={k.id} pid={k.id} name={k.name} left={k.bonusStarsLeft} picked={intent.stars === k.id} />)}
        </ul>
      </Section>
    </div>
  );
}

function LetterForm({ intent }: { intent: PageIntent }) {
  const app = useApp();
  const kids = useSave(save => save.order.filter(id => save.profiles[id]).map(id => ({ id, name: save.profiles[id].name, away: playsElsewhere(save, id) })));
  const [to, setTo] = useState<string>(intent.letterTo ?? (kids.length > 1 ? 'all' : kids[0]?.id ?? 'all'));
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [from, setFrom] = useState('');
  const [pearls, setPearls] = useState(0);
  const [box, setBox] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({});
  const [sent, setSent] = useState(0);

  useEffect(() => { if (intent.letterTo) setTo(intent.letterTo); }, [intent.key]);
  // the letter goes to a child (or children) who play on another device
  const awayNames = kids.filter(k => k.away && (to === 'all' || k.id === to)).map(k => k.name);
  const awayNote = awayNames.length > 0;

  const send = (): void => {
    const e: { title?: string; body?: string } = {};
    if (!title.trim()) e.title = 'Ponle un título';
    if (!body.trim()) e.body = 'Escribe unas palabras';
    setErrors(e);
    if (e.title || e.body) { uiSound('error'); return; }
    const r = app.ok(app.actions.sendLetter(to === 'all' ? 'all' : (to as ProfileId), { title: title.trim(), body: body.trim(), from: from.trim() || undefined, pearls, box }));
    if (!r) return;
    confetti({ count: 60 });
    const who = to === 'all' ? 'todos' : kids.find(k => k.id === to)?.name ?? '';
    const later = awayNote ? (to === 'all' ? ' A quien juega en otro dispositivo le llega cuando se conecte.' : ` ${reachesLater(who)}`) : '';
    notify({ text: `¡Carta enviada a ${who}! La verán en su Buzón.${later}`, icon: 'mail', tone: 'leaf' });
    setTitle(''); setBody(''); setPearls(0); setBox(false); setSent(n => n + 1);
  };

  return (
    <Section title="Escribir una carta" icon="mail" tone="berry" extra={sent > 0 ? <span class="s-parent__tag tone-leaf"><Icon name="check" size={18} />{sent === 1 ? '1 enviada' : `${sent} enviadas`}</span> : undefined}>
      {kids.length > 1 && (
        <Choices label="Para" value={to} onChange={setTo} options={[{ value: 'all', label: 'Todos', icon: 'hug' }, ...kids.map(k => ({ value: k.id, label: k.name }))]} />
      )}
      <div class="s-parent__choices">
        <span class="k-field__label">Ideas para empezar</span>
        <div class="s-parent__templates">
          {TEMPLATES.map(t => (
            <button key={t.label} type="button" class="s-parent__template" onClick={() => { uiSound('tap'); setTitle(t.title); setBody(t.body); setErrors({}); }}>
              <Icon name="sparkle" size={20} />{t.label}
            </button>
          ))}
        </div>
      </div>
      <TextField label="Título" value={title} onInput={v => { setTitle(v); setErrors(x => ({ ...x, title: undefined })); }} placeholder="¡Qué buen día!" maxLength={CONFIG.limits.letterTitleMax} error={errors.title} />
      <TextArea label="Mensaje" value={body} onInput={v => { setBody(v); setErrors(x => ({ ...x, body: undefined })); }} placeholder="Con palabras sencillas, para que puedan leerla." maxLength={CONFIG.limits.letterBodyMax} rows={4} hint={errors.body} class={cx(errors.body && 'is-error')} />
      <TextField label="Firma" value={from} onInput={setFrom} placeholder="Papás" maxLength={24} hint="Así aparece quién la manda" />
      <div class="s-parent__gift">
        <Choices<number>
          label="Regalo (opcional)"
          value={pearls}
          onChange={setPearls}
          size="sm"
          options={PEARLS.map(p => ({ value: p, label: p === 0 ? 'Sin perlas' : `${p}`, icon: p === 0 ? undefined : 'pearl' }))}
        />
        <Toggle icon="boxes" label="Una Cajita" hint="Una caja de regalo con ropa" checked={box} onChange={setBox} />
      </div>
      {awayNote && (
        <p class="s-parent__away"><Icon name="cloud" size={20} />
          {to === 'all' ? `${awayNames.join(', ')} ${awayNames.length === 1 ? 'juega' : 'juegan'} en otro dispositivo. ` : 'Juega en otro dispositivo. '}{DELIVER_LATER}
        </p>
      )}
      <Button variant="primary" size="lg" icon="mail" block onClick={send}>
        {to === 'all' && kids.length > 1 ? 'Enviar a todos' : `Enviar a ${kids.find(k => k.id === to)?.name ?? ''}`}
      </Button>
    </Section>
  );
}

function BonusRow({ pid, name, left, picked }: { pid: ProfileId; name: string; left: number; picked: boolean }) {
  const app = useApp();
  const max = Math.min(CONFIG.parentBonus.maxStars, left);
  const [n, setN] = useState(1);
  const [note, setNote] = useState('');
  const value = Math.max(1, Math.min(n, max || 1));

  const give = (): void => {
    const away = playsElsewhere(app.game.store.get(), pid);
    const r = app.ok(app.actions.grantBonusStars(pid, value, note.trim() || undefined));
    if (r === null) return;
    confetti({ count: 40 + r * 10 });
    const stars = r === 1 ? '1 estrella' : `${r} estrellas`;
    notify({ text: away ? `${stars} para ${name}. ${reachesLater(name)}` : `${name} recibió ${stars}`, icon: 'star', tone: 'honey' });
    setN(1); setNote('');
  };

  return (
    <li class={cx('s-parent__bonus', left === 0 && 'is-done', picked && 'is-picked')} data-bonus={pid}>
      <header class="s-parent__bonus-head">
        <ChildAvatar pid={pid} size={52} />
        <b>{name}</b>
        <span class={cx('s-parent__tag', left ? 'tone-honey' : 'tone-leaf')}>
          <Icon name={left ? 'star' : 'check'} size={18} />{left ? `Quedan ${left} hoy` : 'Listo por hoy'}
        </span>
      </header>
      {left === 0 ? (
        <p class="s-parent__muted">Ya recibió las {CONFIG.parentBonus.maxPerDay} estrellas extra de hoy. Mañana puedes darle más.</p>
      ) : (
        <div class="s-parent__bonus-form">
          <Stepper label="Estrellas" value={value} onChange={setN} min={1} max={max} format={x => `${x}`} />
          <TextField label="¿Por qué? (opcional)" value={note} onInput={setNote} placeholder="Por ayudar en casa" maxLength={CONFIG.limits.letterTitleMax} />
          <Button variant="primary" tone="honey" size="md" icon="star" onClick={give}>{value === 1 ? 'Dar 1 estrella' : `Dar ${value} estrellas`}</Button>
        </div>
      )}
    </li>
  );
}
