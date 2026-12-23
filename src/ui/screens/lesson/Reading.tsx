/**
 * The texts of a lesson: a page of a book, a chat in speech bubbles, or somebody's note. Any of them can be a sheet
 * with gaps (`RunStep.sheet`): the gap that is asked shows the option the child is choosing, the ones already
 * answered are written in, the ones to come keep their number.
 */
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { chatLine, type SheetGap } from '../../../core/learning';
import type { Passage } from '../../../core/types';
import { LESSON_PEOPLE } from '../../../data/lessonThings';
import { useThumb } from '../../app/context';
import { AvatarFrame, Icon, cx, type Tone } from '../../kit';
import { SpeakerButton } from './shared';
import { TEXT } from './text';
import { Visual } from './visuals';

/** The gap on screen: the word of the option that is chosen, and how it went once it is answered. */
export interface GapNow { word: string; state: 'open' | 'right' | 'wrong' }

export interface ReadingPageProps {
  passage: Passage;
  onSpeak: () => void;
  /** Beside or above a question: smaller type and no opening line. */
  compact?: boolean;
  sheet?: readonly SheetGap[];
  now?: GapNow;
}

/** A line of a text with its gaps as little boxes. */
function withGaps(text: string, sheet: readonly SheetGap[] | undefined, now: GapNow | undefined): ComponentChildren {
  if (!sheet?.length) return text;
  return text.split(/(\{\d{1,2}\})/).map((part, i) => {
    const n = /^\{(\d{1,2})\}$/.exec(part)?.[1];
    if (!n) return part;
    const gap = sheet.find(g => g.n === Number(n));
    if (!gap) return part;
    if (gap.state === 'now') {
      const word = now?.word || gap.word;
      return (
        <span key={i} class={cx('s-lgap is-now', word && 'has-word', now && now.state !== 'open' && `is-${now.state}`)} data-gap={gap.n} aria-label={word || `Hueco ${gap.n}`}>
          {word || <b class="s-lgap__n">{gap.n}</b>}
        </span>
      );
    }
    if (gap.word) return <span key={i} class={cx('s-lgap has-word', `is-${gap.state}`)} data-gap={gap.n}>{gap.word}</span>;
    return <span key={i} class="s-lgap is-open" data-gap={gap.n} aria-label={`Hueco ${gap.n}`}><b class="s-lgap__n">{gap.n}</b></span>;
  });
}

const TONES: Tone[] = ['sky', 'coral', 'honey', 'leaf', 'lilac', 'peach'];

/** Who speaks in a chat: the portrait of somebody of the lessons, or a letter for anybody else. */
function Face({ who, tone }: { who: string; tone: Tone }) {
  const id = who.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  const thumb = useThumb(LESSON_PEOPLE[id] ? { kind: 'thing', is: id, size: 76 } : null);
  return (
    <AvatarFrame src={thumb} label={who} size={52} tone={tone} class="s-lchat__face">
      {!thumb && <span class="s-lchat__initial">{who[0]}</span>}
    </AvatarFrame>
  );
}

/** A chat: one bubble a line; the first to speak is on the left, the next one on the right. */
function Chat({ lines, sheet, now }: { lines: string[]; sheet?: readonly SheetGap[]; now?: GapNow }) {
  const said = lines.map(l => chatLine(l) ?? { who: '', text: l });
  const people = [...new Set(said.map(s => s.who).filter(Boolean))];
  return (
    <ol class="s-lchat">
      {said.map((s, i) => {
        const at = Math.max(0, people.indexOf(s.who));
        const again = i > 0 && said[i - 1]!.who === s.who;
        return (
          <li key={i} class={cx('s-lchat__line', at % 2 ? 'is-right' : 'is-left', again && 'is-again', `tone-${TONES[at % TONES.length]}`)}>
            {s.who && !again ? <Face who={s.who} tone={TONES[at % TONES.length]!} /> : <span class="s-lchat__gap" />}
            <div class="s-lchat__bubble">
              {s.who && !again && <b class="s-lchat__who">{s.who}</b>}
              <p>{withGaps(s.text, sheet, now)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Keeps the gap that is asked in view: inside the page's own scroll beside a question, else in the lesson's. */
function useGapInView(sheet: readonly SheetGap[] | undefined) {
  const ref = useRef<HTMLElement>(null);
  const n = sheet?.find(g => g.state === 'now')?.n;
  useLayoutEffect(() => {
    const page = ref.current, gap = n === undefined ? null : page?.querySelector<HTMLElement>(`[data-gap="${n}"]`);
    if (!page || !gap) return;
    const go = (): void => {
      const box = page.scrollHeight > page.clientHeight + 4 ? page : page.closest<HTMLElement>('.s-lesson__scroll');
      if (!box) return;
      const b = box.getBoundingClientRect(), g = gap.getBoundingClientRect();
      const top = g.top - b.top, wanted = b.height * (box === page ? 0.42 : 0.3);
      if (box === page ? top < b.height * 0.2 || g.bottom - b.top > b.height * 0.72 : g.bottom - b.top > b.height * 0.55) box.scrollTop += top - wanted;
    };
    go();
    const t = setTimeout(go, 240); // once the portraits and the fonts are there
    return () => clearTimeout(t);
  }, [n]);
  return ref;
}

export function ReadingPage({ passage, onSpeak, compact, sheet, now }: ReadingPageProps) {
  const ref = useGapInView(sheet);
  const paras = passage.text.split(/\n+/).map(t => t.trim()).filter(Boolean);
  const style = passage.style, scene = passage.visual?.kind === 'picture';
  return (
    <article ref={ref} class={cx('s-lread', style && `s-lread--${style}`, compact && 's-lread--compact', sheet?.length && 's-lread--sheet')} lang={passage.lang}>
      <header class="s-lread__head">
        <span class="s-lread__kicker"><Icon name={sheet?.length ? 'pencil' : style === 'chat' ? 'phone' : style === 'note' ? 'note' : 'lectura'} size={22} /> {sheet?.length ? (compact ? TEXT.sheet : TEXT.sheetFirst) : style === 'chat' ? TEXT.chat : TEXT.readCalm}</span>
        <SpeakerButton onSpeak={onSpeak} label="Escuchar la lectura" size={compact ? 'md' : 'lg'} />
      </header>
      {passage.title && <h2 class="s-lread__title">{passage.title}</h2>}
      {passage.visual && <div class={cx('s-lread__pic', scene && 'is-scene')}><Visual v={passage.visual} size={scene ? 'lg' : 'md'} /></div>}
      {style === 'chat' ? <Chat lines={paras} sheet={sheet} now={now} /> : (
        <div class="s-lread__text">
          {paras.map((t, i) => <p key={i}>{withGaps(t, sheet, now)}</p>)}
        </div>
      )}
    </article>
  );
}
