/**
 * El cuaderno del Faro (`story`, full): the detective's notebook of "El secreto del Faro".
 *   rainbow   the colours home so far; a tap on a face says its name in English
 *   page      the chapter going on (its steps ticked off by hand, the one to do now with "¡Vamos!"),
 *             the one that can begin, or a sealed one that says kindly what it needs
 *   clues     little cards held with tape
 *   finished  small stamped pages (a tap opens what happened); what comes after is only "???"
 */
import { useRef, useState } from 'preact/hooks';
import { campaign, type ChapterView, type StoryBook } from '../../core/selectors';
import type { Clue } from '../../data/campaign/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave } from '../app/context';
import { Button, Icon, Panel, cx, formatNumber, uiSound, type IconName } from '../kit';
import { Lumi } from '../hud/Lumi';
import { Face, guestOf, type UltraLook } from './story/Faces';
import { Rainbow, colorAt } from './story/Rainbow';
import { ClueCard } from './story/ClueCard';
import { useSpecs } from './story/ultraLook';
import { goStory } from './story/go';
import './Story.css';

const TICK = 'M4 13.5 C7 15.5 8.5 18 10 21 C13 13 18 7 24 3.5';

function StoryScreen({ close }: ScreenComponentProps<'story'>) {
  const app = useApp();
  const pid = useProfileId();
  const book = useSave((s, env) => (pid ? campaign(s, env, pid) : null), [pid]);
  const look = useSpecs(pid) ? 'whole' : 'lines';
  const [face, setFace] = useState<number | null>(null);
  if (!book) return null;
  const { now } = book;
  const home = now.lamp.filter(Boolean).length;
  const s = face === null ? null : colorAt(face);
  const current = book.chapters[now.chapter];
  const done = book.chapters.filter(c => c.state === 'done'), hidden = book.chapters.filter(c => c.state === 'hidden').length;
  const pick = (i: number): void => { uiSound('tap'); setFace(i); app.say(colorAt(i).english, 'en'); };

  return (
    <Panel title="El cuaderno del Faro" icon="lighthouse" iconTone="lilac" onClose={close} class="s-story">
      <div class="s-story__book" data-state={now.state} data-chapter={now.chapter} data-step={now.step}>
        <section class="s-story__leaf s-story__leaf--left">
          <Rainbow lamp={now.lamp} hidden={now.hidden} look={look} picked={face} onPick={pick} />
          <p class="s-story__color" aria-live="polite">
            {s ? (
              <button type="button" class="s-story__name" style={{ '--c': s.colors[2] }} onClick={() => pick(face!)} aria-label={`${s.name}, en inglés: ${s.english}. Escuchar`}>
                <Icon name="speaker" size={24} /><b>{s.name}</b><span lang="en">{s.english}</span>{(now.lamp[face!] ?? now.hidden) && <em>{s.is}</em>}
              </button>
            ) : <span>{home === 0 ? 'La lámpara está vacía. ¡A buscar!' : now.hidden ? '¡Los ocho están en casa!' : home === 7 ? '¡Los siete están en casa!' : `${home} de 7 colores ya están en casa.`}</span>}
          </p>
          <Clues clues={book.clues} />
        </section>
        <section class="s-story__leaf s-story__leaf--right">
          {current ? <Page book={book} c={current} onGo={() => { uiSound('tap'); goStory(app); }} /> : <TheEnd look={look} />}
          {(done.length > 0 || hidden > 0) && (
            <div class="s-story__done">
              {done.slice().reverse().map(c => <Stamped key={c.id} c={c} look={look} />)}
              {hidden > 0 && <p class="s-story__hidden"><span aria-hidden="true">???</span>{hidden === 1 ? 'Falta una hoja más.' : `Faltan ${hidden} hojas más.`}</p>}
            </div>
          )}
        </section>
      </div>
    </Panel>
  );
}

function Page({ book, c, onGo }: { book: StoryBook; c: ChapterView; onGo: () => void }) {
  const { now, light, island } = book;
  const sealed = c.state === 'light' || c.state === 'island';
  return (
    <article class={cx('s-story__page', sealed && 'is-sealed')} data-state={c.state} aria-label={`Capítulo ${c.number}: ${c.title}`}>
      <span class="s-story__num u-washi">Capítulo {c.number}</span>
      <h3 class="s-story__title">{c.title}</h3>
      <p class="s-story__teaser">{c.teaser}</p>
      {c.state === 'going' && (
        <ol class="s-story__steps">
          {c.steps.map((s, i) => {
            const here = i === c.steps.length - 1;
            return (
              <li key={i} class={cx('s-story__step', s.done ? 'is-done' : 'is-now')} aria-current={here ? 'step' : undefined}>
                <span class="s-story__box" aria-hidden="true">{s.done && <svg viewBox="0 0 28 24"><path d={TICK} /></svg>}</span>
                <span class="s-story__todo">
                  {s.todo}
                  {here && now.need > 1 && <span class="s-story__n">{Array.from({ length: now.need }, (_, k) => <i key={k} class={k < now.have ? 'is-on' : undefined} />)}<b>{now.have} de {now.need}</b></span>}
                </span>
              </li>
            );
          })}
          {c.stepsLeft > 0 && <li class="s-story__more" aria-label={`Faltan ${c.stepsLeft} pasos más`}>{Array.from({ length: c.stepsLeft }, (_, k) => <i key={k} />)}</li>}
        </ol>
      )}
      {c.state === 'going' && <Button variant="primary" size="lg" icon={now.scene ? 'sparkle' : 'explore'} block onClick={onGo} class="s-story__go">{now.scene ? '¡A ver qué pasa!' : '¡Vamos!'}</Button>}
      {c.state === 'ready' && <Button variant="primary" size="lg" icon="sparkle" block onClick={onGo} class="s-story__go">¡Empezar!</Button>}
      {c.state === 'light' && light && (
        <div class="s-story__need">
          <Seal icon="sun" />
          <p>Este capítulo se abre con la luz de tus tareas: <b>{light.have} de {light.need}</b>
            <span class="s-story__lights" aria-hidden="true">{Array.from({ length: light.need }, (_, k) => <span key={k} class={k < light.have ? 'is-on' : undefined}><Icon name="sun" size={30} /></span>)}</span>
          </p>
        </div>
      )}
      {c.state === 'island' && island && (
        <div class="s-story__need">
          <Seal icon="lock" />
          <p>Pasa en {island.name}. {island.missing > 0
            ? <>Se abre con {formatNumber(island.stars)} estrellas: te faltan <b>{formatNumber(island.missing)}</b>.</>
            : 'Ahorita está cerrada. ¡Vuelve pronto!'}</p>
        </div>
      )}
    </article>
  );
}

const Seal = ({ icon }: { icon: IconName }) => <span class="s-story__seal" aria-hidden="true"><Icon name={icon} size={30} mono /></span>;

function TheEnd({ look }: { look: UltraLook }) {
  return (
    <article class="s-story__page is-end">
      <span class="s-story__num u-washi">Fin</span>
      <span class="s-story__end-faces" aria-hidden="true"><Lumi mood="cheer" size={74} /><Face who="bruma" feel="happy" size={96} /><Face who="ultra" look={look} feel="happy" size={84} /></span>
      <h3 class="s-story__title">Caso resuelto</h3>
      <p class="s-story__teaser">Bruma y Ultravioleta viven en el Faro. ¡Pasa a saludarlas! Cada día tienen algo nuevo que contarte.</p>
    </article>
  );
}

function Clues({ clues }: { clues: Clue[] }) {
  if (!clues.length) return <p class="s-story__noclues"><Icon name="search" size={26} />Aquí se pegan las pistas.</p>;
  return (
    <div class="s-story__clues" role="list" aria-label="Pistas">
      {clues.map((c, i) => <ClueCard key={c.id} clue={c} i={i} />)}
    </div>
  );
}

/** A finished chapter, folded: its number, its stamp and, on a tap, what happened. */
function Stamped({ c, look }: { c: ChapterView; look: UltraLook }) {
  const guest = guestOf(c.id);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button ref={ref} type="button" class={cx('s-story__old', open && 'is-open')} aria-expanded={open} onClick={() => { uiSound('tap'); setOpen(o => !o); }}>
      <span class="s-story__old-n">{c.number}</span>
      <span class="s-story__old-text"><b>{c.title}</b>{open && <span>{c.recap}</span>}</span>
      <span class="s-story__stamp" aria-hidden="true">{c.spark ? <Face who={c.spark} feel={open ? 'cheer' : 'happy'} size={40} /> : guest ? <Face who={guest.id} look={look} feel={open ? 'cheer' : 'happy'} size={42} /> : <Face who="bruma" feel="happy" size={42} />}</span>
    </button>
  );
}

defineScreen({ id: 'story', layout: 'full', component: StoryScreen });
