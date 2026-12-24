/**
 * Pasaporte de inglés (`passport`, full): a little book with a page for each friend and, in it, a place for the stamp of each of
 * their three chats in English (docs/GAME_DESIGN.md). One leaf at a time on an upright screen, two on a wide one; it is turned with
 * a swipe, the arrows or the faces below. The first page is the player's: photo, stamps, who wants to talk today and what the next
 * stamps bring. Touching a place says what it is and goes to that chat, wherever the friend lives.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { chatDayKey, type ChatInfo, type ChatsInfo } from '../../core/chats';
import { dressed } from '../../core/dye';
import { chats as chatsOf, friendList, type FriendInfo } from '../../core/selectors';
import type { ItemId, NpcId, SpeciesId } from '../../core/types';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { AvatarFrame, Button, Icon, IconButton, Sheet, cx, prefersReducedMotion, uiSound } from '../kit';
import { enterChat } from './chat/enter';
import { npcTone } from './shop/parts';
import { Stamp } from './passport/Stamp';
import { ENGLISH_NAMES, IS_A, MOTIFS } from './passport/stampArt';
import './Passport.css';

const LEVELS = [{ level: 1, name: 'Para empezar' }, { level: 2, name: 'Libro 1' }, { level: 3, name: 'Libro 2' }] as const;
const SPECIES: Record<SpeciesId, readonly [a: 'a' | 'an', en: string, es: string]> = {
  gatito: ['a', 'kitten', 'gatito'], conejito: ['a', 'bunny', 'conejito'], osito: ['a', 'bear', 'osito'], zorrito: ['a', 'fox', 'zorrito'], ajolote: ['an', 'axolotl', 'ajolote'], perrito: ['a', 'puppy', 'perrito'],
  panda: ['a', 'panda', 'panda'], unicornio: ['a', 'unicorn', 'unicornio'],
};
/** A leaf that is never told that it arrived lands by itself. */
const TURN_MS = 640;

// ───────────── how big everything is ─────────────

interface Box { wide: boolean; low: boolean; pw: number; ph: number; stamp: number }
function measure(): Box {
  const w = window.innerWidth, h = window.innerHeight, wide = w > h * 1.1, low = wide && h < 520;
  // what is left between the bar above and the faces below (at the side on a phone lying down)
  const tall = h - (low ? 28 : 78 + (h < 640 ? 74 : 92)), room = wide ? (w - (low ? 236 : 200)) / 2 : w - (w >= 700 ? 120 : 34);
  const ph = Math.max(250, Math.min(tall, wide ? 860 : 960, room / (wide ? 0.6 : 0.56))), pw = Math.min(room, ph * (low ? 0.92 : 0.76));
  const head = Math.max(low ? 84 : 104, Math.min(150, ph * 0.21)), area = ph - head - 70;
  // three rows, each with its stamp and what it says side by side; lying down, three of them next to each other
  return { wide, low, pw: Math.round(pw), ph: Math.round(ph), stamp: Math.round(low ? Math.min((pw - 40) / 3, area - 50) : Math.min(pw * 0.47, area / 3 + 14, 184)) };
}
function useBox(): Box {
  const [box, set] = useState(measure);
  useEffect(() => {
    const on = (): void => set(measure());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return box;
}

// ───────────── the pages ─────────────

const Field = ({ en, es, children }: { en: string; es: string; children: ComponentChildren }) => (
  <p class="s-pass__field"><small lang="en">{en}<i lang="es"> · {es}</i></small><b>{children}</b></p>
);

/** The photo of a page, held with a bit of tape. */
const Photo = ({ src, alt, unknown }: { src?: string; alt: string; unknown?: boolean }) => (
  <span class={cx('s-pass__photo', unknown && 'is-unknown')}>{src && <img src={src} alt={unknown ? '' : alt} draggable={false} />}<i aria-hidden="true" /></span>
);

function MePage({ info, friends, onGo }: { info: ChatsInfo; friends: FriendInfo[]; onGo(c: ChatInfo): void }) {
  const app = useApp(), pid = useProfileId();
  const me = useSave(s => { const p = pid ? s.profiles[pid] : undefined; return p ? { name: p.name, avatar: p.avatar, outfit: dressed(s, p.id) } : null; }, [pid]);
  const photo = useThumb(me ? { kind: 'avatar', avatar: me.avatar, outfit: me.outfit, size: 256, pose: 'bust' } : null);
  const what = SPECIES[me?.avatar.species ?? 'gatito'], prize = info.next ? app.game.data.items[info.next.item] : undefined, waiting = info.today.filter(c => !c.done), total = info.list.length;
  const plain = (me?.name ?? '').normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 12);
  return (
    <div class="s-pass__me">
      <p class="s-pass__title" lang="en">English Passport<small lang="es">Mi pasaporte de inglés</small></p>
      <div class="s-pass__id">
        <Photo src={photo} alt={me?.name ?? ''} />
        <div>
          <Field en="Name" es="Nombre">{me?.name}</Field>
          <Field en="I am" es="Soy"><span lang="en">{what[0]} {what[1]}</span></Field>
          <Field en="Stamps" es="Sellos">{info.stamps}<span class="s-pass__of"> de {total}</span>{info.golden > 0 && <span class="s-pass__gold"><Icon name="sparkle" size={20} />{info.golden}</span>}</Field>
        </div>
      </div>
      {total > 0 && info.stamps >= total ? <p class="s-pass__full"><Icon name="trophy" size={30} />¡Pasaporte lleno! Ya platicas con toda la isla.</p>
        : info.next && prize ? <p class="s-pass__left"><b>{info.next.left === 1 ? 'Con un sello más' : `Con ${info.next.left} sellos más`}</b> te llega: {prize.name}</p> : null}
      <PrizeWay stamps={info.stamps} />
      {waiting.length > 0 && (
        <div class="s-pass__today">
          <h3><span lang="en">Hi!</span> Hoy quieren platicar</h3>
          <div>{waiting.map(c => <TodayButton key={c.id} c={c} name={friends.find(f => f.npc === c.npc)?.name ?? ''} onClick={() => onGo(c)} />)}</div>
        </div>
      )}
      {!waiting.length && info.stamps < total && (
        <div class="s-pass__rest"><Icon name={info.today.length ? 'moon' : 'ingles'} size={34} />
          {info.today.length ? <p><b>¡Ya platicaste por hoy!</b>Mañana alguien más querrá hablar contigo.</p> : <p><b>Pronto habrá más pláticas</b>Se abren con tus lecciones de inglés.</p>}
        </div>
      )}
      <p class="s-pass__mrz" aria-hidden="true">P&lt;SHIMU&lt;&lt;{plain.padEnd(14, '<')}{'<'.repeat(6)}<br />{String(info.stamps).padStart(4, '0')}STAMPS&lt;&lt;{String(info.golden).padStart(3, '0')}GOLD{'<'.repeat(9)}</p>
    </div>
  );
}
/** The way of the prizes: a dotted flight from one to the next, as far as the stamps have come. */
function PrizeWay({ stamps }: { stamps: number }) {
  const app = useApp(), prizes = Object.entries(app.game.data.chats?.prizes ?? {}).map(([n, item]) => ({ at: Number(n), item })).sort((a, b) => a.at - b.at);
  if (!prizes.length) return null;
  const leg = prizes.findIndex(p => p.at > stamps), k = leg < 0 ? prizes.length : leg, from = k ? prizes[k - 1]!.at : 0;
  // every prize stands at the middle of its column; the plane flies between the last one won and the next
  const flown = k >= prizes.length ? 1 : (k + (stamps - from) / (prizes[k]!.at - from) - 0.5) / prizes.length;
  return (
    <ol class="s-pass__way" style={{ '--n': String(prizes.length), '--flown': `${Math.max(2, Math.min(100, flown * 100))}%` } as Record<string, string>}>
      {prizes.map((p, i) => <PrizeStop key={p.item} {...p} won={i < k} next={i === k} />)}
      {k < prizes.length && <svg class="s-pass__plane" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.500 12c0-.9-.8-1.600-1.800-1.600h-4.600L9.800 3H7.600l2.600 7.400H6L4.200 8H2.600l1.100 4-1.100 4h1.600L6 13.600h4.200L7.600 21h2.200l5.300-7.400h4.600c1 0 1.800-.7 1.800-1.600z" /></svg>}
    </ol>
  );
}
function PrizeStop({ at, item, won, next }: { at: number; item: ItemId; won: boolean; next: boolean }) {
  const app = useApp(), pic = useThumb({ kind: 'item', item, size: 160 }), name = app.game.data.items[item]?.name ?? '';
  return (
    <li class={cx(won && 'is-won', next && 'is-next')} aria-label={`${at} sellos: ${name}${won ? ', ya lo tienes' : ''}`}>
      <span class="s-pass__gift">{pic && <img src={pic} alt="" draggable={false} />}{won && <i><Icon name="check" size={16} mono /></i>}</span>
      <b>{at}</b>
    </li>
  );
}
function TodayButton({ c, name, onClick }: { c: ChatInfo; name: string; onClick(): void }) {
  const pic = useThumb({ kind: 'npc', npc: c.npc, size: 192 });
  return <button type="button" class="s-pass__hi" onClick={() => { uiSound('tap'); onClick(); }}><AvatarFrame src={pic} size={52} tone={npcTone(c.npc)} /><b>{name}</b></button>;
}

interface FriendPageProps { npc: NpcId; f: FriendInfo | undefined; list: ChatInfo[]; days: Record<string, number>; box: Box; fresh?: string; onSpot(c: ChatInfo): void }
function FriendPage({ npc, f, list, days, box, fresh, onSpot }: FriendPageProps) {
  const app = useApp(), photo = useThumb({ kind: 'npc', npc, size: 192 }), island = app.game.data.islands.find(i => i.id === f?.island)?.name ?? '', what = IS_A[npc], met = !!f?.met;
  const hello = (): void => { uiSound('tap'); if (what) app.say(`Hi! I am ${ENGLISH_NAMES[npc]}. I am ${what[0]} ${what[1]}.`, 'en', { who: npc }); };
  return (
    <div class="s-pass__friend">
      <svg class="s-pass__mark" viewBox="0 0 100 100" aria-hidden="true">{MOTIFS[npc]}</svg>
      <header>
        <Photo src={photo} alt={f?.name ?? ''} unknown={!met} />
        <div>
          <h2>{met ? f!.name : '¿Quién será?'}</h2>
          {met && what && <Field en="I am" es="Soy"><span lang="en">{what[0]} {what[1]}</span></Field>}
          <Field en="I live in" es="Vivo en">{island}</Field>
        </div>
        {met && <button type="button" class="s-pass__hear" onClick={hello} aria-label={`Escuchar a ${f!.name} en inglés`}><Icon name="speaker" size={24} mono /></button>}
      </header>
      <div class="s-pass__spots">
        {LEVELS.map(({ level, name }) => {
          const c = list.find(q => q.level === level);
          return c ? <Spot key={level} c={c} place={name} day={days[c.id] ?? 0} met={met} size={box.stamp} fresh={fresh === c.id} onClick={() => onSpot(c)} /> : null;
        })}
      </div>
    </div>
  );
}

function Spot({ c, place, day, met, size, fresh, onClick }: { c: ChatInfo; place: string; day: number; met: boolean; size: number; fresh: boolean; onClick(): void }) {
  const has = c.times > 0, ready = c.open && c.near && met;
  const say = has ? `Sello de ${place}: ${c.title}` : ready ? `${place}: ${c.title}. ¡Ya puedes platicar!` : `${place}: todavía no se abre`;
  return (
    <button type="button" class={cx('s-pass__spot', `is-l${c.level}`, has ? 'has-stamp' : ready ? 'is-ready' : 'is-shut', fresh && 'is-fresh')} style={{ '--st': `${size}px` } as Record<string, string>} onClick={() => { uiSound('tap'); onClick(); }} aria-label={say}>
      {has ? <Stamp chat={c} size={size} day={day} /> : <span class="s-pass__ring">{ready ? <b lang="en">Hi!</b> : <Icon name={c.open && !c.near ? 'balloon' : 'lock'} size={30} mono />}</span>}
      <span class="s-pass__place"><b>{has || ready ? c.title : place}</b><small>{has ? (c.gold ? '¡Sello dorado!' : place) : ready ? '¡Ya pueden platicar!' : c.open && !met ? 'Alguien por conocer' : c.open ? 'Te espera en su isla' : 'Se abre con tus lecciones'}</small></span>
    </button>
  );
}

const Cover = () => (
  <div class="s-pass__cover" aria-hidden="true">
    <span lang="en">Shimu Island</span>
    <svg viewBox="0 0 120 120">
      <g fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="60" cy="62" r="33" /><ellipse cx="60" cy="62" rx="14" ry="33" /><path d="M27 62H93M32 45C48 52 72 52 88 45M32 79C48 72 72 72 88 79" /><path d="M18 84C6 74 40 42 74 26C98 15 112 20 104 34" stroke-dasharray="1 8" />
      </g>
      <path fill="currentColor" d="M103 24L112 40L104.500 38.500L99 46L97.500 38.800L89 36.500L95.500 32Z" />
      <path fill="currentColor" d="M22 22l2.600 6 6.400.6-4.900 4.200 1.500 6.300L22 35.800l-5.600 3.300 1.500-6.300-4.900-4.200 6.400-.6zM100 88l2 4.600 4.900.4-3.700 3.200 1.100 4.800-4.300-2.500-4.300 2.500 1.100-4.800-3.700-3.200 4.900-.4z" />
    </svg>
    <b lang="en">English<br />Passport</b>
  </div>
);

// ───────────── what a place says ─────────────

function SpotSheet({ c, f, day, onClose, onGo, onStudy }: { c: ChatInfo | null; f?: FriendInfo; day: number; onClose(): void; onGo(c: ChatInfo): void; onStudy(): void }) {
  const app = useApp(), last = useRef(c); if (c) last.current = c;
  const q = c ?? last.current;
  if (!q || !f) return null;
  const island = app.game.data.islands.find(i => i.id === f.island)?.name ?? '', far = f.island !== app.world.island(), has = q.times > 0, ready = q.open && q.near && f.met;
  const taught = app.game.store.get().profiles[app.game.store.get().activeProfile ?? '']?.learning.taught ?? {};
  const missing = q.open ? [] : [...new Set((app.game.data.chats?.list.find(d => d.id === q.id)?.needs ?? []).filter(n => taught[n] !== true).map(n => app.learning.lib.skill(n)?.skill.title).filter((t): t is string => !!t))];
  return (
    <Sheet open={!!c} onClose={onClose} title={has || ready ? q.title : LEVELS[q.level - 1]!.name} icon="ingles" iconTone="lilac" size="sm"
      footer={ready || has ? <Button size="lg" block icon={far ? 'balloon' : 'ingles'} onClick={() => onGo(q)}>{far ? `Volar a ${island}` : has ? 'Platicar otra vez' : '¡Platicar!'}</Button>
        : !q.open && f.met ? <Button size="lg" block icon="ingles" onClick={onStudy}>Ir a mis lecciones</Button> : <Button size="lg" block variant="secondary" onClick={onClose}>Entendido</Button>}>
      <div class="s-pass__say">
        {has && <Stamp chat={q} size={150} day={day} />}
        {has ? <p>{q.times === 1 ? `Ya platicaste una vez con ${f.name}.` : `Ya platicaste ${q.times} veces con ${f.name}.`} {q.gold ? '¡Y tu sello es dorado!' : 'Si contestas casi todo a la primera, tu sello se vuelve dorado.'}</p>
          : !f.met ? <p>Todavía no conoces a quien vive en esta página. {f.reachable ? `Está en ${island}: ¡ve a saludar!` : `Vive en ${island}.`}</p>
          : ready ? <p>{f.name} quiere platicar contigo en inglés. Al terminar te pone su sello aquí.</p>
          : q.open ? <p>{f.name} vive en {island}. Cuando puedas volar hasta allá, te espera con esta plática.</p>
          : <><p>En esta plática salen palabras de lecciones que todavía no empiezas{missing.length ? ':' : '.'}</p>{missing.length > 0 && <ul>{missing.slice(0, 3).map(t => <li key={t}><Icon name="book" size={22} />{t}</li>)}{missing.length > 3 && <li>y {missing.length - 3} más</li>}</ul>}</>}
      </div>
    </Sheet>
  );
}

// ───────────── the book ─────────────

interface Turn { from: number; to: number; dir: 1 | -1 }

function PassportScreen({ props, close }: ScreenComponentProps<'passport'>) {
  const app = useApp(), pid = useProfileId(), box = useBox();
  const info = useSave((s, env) => (pid ? chatsOf(s, env, pid) : null), [pid]);
  const friends = useSave((s, env) => (pid ? friendList(s, env, pid) : []), [pid]);
  const days = useSave(s => { const p = pid ? s.profiles[pid] : undefined, out: Record<string, number> = {}; for (const c of app.game.data.chats?.list ?? []) { const d = p?.stats[chatDayKey(c.id)]; if (d) out[c.id] = d; } return out; }, [pid]);
  const order = useMemo(() => [...new Set((app.game.data.chats?.list ?? []).map(c => c.npc))], []);
  const pages = order.length + 1, norm = (i: number): number => { const k = Math.min(pages - 1, Math.max(0, i)); return box.wide ? k - (k % 2) : k; };
  const start = props.npc ? Math.max(0, order.indexOf(props.npc) + 1) : 0;
  const [at, setAt] = useState(start), [turn, setTurn] = useState<Turn | null>(() => (prefersReducedMotion() ? null : { from: -1, to: start, dir: 1 }));
  const [spot, setSpot] = useState<ChatInfo | null>(null), [shone, setShone] = useState(false);
  const moving = useRef(turn), here = norm(at), tabs = useRef<HTMLDivElement>(null);
  moving.current = turn;

  const land = (): void => { const t = moving.current; if (!t) return; moving.current = null; setAt(t.to); setTurn(null); };
  const go = (i: number): void => {
    const to = norm(i);
    if (moving.current || to === here) return;
    app.audio.sfx('page');
    if (prefersReducedMotion()) { setAt(to); return; }
    moving.current = { from: here, to, dir: to > here ? 1 : -1 };
    setTurn(moving.current);
  };
  const step = (d: 1 | -1): void => { const to = here + d * (box.wide ? 2 : 1); if (to >= 0 && to < pages) go(to); };
  useEffect(() => { if (!turn) return; const t = window.setTimeout(land, TURN_MS + 160); return () => clearTimeout(t); }, [turn]);
  useEffect(() => { if (turn?.from === -1) app.audio.sfx('bookOpen', { gain: 0.8 }); }, []);
  useEffect(() => { if (!turn && props.stamp && !shone) { setShone(true); app.audio.sfx('stamp', { gain: 0.7 }); } }, [turn]);
  const showing = turn ? turn.to : here;
  useEffect(() => { // the face of the open page stays in sight
    const el = tabs.current, tab = el?.children[showing] as HTMLElement | undefined;
    if (el && tab) el.scrollTo({ left: tab.offsetLeft - el.clientWidth / 2 + tab.offsetWidth / 2, top: tab.offsetTop - el.clientHeight / 2 + tab.offsetHeight / 2, behavior: turn?.from === -1 || prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [showing, box.low]);
  const keys = useRef(step); keys.current = step;
  useEffect(() => {
    const on = (e: KeyboardEvent): void => { if (e.key === 'ArrowRight') keys.current(1); if (e.key === 'ArrowLeft') keys.current(-1); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  const finger = useRef<{ x: number; y: number } | null>(null);

  if (!info) return null;
  const goTo = (c: ChatInfo): void => { setSpot(null); enterChat(app, { npc: c.npc, id: c.id }, true); };
  const page = (i: number): ComponentChildren => {
    if (i < 0 || i >= pages) return <div class="s-pass__blank" />;
    if (i === 0) return <MePage info={info} friends={friends} onGo={goTo} />;
    const npc = order[i - 1]!;
    return <FriendPage npc={npc} f={friends.find(f => f.npc === npc)} list={info.list.filter(c => c.npc === npc)} days={days} box={box} fresh={shone ? props.stamp : undefined} onSpot={setSpot} />;
  };
  const sheet = (i: number, side: 'left' | 'right', still = true): JSX.Element => (
    <section class={cx('s-pass__page', `is-${side}`)} key={still ? side : undefined} aria-hidden={!still || undefined}>{page(i)}{i >= 0 && i < pages && <span class="s-pass__no" aria-hidden="true">{i + 1}</span>}</section>
  );
  // what lies still, and the two faces of the leaf that is being turned
  const t = turn, W = box.wide, fwd = t?.dir === 1;
  const left = !W ? null : !t ? here : fwd ? (t.from < 0 ? null : t.from) : t.to;
  const right = !t ? (W ? here + 1 : here) : W ? (fwd ? t.to : t.from) + 1 : fwd ? t.to : t.from;
  const front = !t ? null : t.from < 0 ? <Cover /> : sheet(W ? (fwd ? t.from : t.to) + 1 : fwd ? t.from : t.to, 'right', false);
  const back = !t ? null : W ? sheet(fwd ? t.to : t.from, 'left', false) : <div class={cx('s-pass__inside', t.from < 0 && 'is-lining')} />;
  const size = { '--pw': `${box.pw}px`, '--ph': `${box.ph}px`, '--k': String(Math.min(box.wide ? 1.3 : 1.6, Math.max(0.72, Math.min(box.ph / 600, box.pw / 350)))) } as Record<string, string>;
  return (
    <div class={cx('s-pass', W && 'is-wide', box.low && 'is-low')} style={size}>
      <h1 class="u-sr-only">Pasaporte de inglés</h1>
      <IconButton icon="close" label="Cerrar el pasaporte" sound="close" class="s-pass__x" onClick={close} />
      <span class="s-pass__toasts" data-toast-under="" aria-hidden="true" />
      <div class="s-pass__desk">
        <div class={cx('s-pass__book', t?.from === -1 && 'is-opening')} data-at={showing}
          onPointerDown={e => { finger.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={e => { const f = finger.current; finger.current = null; if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.6) step(dx < 0 ? 1 : -1); }}>
          <i class="s-pass__board" aria-hidden="true" />
          {left !== null && sheet(left, 'left')}
          {sheet(right, 'right')}
          {t && <div class={cx('s-pass__leaf', fwd ? 'is-next' : 'is-prev')} style={{ '--turn': `${TURN_MS}ms` } as Record<string, string>} onAnimationEnd={e => { if (e.target === e.currentTarget) land(); }} key={`${t.from}>${t.to}`}><div class="is-front">{front}</div><div class="is-back">{back}</div></div>}
        </div>
        <IconButton icon="back" label="Página anterior" sound={false} class="s-pass__turn is-back" disabled={showing <= 0} onClick={() => step(-1)} />
        <IconButton icon="next" label="Página siguiente" sound={false} class="s-pass__turn is-next" disabled={showing + (W ? 2 : 1) >= pages} onClick={() => step(1)} />
      </div>
      <nav class="s-pass__tabs" ref={tabs} aria-label="Páginas del pasaporte">
        <Tab on={showing === 0} label="Mi página" onClick={() => go(0)}><Icon name="ingles" size={32} /></Tab>
        {order.map((npc, i) => { const f = friends.find(q => q.npc === npc); return <FaceTab key={npc} npc={npc} f={f} mine={info.list.filter(c => c.npc === npc)} on={norm(i + 1) === showing} onClick={() => go(i + 1)} />; })}
      </nav>
      <SpotSheet c={spot} f={friends.find(f => f.npc === spot?.npc)} day={spot ? days[spot.id] ?? 0 : 0} onClose={() => setSpot(null)} onGo={goTo} onStudy={() => { setSpot(null); app.ui.replace('quests', { tab: 'study' }); }} />
    </div>
  );
}

const Tab = ({ on, label, onClick, children }: { on: boolean; label: string; onClick(): void; children: ComponentChildren }) => (
  <button type="button" class={cx('s-pass__tab', on && 'is-on')} aria-label={label} aria-current={on ? 'page' : undefined} onClick={onClick}>{children}</button>
);
function FaceTab({ npc, f, mine, on, onClick }: { npc: NpcId; f?: FriendInfo; mine: ChatInfo[]; on: boolean; onClick(): void }) {
  const pic = useThumb({ kind: 'npc', npc, size: 192 });
  return (
    <Tab on={on} label={`${f?.met ? f.name : 'Alguien por conocer'}: ${mine.filter(c => c.times).length} de ${mine.length} sellos`} onClick={onClick}>
      <span class={cx('s-pass__face', `tone-${npcTone(npc)}`, !f?.met && 'is-unknown')}>{pic && <img src={pic} alt="" draggable={false} />}</span>
      <span class="s-pass__dots">{mine.map(c => <i key={c.id} class={cx(`is-l${c.level}`, c.times > 0 && 'is-in', c.gold && 'is-gold')} />)}</span>
      {mine.some(c => c.today && !c.done) && <em class="s-pass__wants" />}
    </Tab>
  );
}

defineScreen({ id: 'passport', layout: 'full', component: PassportScreen });
