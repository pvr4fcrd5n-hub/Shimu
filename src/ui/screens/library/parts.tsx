/** The pieces of the Biblioteca Mágica's screen (src/ui/screens/Library.tsx owns the rules). */
import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import type { MarkResult, StoryResult } from '../../../core/library';
import type { ShelfInfo, StoryInfo } from '../../../core/selectors';
import type { Reward } from '../../../core/types';
import type { FamilyNames } from '../../../data/stories/family';
import { joinSigns, paragraphs, plainText, splitWords, storyText, type TextSeg } from '../../../data/stories/read';
import type { StoryChapter, StoryMeta } from '../../../data/stories';
import { useApp, useThumb } from '../../app/context';
import { Button, Icon, IconButton, cx, uiSound } from '../../kit';
import { pageSize } from './chapters';
import { BOX_ICON, BOX_NAME } from '../quests/shared';
import { NpcPortrait } from '../shop/parts';

const LEVEL = { 1: 'Cortito', 2: 'Mediano', 3: 'Largo, con misterio', 4: 'Por capítulos' } as const;

/** A story's book, as the world draws it. */
export function BookPic({ cover, size, dim }: { cover: StoryMeta['cover']; size: number; dim?: boolean }) {
  const thumb = useThumb({ kind: 'book', cover, size: Math.min(320, Math.max(96, Math.ceil((size * 2) / 32) * 32)) });
  return <span class={cx('s-lib__book', dim && 'is-dim')} style={{ '--d': `${size}px` } as Record<string, string>}>{thumb && <img src={thumb} alt="" draggable={false} />}</span>;
}

/**
 * The moon of a chapter: `fill` 0 (new) … 1 (full), growing from the right as the real one does.
 * `ahead` = a chapter still to come: only its outline.
 */
export function Moon({ fill, size, ahead, class: cls }: { fill: number; size: number; ahead?: boolean; class?: string }) {
  const f = Math.min(1, Math.max(0, fill)), rx = (Math.abs(1 - 2 * f) * 9).toFixed(2);
  return (
    <svg class={cx('s-lib__moon', ahead && 'is-ahead', f >= 1 && 'is-full', cls)} width={size} height={size} viewBox="-11 -11 22 22" aria-hidden="true">
      <circle class="s-lib__moon-disc" r="9" />
      {!ahead && f > 0 && (f >= 1 ? <circle class="s-lib__moon-lit" r="9" /> : <path class="s-lib__moon-lit" d={`M0-9A9 9 0 0 1 0 9A${rx} 9 0 0 ${f < 0.5 ? 0 : 1} 0-9Z`} />)}
      {f >= 1 && <g class="s-lib__moon-spots"><circle cx="-3" cy="-2.6" r="2.1" /><circle cx="3.2" cy="2.4" r="1.6" /><circle cx="-1.6" cy="4.4" r="1.1" /></g>}
      <circle class="s-lib__moon-rim" r="9" />
    </svg>
  );
}

/** One moon per chapter: `lit` of them full, and the next one as far as it was read (`now`, 0 … 1; absent = nobody is reading). */
export function Moons({ of, lit, now, size, label }: { of: number; lit: number; now?: number; size: number; label: string }) {
  return (
    <span class="s-lib__moons" role="img" aria-label={label}>
      {Array.from({ length: of }, (_, i) => {
        const here = now !== undefined && i === lit;
        return <Moon key={i} size={size} fill={i < lit ? 1 : here ? now : 0} ahead={i > lit || (i === lit && !here)} class={here ? 'is-here' : undefined} />;
      })}
    </span>
  );
}

/** One shelf: its books standing on the board, how many were read, and its prize. */
export function Shelf({ shelf, names, onPick }: { shelf: ShelfInfo; names: FamilyNames; onPick: (s: StoryInfo) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const [told, setTold] = useState(false);
  const prize = useThumb({ kind: 'item', item: shelf.prize, size: 128 });
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const look = (): void => setMore(el.scrollWidth - el.clientWidth - el.scrollLeft > 12);
    look();
    el.addEventListener('scroll', look, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(look);
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', look); ro?.disconnect(); };
  }, [shelf.stories.length]);
  const boxes = CONFIG.library.shelfBoxes.map(b => `y una ${BOX_NAME[b] ?? 'caja'}`).join(' ');
  return (
    <section class="s-lib__shelf" data-shelf={shelf.id}>
      <header class="s-lib__shelf-head">
        <h3>{shelf.stories.some(s => s.parts > 0) && <Moon fill={0.38} size={24} />}{shelf.lang === 'en' && <NpcPortrait npc="robin" size={44} />}{shelf.name}</h3>
        <span class="s-lib__tally" aria-label={`Leíste ${shelf.read} de ${shelf.total}`}>{shelf.read}/{shelf.total}</span>
        <button type="button" class={cx('s-lib__gift', shelf.prizeWon && 'is-won')} onClick={() => { uiSound('tap'); setTold(t => !t); }} aria-expanded={told}
          aria-label={shelf.prizeWon ? `Premio ganado: ${shelf.prizeName}` : `Premio: ${shelf.prizeName}`}>
          {prize ? <img src={prize} alt="" draggable={false} /> : <Icon name="gift" size={34} />}
          {shelf.prizeWon && <span class="s-lib__gift-ok"><Icon name="check" size={14} mono /></span>}
        </button>
      </header>
      {told && <p class="s-lib__told">{shelf.prizeWon ? <>¡Leíste todo el estante! Premio ganado: <b>{shelf.prizeName}</b>.</> : <>Premio por leer los {shelf.total}: <b>{shelf.prizeName}</b> {boxes}.</>}</p>}
      <div class="s-lib__board">
        <div class="s-lib__row" ref={row}>
          {shelf.stories.map(s => (
            <button key={s.id} type="button" class={cx('s-lib__cover', s.wild && 'is-wild', s.times > 0 && 'is-read')} data-story={s.id} onClick={() => onPick(s)}
              aria-label={s.wild ? 'Un libro que anda volando' : `${storyText(s.title, names)}${s.spanish ? ` (${s.spanish})` : ''}${s.times ? ', ya lo leíste' : s.chaptersPaid ? `, leíste ${s.chaptersPaid} de ${s.parts} capítulos` : ''}`}>
              <BookPic cover={s.cover} size={118} dim={s.wild} />
              {s.wild && <span class="s-lib__q" aria-hidden="true">?</span>}
              {s.times > 0 && <span class="s-lib__stamp" aria-hidden="true"><Icon name="check" size={18} mono /></span>}
              {!s.times && s.chaptersPaid > 0 && <span class="s-lib__stamp is-moon" aria-hidden="true"><Moon fill={s.chaptersPaid / s.parts} size={24} /></span>}
              <span class="s-lib__cover-name">{s.wild ? 'Anda volando' : storyText(s.title, names)}</span>
            </button>
          ))}
        </div>
        {more && <IconButton icon="next" label="Ver más libros" class="s-lib__more" onClick={() => row.current?.scrollBy({ left: row.current.clientWidth * 0.7, behavior: 'smooth' })} />}
      </div>
    </section>
  );
}

const Pay = ({ pay, extra }: { pay: { pearls?: number; stars?: number; xp?: number }; extra?: string }) => (
  <p class="s-lib__pay">
    {pay.pearls ? <span><Icon name="pearl" size={28} />+{pay.pearls}</span> : null}
    {pay.stars ? <span><Icon name="star" size={28} />+{pay.stars}</span> : null}
    {pay.xp ? <span><Icon name="xp" size={28} />+{pay.xp}</span> : null}
    {extra && <small>{extra}</small>}
  </p>
);

/** What a story with chapters pays the first time: a little for each chapter still to finish, and the rest at the end. */
const TalePay = ({ chapter, end }: { chapter: Reward | null; end: Reward }) => (
  <p class="s-lib__pay is-tale">
    {chapter?.pearls ? <span><Icon name="pearl" size={24} />+{chapter.pearls}<small>por capítulo</small></span> : null}
    <span>
      {end.pearls ? <><Icon name="pearl" size={24} />+{end.pearls}</> : null}
      {end.stars ? <><Icon name="star" size={24} />+{end.stars}</> : null}
      <small>al final</small>
    </span>
  </p>
);

/** The book in front of the child: what it is, and reading it; or where the one that flew away may be. */
export function PickCard({ s, names, caught, near, mark, chapter, cardRef, onRead, onOther, onSeek }: {
  s: StoryInfo; names: FamilyNames; caught: boolean; near: string | null; /** Page to go on from. */ mark: number | null;
  /** The chapter that page is in (from 1), in a story with chapters. */ chapter: number; cardRef: { current: HTMLDivElement | null };
  onRead: (page: number) => void; onOther: () => void; onSeek: () => void;
}) {
  const app = useApp();
  if (s.wild) {
    return (
      <div class="s-lib__panel s-lib__card" ref={cardRef} role="dialog" aria-label="Un libro que anda volando">
        <div class="s-lib__lost"><BookPic cover={s.cover} size={104} dim /><span class="s-lib__q" aria-hidden="true">?</span></div>
        <p class="s-lib__title">¿Dónde estará este libro?</p>
        <p class="s-lib__desc">{near ? <>Hoy anda volando cerca de <b>{near}</b>. Acércate y síguelo hasta que se canse.</> : 'Todavía no aparece. Cada día se escapa uno: ¡búscalo por la isla!'}</p>
        <div class="s-lib__go">
          {near && <Button variant="primary" size="lg" icon="search" onClick={onSeek}>¡A buscarlo!</Button>}
          <Button variant="secondary" size="lg" icon="book" onClick={onOther}>Otros libros</Button>
        </div>
      </div>
    );
  }
  const again = s.times > 0, paid = Object.keys(s.pays).length === 0, tale = s.parts > 0, title = storyText(s.title, names);
  return (
    <div class={cx('s-lib__panel s-lib__card', tale && 'is-tale')} ref={cardRef} role="dialog" aria-label={title}>
      {caught && <p class="s-lib__caught"><Icon name="sparkle" size={24} />¡Lo atrapaste! Ya es de tu estante.</p>}
      <p class="s-lib__title" lang={s.lang ?? undefined}>{title}</p>
      {s.starring && <p class="s-lib__starring">{storyText(s.starring, names)}</p>}
      {/* the title in the other language */}
      {s.spanish ? (
        <button type="button" class="s-lib__en" onClick={() => { uiSound('tap'); app.say(s.spanish!, 'es'); }} aria-label={`En español: ${s.spanish}. Escuchar`}>
          <span><Icon name="speaker" size={24} mono /></span>{s.spanish}
        </button>
      ) : (
        <button type="button" class="s-lib__en" lang="en" onClick={() => { uiSound('tap'); app.say(s.english, 'en'); }} aria-label={`En inglés: ${s.english}. Escuchar`}>
          <span><Icon name="speaker" size={24} mono /></span>{s.english}
        </button>
      )}
      <p class="s-lib__meta">
        {!tale && <span class="s-lib__level" aria-hidden="true">{[1, 2, 3].map(i => <i key={i} class={cx(i <= s.level && 'is-on')} />)}</span>}
        {tale ? `${s.parts} capítulos` : LEVEL[s.level]}{again && <> · {s.times === 1 ? 'Lo leíste una vez' : `Lo leíste ${s.times} veces`}</>}
      </p>
      {tale && <Moons of={s.parts} lit={s.chaptersPaid} size={26} label={`Capítulos terminados: ${s.chaptersPaid} de ${s.parts}`} />}
      {tale && !again ? <TalePay chapter={s.chapterPays} end={s.pays} /> : paid ? <p class="s-lib__pay"><small>Hoy ya leíste este. ¡Léelo otra vez por gusto!</small></p> : <Pay pay={s.pays} />}
      <div class={cx('s-lib__go', !!mark && mark > 1 && 'is-tall')}>
        <Button variant="primary" size="lg" icon="book" onClick={() => onRead(mark ?? 1)}>{mark && mark > 1 ? (tale ? `Seguir: capítulo ${chapter}` : `Seguir en la página ${mark}`) : again ? 'Leer otra vez' : '¡Leer!'}</Button>
        {mark && mark > 1 ? <Button variant="secondary" size="lg" icon="refresh" onClick={() => onRead(1)}>Desde el principio</Button> : <Button variant="secondary" size="lg" onClick={onOther}>Otros libros</Button>}
      </div>
    </div>
  );
}

/**
 * The text of a page, paragraph by paragraph: marked words can be tapped, whispers are slanted, and the
 * word being said is lit (`saying` counts the words of the whole page, as the voice does).
 */
export function StoryText({ text, names, saying, onWord, tale, lang }: {
  text: string; names: FamilyNames; saying: number | null; onWord: (es: string, en: string) => void;
  /** The page is in English, and its marks have the Spanish. */ lang?: 'en';
  /** A story with chapters: its pages are longer. */ tale?: boolean;
}) {
  let n = 0;
  // (a dash that opens somebody's words stays with the first of them, and one that closes them with the last: U+2060 forbids the line break)
  const words = (t: string) => splitWords(t).map((w, i) => (w.word ? <span key={i} class={cx('s-lib__w', saying === n++ && 'is-now')}>{w.t}</span> : w.t.replace(/—(?=\S|$)/g, '—\u2060').replace(i ? /(^|\S)—/g : /(\S)—/g, '$1\u2060—')));
  const run = (s: TextSeg & { pre?: string; post?: string }) => (s.en
    ? (
      <span class="s-lib__stay">
        {s.pre}<button type="button" class="s-lib__mark" onClick={() => (lang === 'en' ? onWord(s.en!, s.text) : onWord(s.text, s.en!))} aria-label={lang === 'en' ? `${s.text}: escuchar y ver qué quiere decir` : `${s.text}: escuchar en inglés`}>{words(s.text)}</button>{s.post}
      </span>
    )
    : <span>{words(s.text)}</span>);
  const parts = paragraphs(text, names), long = plainText(text, names).length, step = tale ? pageSize(long, parts.length) : 0;
  return (
    <div class={cx('s-lib__text', long < 92 && 'is-short', step > 0 && `is-long${step}`)} lang={lang}>
      {parts.map((p, k) => <p key={k}>{joinSigns(p).map((s, i) => (s.soft ? <em key={i} class="s-lib__soft">{run(s)}</em> : <Fragment key={i}>{run(s)}</Fragment>))}</p>)}
    </div>
  );
}

/** On a page or a question in English: what it says in Spanish, and back. */
export const TongueTab = ({ on, onClick }: { on: boolean; onClick: () => void }) => (
  <button type="button" class={cx('s-lib__tongue', on && 'is-on')} onClick={onClick} aria-pressed={on}>
    <Icon name={on ? 'ingles' : 'hint'} size={26} />{on ? <span lang="en">In English</span> : '¿Qué dice?'}
  </button>
);

/** Over the first page of a chapter: its number and its name (a long one goes under the number). */
export const Ribbon = ({ n, title }: { n: number; title: string }) => (
  <p class={cx('s-lib__ribbon', title.length > 21 && 'is-two')}><span>Capítulo {n}</span><i> · </i>{title}</p>
);

/** A chapter is over: its moon lights up, what comes next, and going on now or another day. */
export function ChapterCard({ story, n, before, res, names, cardRef, onNext, onSave }: {
  story: { chapters?: StoryChapter[] }; /** The chapter finished, from 0. */ n: number; /** How full its moon was. */ before: number;
  res: MarkResult | null; names: FamilyNames; cardRef: { current: HTMLDivElement | null }; onNext: () => void; onSave: () => void;
}) {
  const all = story.chapters ?? [], pay = res?.reward ?? {};
  return (
    <div class="s-lib__panel s-lib__card is-chapter" ref={cardRef} role="dialog" aria-label={`Capítulo ${n + 1} terminado`}>
      <span class="s-lib__moons is-big" role="img" aria-label={`Llevas ${n + 1} de ${all.length} capítulos`}>
        {all.map((_, i) => (i === n
          ? <span key={i} class="s-lib__moon-new"><Moon fill={before} size={48} /><Moon fill={1} size={48} /><i /><i /><i /></span>
          : <Moon key={i} fill={i < n ? 1 : 0} ahead={i > n} size={34} />))}
      </span>
      <p class="s-lib__title">Capítulo {n + 1} terminado</p>
      {all[n + 1] && <p class="s-lib__desc">Sigue: <b>{storyText(all[n + 1]!.title, names)}</b></p>}
      {(pay.pearls || pay.xp) ? <Pay pay={pay} /> : null}
      <div class="s-lib__go is-tall">
        <Button variant="primary" size="lg" icon="book" onClick={onNext}>Seguir leyendo</Button>
        <Button variant="ghost" size="md" icon="moon" onClick={onSave}>Guardar y seguir otro día</Button>
      </div>
    </div>
  );
}

/** The story is over: its stamp, what was paid, and the shelf's prize when it was the last one. */
export function DoneCard({ s, names, res, shelf, cardRef, onMore, onLeave }: {
  s: StoryInfo; names: FamilyNames; res: StoryResult; shelf: ShelfInfo | null; cardRef: { current: HTMLDivElement | null }; onMore: () => void; onLeave: () => void;
}) {
  const prize = useThumb({ kind: 'item', item: res.prize ?? shelf?.prize ?? 'fu_book_lamp', size: 160 });
  const paid = !!(res.reward.pearls || res.reward.stars || res.reward.xp);
  return (
    <div class="s-lib__panel s-lib__card is-done" ref={cardRef} role="dialog" aria-label={`Terminaste: ${storyText(s.title, names)}`}>
      <div class="s-lib__done-pic"><BookPic cover={s.cover} size={112} /><span class="s-lib__seal">¡LEÍDO!</span></div>
      <div class="s-lib__done-text">
        <p class="s-lib__title">{storyText(s.title, names)}</p>
        <p class="s-lib__desc">{res.perfect ? '¡Contestaste todo a la primera!' : res.first ? '¡Terminaste un cuento nuevo!' : `Ya lo leíste ${res.times} veces.`}</p>
        {paid && <Pay pay={res.reward} />}
        {res.shelfDone && shelf && (
          <div class="s-lib__won">
            <span>{prize ? <img src={prize} alt="" draggable={false} /> : <Icon name="gift" size={40} />}</span>
            <p><b>¡Leíste todo el estante!</b> {res.prize ? `${shelf.prizeName} ` : ''}{(res.reward.boxes ?? []).map((b, i) => <em key={i}><Icon name={BOX_ICON[b] ?? 'gift'} size={24} />{BOX_NAME[b] ?? ''}</em>)}</p>
          </div>
        )}
        <div class="s-lib__go">
          <Button variant="primary" size="lg" icon="book" onClick={onMore}>Otro cuento</Button>
          <Button variant="secondary" size="lg" icon="check" onClick={onLeave}>Listo</Button>
        </div>
      </div>
    </div>
  );
}
