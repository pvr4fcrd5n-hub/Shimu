/** The pieces of the Biblioteca Mágica's screen (src/ui/screens/Library.tsx owns the rules). */
import { useEffect, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import type { StoryResult } from '../../../core/library';
import type { ShelfInfo, StoryInfo } from '../../../core/selectors';
import type { FamilyNames } from '../../../data/stories/family';
import { joinSigns, plainText, splitWords, textSegs } from '../../../data/stories/read';
import type { StoryMeta } from '../../../data/stories';
import { useApp, useThumb } from '../../app/context';
import { Button, Icon, IconButton, cx, uiSound } from '../../kit';
import { BOX_ICON, BOX_NAME } from '../quests/shared';

const LEVEL = { 1: 'Cortito', 2: 'Mediano', 3: 'Largo, con misterio', 4: 'Por capítulos' } as const;

/** A story's book, as the world draws it. */
export function BookPic({ cover, size, dim }: { cover: StoryMeta['cover']; size: number; dim?: boolean }) {
  const thumb = useThumb({ kind: 'book', cover, size: Math.min(320, Math.max(96, Math.ceil((size * 2) / 32) * 32)) });
  return <span class={cx('s-lib__book', dim && 'is-dim')} style={{ '--d': `${size}px` } as Record<string, string>}>{thumb && <img src={thumb} alt="" draggable={false} />}</span>;
}

/** One shelf: its books standing on the board, how many were read, and its prize. */
export function Shelf({ shelf, onPick }: { shelf: ShelfInfo; onPick: (s: StoryInfo) => void }) {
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
        <h3>{shelf.name}</h3>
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
              aria-label={s.wild ? 'Un libro que anda volando' : `${s.title}${s.times ? ', ya lo leíste' : ''}`}>
              <BookPic cover={s.cover} size={118} dim={s.wild} />
              {s.wild && <span class="s-lib__q" aria-hidden="true">?</span>}
              {s.times > 0 && <span class="s-lib__stamp" aria-hidden="true"><Icon name="check" size={18} mono /></span>}
              <span class="s-lib__cover-name">{s.wild ? 'Anda volando' : s.title}</span>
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

/** The book in front of the child: what it is, and reading it; or where the one that flew away may be. */
export function PickCard({ s, caught, near, mark, cardRef, onRead, onOther, onSeek }: {
  s: StoryInfo; caught: boolean; near: string | null; mark: number | null; cardRef: { current: HTMLDivElement | null };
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
  const again = s.times > 0, paid = Object.keys(s.pays).length === 0;
  return (
    <div class="s-lib__panel s-lib__card" ref={cardRef} role="dialog" aria-label={s.title}>
      {caught && <p class="s-lib__caught"><Icon name="sparkle" size={24} />¡Lo atrapaste! Ya es de tu estante.</p>}
      <p class="s-lib__title">{s.title}</p>
      <button type="button" class="s-lib__en" lang="en" onClick={() => { uiSound('tap'); app.say(s.english, 'en'); }} aria-label={`En inglés: ${s.english}. Escuchar`}>
        <span><Icon name="speaker" size={24} mono /></span>{s.english}
      </button>
      <p class="s-lib__meta">
        <span class="s-lib__level" aria-hidden="true">{[1, 2, 3].map(i => <i key={i} class={cx(i <= s.level && 'is-on')} />)}</span>
        {LEVEL[s.level]}{again && <> · {s.times === 1 ? 'Lo leíste una vez' : `Lo leíste ${s.times} veces`}</>}
      </p>
      {paid ? <p class="s-lib__pay"><small>Hoy ya leíste este. ¡Léelo otra vez por gusto!</small></p> : <Pay pay={s.pays} />}
      <div class={cx('s-lib__go', !!mark && mark > 1 && 'is-tall')}>
        <Button variant="primary" size="lg" icon="book" onClick={() => onRead(mark ?? 1)}>{mark && mark > 1 ? `Seguir en la página ${mark}` : again ? 'Leer otra vez' : '¡Leer!'}</Button>
        {mark && mark > 1 ? <Button variant="secondary" size="lg" icon="refresh" onClick={() => onRead(1)}>Desde el principio</Button> : <Button variant="secondary" size="lg" onClick={onOther}>Otros libros</Button>}
      </div>
    </div>
  );
}

/** The text of a page: marked words can be tapped, and the word being said is lit. */
export function StoryText({ text, names, saying, onWord }: { text: string; names: FamilyNames; saying: number | null; onWord: (es: string, en: string) => void }) {
  let n = 0;
  // (a dash that opens somebody's words stays with the first of them: U+2060 forbids the line break)
  const words = (t: string) => splitWords(t).map((w, i) => (w.word ? <span key={i} class={cx('s-lib__w', saying === n++ && 'is-now')}>{w.t}</span> : w.t.replace(/—(?=\S|$)/g, '—\u2060')));
  return (
    <div class={cx('s-lib__text', plainText(text, names).length < 92 && 'is-short')}>
      <p>
        {joinSigns(textSegs(text, names)).map((s, i) => (s.en
          ? (
            <span key={i} class="s-lib__stay">
              {s.pre}<button type="button" class="s-lib__mark" onClick={() => onWord(s.text, s.en!)} aria-label={`${s.text}: escuchar en inglés`}>{words(s.text)}</button>{s.post}
            </span>
          )
          : <span key={i}>{words(s.text)}</span>))}
      </p>
    </div>
  );
}

/** The story is over: its stamp, what was paid, and the shelf's prize when it was the last one. */
export function DoneCard({ s, res, shelf, cardRef, onMore, onLeave }: {
  s: StoryInfo; res: StoryResult; shelf: ShelfInfo | null; cardRef: { current: HTMLDivElement | null }; onMore: () => void; onLeave: () => void;
}) {
  const prize = useThumb({ kind: 'item', item: res.prize ?? shelf?.prize ?? 'fu_book_lamp', size: 160 });
  const paid = !!(res.reward.pearls || res.reward.stars || res.reward.xp);
  return (
    <div class="s-lib__panel s-lib__card is-done" ref={cardRef} role="dialog" aria-label={`Terminaste: ${s.title}`}>
      <div class="s-lib__done-pic"><BookPic cover={s.cover} size={112} /><span class="s-lib__seal">¡LEÍDO!</span></div>
      <div class="s-lib__done-text">
        <p class="s-lib__title">{s.title}</p>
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
