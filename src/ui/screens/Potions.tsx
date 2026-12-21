/**
 * Pociones de Mora (`potions`, bare over the live world, mode 'brew'): the child stands at Mora's
 * cauldron with her. The screen owns every rule; the world only draws the cues (`world.brew`) and
 * tells how far a finger stirred (`brewStir`).
 *
 *   book   Mora's recipe book: four pages of three. What goes in each potion, what is still missing,
 *          the bottles kept, the page's prize. "Preparar" when everything is in the Mochila
 *   add    the finds as round chips: each tap throws one in and counts it in English
 *   stir   n turns to one side, with a finger round the pot or with "Revolver" (a quarter each)
 *   word   the magic word: the English for the Spanish word, out of three. A wrong one only teaches
 *   magic  the word is said, the bottle comes up (`brewPotion`, once: only now the finds are used)
 *   done   the card: the bottle, its English name, what was paid, the page's prize; drink it or keep it
 *
 * Leaving before the magic word loses nothing: the finds are still in the Mochila.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { potionBook, readAloud, type PotionPageInfo, type PotionRecipeInfo } from '../../core/selectors';
import { pickFor, recipeOf, type BrewResult } from '../../core/potions';
import type { ItemId } from '../../core/types';
import type { BrewCue } from '../../engine/api';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Icon, IconButton, confetti, cx, prefersReducedMotion, uiSound } from '../kit';
import { NpcPortrait } from './shop/parts';
import { BOX_ICON, BOX_NAME } from './quests/shared';
import { BottlePic, drink } from './potions/shared';
import './Potions.css';

export type BrewPhase = 'book' | 'add' | 'stir' | 'word' | 'magic' | 'done';

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];
const sideways = (w: number, h: number): boolean => w > h;
const short = (h: number): boolean => h < 560;

const listEs = (a: string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}`);
const listEn = (a: string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const partEs = (p: PotionRecipeInfo['parts'][number]): string => `${p.need} ${p.need === 1 ? p.one : p.many}`;
const partEn = (p: PotionRecipeInfo['parts'][number]): string => `${p.need} ${p.english[p.need === 1 ? 0 : 1]}`;

/** What a brew uses, sorted by the part each find counts for. */
interface Chip { key: number; item: ItemId; part: number; in: boolean }

function PotionsScreen({ close }: ScreenComponentProps<'potions'>) {
  const app = useApp();
  const pid = useProfileId();
  const book = useSave((s, env) => (pid ? potionBook(s, env, pid) : null), [pid]);
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  const reduced = prefersReducedMotion();

  const [phase, setPhaseState] = useState<BrewPhase>('book');
  const [page, setPage] = useState<number>(() => Math.max(0, book?.pages.findIndex(p => p.open && p.recipes.some(r => r.ready && !r.made)) ?? 0));
  const [item, setItem] = useState<ItemId | null>(null);
  const [chips, setChips] = useState<Chip[]>([]);
  const [turns, setTurns] = useState(0);
  const [hint, setHint] = useState<{ es: string; en?: string }>({ es: '' });
  const [tried, setTried] = useState<string[]>([]);
  const [said, setSaid] = useState(false);
  const [options, setOptions] = useState<{ en: string; es: string }[]>([]);
  const [result, setResult] = useState<BrewResult | null>(null);

  const phaseRef = useRef<BrewPhase>('book');
  const chipsRef = useRef<Chip[]>([]);
  const turnsRef = useRef(0);
  const wrong = useRef(0);
  const busy = useRef(false);
  /** When the words (or the card) came up: taps meant for what was there before do not count. */
  const shownAt = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const setPhase = (p: BrewPhase): void => { phaseRef.current = p; setPhaseState(p); };
  const later = (ms: number, fn: () => void): void => { timers.current.push(setTimeout(fn, ms)); };
  const clearTimers = (): void => { timers.current.forEach(clearTimeout); timers.current = []; };
  const cue = (c: BrewCue): void => { try { app.world.brew(c); } catch { /* the world only draws */ } };
  /** A line of Mora's; read aloud when a step starts (for the players who asked for it). */
  const tell = (es: string, en?: string, speak = false): void => {
    setHint({ es, ...(en ? { en } : {}) });
    if (speak && aloud) app.say(es, 'es');
  };

  useEffect(() => () => { clearTimers(); cue({ op: 'idle' }); }, []);

  const all = book?.pages.flatMap(p => p.recipes) ?? [];
  const r = item ? all.find(x => x.item === item) ?? null : null;
  const colors = item ? app.game.data.items[item]?.potion?.colors : undefined;

  const toBook = (): void => {
    clearTimers();
    busy.current = false;
    cue({ op: 'idle' });
    setItem(null); setResult(null);
    setPhase('book');
  };
  const back = (): void => { if (phase === 'book' || phase === 'done') { clearTimers(); cue({ op: 'idle' }); close(); } else toBook(); };

  // ── add ──
  const begin = (rec: PotionRecipeInfo): void => {
    const p = pid ? app.game.store.get().profiles[pid] : undefined;
    const def = recipeOf(app.game.data, rec.item);
    const used = p && def ? pickFor(p, app.game.data, def) : null;
    if (!used || !def) { app.audio.sfx('hint'); return; }
    let i = 0;
    const list = def.parts.flatMap((q, part) => used.slice(i, (i += q.n)).map((it, k) => ({ key: i * 10 + k, item: it, part, in: false })));
    list.forEach((c, k) => { c.key = k; });
    clearTimers();
    chipsRef.current = list; setChips(list);
    setItem(rec.item); setTried([]); setSaid(false); setResult(null);
    turnsRef.current = 0; setTurns(0); wrong.current = 0; busy.current = false;
    // the three words in any order
    const o = [{ en: rec.word.en, es: rec.word.es }, ...rec.word.others];
    for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [o[k], o[j]] = [o[j]!, o[k]!]; }
    setOptions(o);
    const cols = app.game.data.items[rec.item]?.potion?.colors ?? ['#C9B4F4', '#EFE9FD', '#FFFFFF'];
    cue({ op: 'start', colors: cols, kind: Math.min(3, Math.max(0, def.page)) as 0 | 1 | 2 | 3, drops: list.length });
    app.audio.sfx('bubble');
    setPhase('add');
    tell(`Echa ${listEs(rec.parts.map(partEs))}.`, listEn(rec.parts.map(partEn)), true);
  };

  const drop = (c: Chip, el: Element | null): void => {
    if (phaseRef.current !== 'add' || !r) return;
    const cur = chipsRef.current.find(x => x.key === c.key);
    if (!cur || cur.in) return;
    const b = el?.getBoundingClientRect();
    cue({ op: 'drop', item: c.item, ...(b ? { from: { x: b.left + b.width / 2, y: b.top + b.height / 2 } } : {}) });
    const next = chipsRef.current.map(x => (x.key === c.key ? { ...x, in: true } : x));
    chipsRef.current = next; setChips(next);
    app.audio.sfx('whoosh', { gain: 0.55, pitch: 1.25 });
    later(620, () => app.audio.sfx('splash', { gain: 0.6, pitch: 1 + next.filter(x => x.in).length * 0.06 }));
    // counted in English, kind by kind: "one shell", "two shells"
    const n = next.filter(x => x.part === c.part && x.in).length, words = r.parts[c.part]?.english;
    if (words) app.say(`${NUM[n] ?? n} ${words[n === 1 ? 0 : 1]}`, 'en');
    if (next.every(x => x.in)) {
      tell('¡Ya está todo adentro!');
      later(1500, startStir);
    }
  };

  // ── stir ──
  const startStir = (): void => {
    const rec = recRef.current;
    if (!rec) return;
    const right = rec.stir.dir === 'right';
    setPhase('stir');
    cue({ op: 'stir', dir: rec.stir.dir });
    tell(`Revuelve ${rec.stir.turns} vueltas a la ${right ? 'derecha' : 'izquierda'}.`, `Stir ${rec.stir.turns} times to the ${right ? 'right' : 'left'}`, true);
  };
  const recRef = useRef(r);
  recRef.current = r;

  /** The spoon went round by `by` turns (+ = to the right). Going back undoes at most the last quarter. */
  const stirred = (by: number): void => {
    const rec = recRef.current;
    if (phaseRef.current !== 'stir' || !rec || busy.current) return;
    const good = rec.stir.dir === 'right' ? by : -by, need = rec.stir.turns;
    const was = turnsRef.current, floor = Math.floor(was * 4 + 1e-6) / 4;
    const now = Math.min(need, Math.max(floor, was + good));
    turnsRef.current = now;
    if (good < 0) {
      wrong.current -= good;
      if (wrong.current > 0.45) {
        wrong.current = 0;
        app.audio.sfx('hint');
        tell('¡Al otro lado! Sigue las flechas.', rec.stir.dir === 'right' ? 'To the right!' : 'To the left!');
      }
    } else wrong.current = Math.max(0, wrong.current - good);
    const q0 = Math.floor(was * 4 + 1e-6), q1 = Math.floor(now * 4 + 1e-6);
    if (q1 > q0) {
      setTurns(q1 / 4);
      cue({ op: 'power', to: 0.3 + 0.6 * (now / need) });
      app.audio.sfx('water', { gain: 0.55, pitch: 0.8 + 0.5 * (now / need) });
      if (Math.floor(q1 / 4) > Math.floor(q0 / 4)) {
        const n = Math.floor(q1 / 4);
        app.say(NUM[n] ?? String(n), 'en');
        app.audio.sfx('bubble', { pitch: 1 + n * 0.12 });
      }
    }
    if (now >= need - 1e-6) {
      busy.current = true;
      setTurns(need);
      cue({ op: 'stir', dir: null });
      tell('¡Qué bonito remolino!');
      later(1100, () => {
        busy.current = false;
        const x = recRef.current;
        if (!x) return;
        setPhase('word');
        tell(`La palabra mágica: ¿cómo se dice «${x.word.es}» en inglés?`, undefined, true);
      });
    }
  };
  const stirredRef = useRef(stirred);
  stirredRef.current = stirred;
  useEffect(() => app.world.on('brewStir', e => stirredRef.current(e.by)), []);
  const quarter = (): void => {
    if (!r || busy.current) return;
    const by = r.stir.dir === 'right' ? 0.25 : -0.25;
    cue({ op: 'turn', by });
    stirred(by);
  };

  // ── word ──
  const answer = (o: { en: string; es: string }): void => {
    if (phaseRef.current !== 'word' || busy.current || !r || performance.now() - shownAt.current < 650) return;
    app.say(o.en, 'en');
    if (o.en !== r.word.en) {
      app.audio.sfx('hint');
      setTried(t => (t.includes(o.en) ? t : [...t, o.en]));
      tell(`«${o.en}» quiere decir ${o.es}. ¡Prueba otra!`);
      return;
    }
    busy.current = true;
    setSaid(true);
    app.audio.sfx('correct');
    tell(`¡${o.en}! ¡Esa es la palabra mágica!`);
    later(750, () => {
      setPhase('magic');
      cue({ op: 'word' });
      app.audio.sfx('magic');
    });
    later(1750, finish);
  };

  const finish = (): void => {
    const rec = recRef.current;
    if (!rec) return;
    const res = app.actions.brewPotion(rec.item, chipsRef.current.map(c => c.item));
    if (!res.ok) { app.ok(res); toBook(); return; } // something changed on another device: nothing was used
    setResult(res.value);
    cue({ op: 'finish' });
    app.audio.sfx(res.value.first ? 'rare' : 'success');
    later(reduced ? 700 : 2100, () => {
      busy.current = false;
      setPhase('done');
      app.say(rec.english, 'en');
      if (res.value.pageDone) { confetti(); app.audio.sfx('unlock'); }
    });
  };

  const sip = (it: ItemId): void => { clearTimers(); cue({ op: 'idle' }); drink(app, it); };

  // the pot is framed in what the book, the controls or the card leave free
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // counted from the first picture that shows them, so it holds on a slow device too
    shownAt.current = Infinity;
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { shownAt.current = performance.now(); }); });
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  useLayoutEffect(() => {
    const measure = (): void => {
      const el = panel.current, w = window.innerWidth, h = window.innerHeight;
      const b = el?.getBoundingClientRect();
      // the magic word: nothing in the way, the pot in the middle
      const cover = !b || !b.width ? { top: 0, right: 0, bottom: sideways(w, h) ? Math.round(h * 0.18) : 24 }
        : !sideways(w, h) ? { top: 64, bottom: Math.round(h - b.top + 6) }
          : { top: short(h) ? 40 : 60, right: Math.round(w - b.left + 8) };
      if (JSON.stringify(app.ui.get().cover ?? null) !== JSON.stringify(cover)) app.ui.set({ cover });
    };
    measure();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (panel.current) ro?.observe(panel.current);
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [phase]);
  useEffect(() => () => { if (app.ui.get().cover) app.ui.set({ cover: null }); }, []);

  if (!pid || !book) return null;
  const pg = book.pages[Math.min(page, book.pages.length - 1)];
  const step = phase === 'add' ? 0 : phase === 'stir' ? 1 : 2;

  return (
    <div class={cx('s-brew', `is-${phase}`, reduced && 'is-reduced')} data-state={phase} data-item={item ?? undefined}>
      <div class="s-brew__top">
        <IconButton icon="back" label={phase === 'book' || phase === 'done' ? 'Salir' : 'Volver al libro'} hud onClick={back} class="s-brew__exit" />
        {r && phase !== 'book' && phase !== 'done' && (
          <div class="s-brew__chip k-hud">
            <BottlePic item={r.item} size={40} />
            <span class="s-brew__chip-text">
              <b>{r.name}</b>
              <span class="s-brew__steps" aria-label={`Paso ${step + 1} de 3`}>
                {['Echar', 'Revolver', 'Palabra'].map((t, i) => <i key={t} class={cx(i < step && 'is-past', i === step && 'is-now')} />)}
              </span>
            </span>
          </div>
        )}
      </div>

      {phase === 'book' && pg && (
        <div class="s-brew__book" ref={panel}>
          <header class="s-brew__head">
            <h2><Icon name="potion" size={30} />Libro de pociones</h2>
            <nav class="s-brew__marks" aria-label="Páginas">
              {book.pages.map((q, i) => (
                <button key={q.name} type="button" class={cx('s-brew__mark', i === page && 'is-on', !q.open && 'is-locked')}
                  onClick={() => { uiSound('tap'); setPage(i); }} aria-label={q.open ? q.name : `${q.name}, cerrada`} aria-current={i === page ? 'page' : undefined}>
                  <BottlePic item={q.recipes[0]?.item ?? ''} size={40} dim={!q.open} />
                  {!q.open && <span class="s-brew__mark-lock"><Icon name="lock" size={20} /></span>}
                  {q.open && q.recipes.some(x => x.ready && !x.made) && <span class="s-brew__mark-dot" />}
                </button>
              ))}
            </nav>
          </header>
          <Page key={page} pg={pg} onBrew={begin} onDrink={sip} />
        </div>
      )}

      {r && (phase === 'add' || phase === 'stir' || phase === 'word') && (
        <div class="s-brew__panel" ref={panel}>
          <div class="s-brew__say" aria-live="polite">
            <NpcPortrait npc="mora" size={64} />
            <p class="s-brew__line" key={hint.es}>
              <span>{hint.es}</span>
              {hint.en && (
                <button type="button" class="s-brew__line-en" lang="en" onClick={() => { uiSound('tap'); app.say(hint.en!, 'en'); }} aria-label={`En inglés: ${hint.en}. Escuchar`}>
                  <Icon name="speaker" size={22} mono />{hint.en}
                </button>
              )}
            </p>
          </div>

          {phase === 'add' && (
            <div class="s-brew__tray">
              {r.parts.map((q, i) => {
                const mine = chips.filter(c => c.part === i), inN = mine.filter(c => c.in).length;
                return (
                  <div key={q.id} class={cx('s-brew__part', inN === mine.length && 'is-full')}>
                    <div class="s-brew__chips">
                      {mine.map(c => <FindChip key={c.key} chip={c} onDrop={drop} />)}
                    </div>
                    <span class="s-brew__part-name">{inN === mine.length ? <Icon name="check" size={18} mono /> : null}{q.need === 1 ? q.one : q.many}</span>
                  </div>
                );
              })}
            </div>
          )}

          {phase === 'stir' && (
            <StirButton turns={turns} need={r.stir.turns} dir={r.stir.dir} onTap={quarter} />
          )}

          {phase === 'word' && (
            <div class="s-brew__words" role="group" aria-label="Elige la palabra mágica">
              {options.map(o => (
                <button key={o.en} type="button" lang="en" class={cx('s-brew__word', tried.includes(o.en) && 'is-no', said && o.en === r.word.en && 'is-yes')}
                  onClick={() => answer(o)} data-right={o.en === r.word.en ? '' : undefined}>
                  <b>{o.en}</b>
                  {tried.includes(o.en) && <small lang="es">{o.es}</small>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {phase === 'magic' && <p class="s-brew__shout" lang="en">{r ? `¡${r.word.en}!` : ''}</p>}

      {phase === 'done' && r && result && (
        <DoneCard r={r} res={result} pg={book.pages[result.page]} soft={colors?.[1]} cardRef={panel} onDrink={() => sip(r.item)} onKeep={() => { uiSound('tap'); toBook(); }} />
      )}
    </div>
  );
}

/** One page of the book: its three recipes and its prize, or which island opens it. */
function Page({ pg, onBrew, onDrink }: { pg: PotionPageInfo; onBrew: (r: PotionRecipeInfo) => void; onDrink: (item: ItemId) => void }) {
  return (
    <div class="s-brew__page">
      <h3 class="s-brew__page-name">{pg.name}{pg.open && <span>{pg.brewed} de {pg.total}</span>}</h3>
      {!pg.open ? (
        <div class="s-brew__closed">
          <span class="s-brew__closed-row">{pg.recipes.map(r => <BottlePic key={r.item} item={r.item} size={72} dim />)}</span>
          <p><Icon name="lock" size={24} />Esta página se abre cuando llegues a <b>{pg.islandName}</b>.</p>
        </div>
      ) : (
        <>
          <ul class="s-brew__recipes">
            {pg.recipes.map(r => <Recipe key={r.item} r={r} onBrew={() => onBrew(r)} onDrink={() => onDrink(r.item)} />)}
          </ul>
          <Prize pg={pg} />
        </>
      )}
    </div>
  );
}

function Recipe({ r, onBrew, onDrink }: { r: PotionRecipeInfo; onBrew: () => void; onDrink: () => void }) {
  const app = useApp();
  const missing = r.parts.filter(p => p.have < p.need);
  return (
    <li class={cx('s-brew__recipe', r.ready && 'is-ready', r.made > 0 && 'is-made')} data-item={r.item}>
      <span class="s-brew__pic">
        <BottlePic item={r.item} size={84} />
        {r.bottles > 0 && <span class="s-brew__have" aria-label={`Tienes ${r.bottles}`}>×{r.bottles}</span>}
      </span>
      <div class="s-brew__info">
        <p class="s-brew__name">{r.name}{r.made > 0 && <span class="s-brew__stamp" aria-label="Ya la preparaste"><Icon name="check" size={16} mono /></span>}</p>
        <button type="button" class="s-brew__en" lang="en" onClick={() => { uiSound('tap'); app.say(r.english, 'en'); }} aria-label={`En inglés: ${r.english}. Escuchar`}>
          <Icon name="speaker" size={20} mono />{r.english}
        </button>
        <p class="s-brew__desc">{r.desc}</p>
      </div>
      <ul class="s-brew__needs">
        {r.parts.map(p => <PartPill key={p.id} p={p} />)}
      </ul>
      {(r.ready || r.bottles > 0) && (
        <div class="s-brew__go">
          {r.bottles > 0 && <Button variant="secondary" icon="glass" onClick={onDrink}>Tomar</Button>}
          {r.ready && <Button variant="primary" icon="potion" onClick={onBrew}>Preparar</Button>}
        </div>
      )}
      {r.full ? <p class="s-brew__note">Ya tienes {r.bottles}. ¡Tómate una para hacer más!</p>
        : !r.ready && missing.length === 0 ? <p class="s-brew__note">Te falta un hallazgo más.</p> : null}
    </li>
  );
}

function PartPill({ p }: { p: PotionRecipeInfo['parts'][number] }) {
  const thumb = useThumb({ kind: 'item', item: p.options[0]?.item ?? p.icon, size: 64 });
  const ok = p.have >= p.need;
  return (
    <li class={cx('s-brew__need', ok && 'is-ok')} aria-label={`${partEs(p)}: ${ok ? 'ya las tienes' : `tienes ${p.have}`}`}>
      <span class="s-brew__need-pic">{thumb && <img src={thumb} alt="" draggable={false} />}</span>
      <span>{partEs(p)}</span>
      {ok ? <span class="s-brew__need-ok"><Icon name="check" size={14} mono /></span> : <small>{p.have}/{p.need}</small>}
    </li>
  );
}

function Prize({ pg }: { pg: PotionPageInfo }) {
  const thumb = useThumb({ kind: 'item', item: pg.prize, size: 128 });
  return (
    <div class={cx('s-brew__prize', pg.prizeWon && 'is-won')}>
      <span class="s-brew__prize-pic">{thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="gift" size={40} />}</span>
      <p>
        {pg.prizeWon ? <><b>¡Página completa!</b> Ya es tuyo: {pg.prizeName}.</> : <>Prepara las {pg.total} y gana <b>{pg.prizeName}</b> y una Cajita.</>}
      </p>
      <span class="s-brew__dots" aria-hidden="true">{pg.recipes.map(r => <i key={r.item} class={cx(r.made > 0 && 'is-on')}>{r.made > 0 && <Icon name="check" size={14} mono />}</i>)}</span>
    </div>
  );
}

/** A find waiting to be thrown in. */
function FindChip({ chip, onDrop }: { chip: Chip; onDrop: (c: Chip, el: Element | null) => void }) {
  const app = useApp();
  const thumb = useThumb({ kind: 'item', item: chip.item, size: 128 });
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button ref={ref} type="button" class={cx('s-brew__find', chip.in && 'is-in')} disabled={chip.in} data-item={chip.item}
      onClick={() => onDrop(chip, ref.current)} aria-label={`Echar ${app.game.data.items[chip.item]?.name ?? ''}`} style={{ animationDelay: `${chip.key * 60}ms` }}>
      {thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name="sparkle" size={34} />}
    </button>
  );
}

function StirButton({ turns, need, dir, onTap }: { turns: number; need: number; dir: 'left' | 'right'; onTap: () => void }) {
  const R = 62, C = 2 * Math.PI * R;
  return (
    <div class="s-brew__stir">
      <button type="button" class="s-brew__stirbtn k-act k-hud tone-lilac" onClick={onTap} aria-label={`Revolver a la ${dir === 'right' ? 'derecha' : 'izquierda'}`}>
        <svg class="s-brew__ring" viewBox="0 0 140 140" aria-hidden="true">
          <circle class="s-brew__ring-track" cx="70" cy="70" r={R} />
          <circle class="s-brew__ring-fill" cx="70" cy="70" r={R} stroke-dasharray={`${C} ${C}`} stroke-dashoffset={C * (1 - turns / Math.max(1, need))}
            transform={dir === 'right' ? 'rotate(-90 70 70)' : 'translate(140 0) scale(-1 1) rotate(-90 70 70)'} />
        </svg>
        <span class="k-act__face">
          <span class={cx('s-brew__spin', dir === 'left' && 'is-left')}><Icon name="refresh" size={42} /></span>
          <span class="k-act__label">Revolver</span>
        </span>
      </button>
      <p class="s-brew__count"><b>{Math.floor(turns)}</b> de {need} {need === 1 ? 'vuelta' : 'vueltas'}<span>Dale vueltas al caldero con tu dedo, o toca Revolver.</span></p>
    </div>
  );
}

function DoneCard({ r, res, pg, soft, cardRef, onDrink, onKeep }: {
  r: PotionRecipeInfo; res: BrewResult; pg?: PotionPageInfo; soft?: string; cardRef: { current: HTMLDivElement | null }; onDrink: () => void; onKeep: () => void;
}) {
  const app = useApp();
  const prize = useThumb({ kind: 'item', item: pg?.prize ?? r.item, size: 128 });
  return (
    <div class="s-brew__cardwrap">
      <div ref={cardRef} class="s-brew__card" role="dialog" aria-label={`Preparaste: ${r.name}`}>
        <div class="s-brew__card-pic" style={soft ? ({ '--glow': soft } as Record<string, string>) : undefined}>
          <BottlePic item={r.item} size={132} />
          {res.first && <span class="s-brew__new"><Icon name="sparkle" size={20} />¡Nueva!</span>}
        </div>
        <div class="s-brew__card-text">
          <div class="s-brew__card-body">
            <p class="s-brew__card-name">{r.name}</p>
            <button type="button" class="s-brew__card-en" lang="en" onClick={() => { uiSound('tap'); app.say(r.english, 'en'); }} aria-label={`En inglés: ${r.english}. Escuchar`}>
              <span><Icon name="speaker" size={24} mono /></span>{r.english}
            </button>
            <p class="s-brew__card-desc">{r.desc}</p>
            {(res.reward.xp || res.left > 1) && (
              <p class="s-brew__card-pay">
                {res.reward.xp ? <span><Icon name="xp" size={26} />+{res.reward.xp}</span> : null}
                {res.left > 1 ? <span><Icon name="potion" size={24} />Tienes {res.left}</span> : null}
              </p>
            )}
            {res.pageDone && pg && (
              <div class="s-brew__won">
                <span class="s-brew__prize-pic">{prize ? <img src={prize} alt="" draggable={false} /> : <Icon name="gift" size={40} />}</span>
                <p><b>¡Completaste la página!</b>{res.prize ? `${pg.prizeName} ` : ''}{(res.reward.boxes ?? []).map((b, i) => <span key={i}><Icon name={BOX_ICON[b] ?? 'gift'} size={24} />{BOX_NAME[b] ?? 'Caja'}</span>)}</p>
              </div>
            )}
          </div>
          <div class="s-brew__card-go">
            <Button variant="primary" size="lg" icon="glass" onClick={onDrink}>¡Tomar!</Button>
            <Button variant="secondary" size="lg" icon="bag" onClick={onKeep}>Guardar</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

defineScreen({
  id: 'potions',
  layout: 'bare',
  world: 'brew',
  ownsRewards: true,
  // the first frame, until the screen has measured itself (`ui.cover`): the book is open
  insets: (w, h) => (sideways(w, h) ? { top: 60, right: Math.round(Math.min(560, w * 0.54)) } : { top: 64, bottom: Math.round(h * 0.64) }),
  component: PotionsScreen,
});
