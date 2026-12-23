/**
 * The lesson screen's pieces: the progress pips, the teacher with a speech bubble, a teach card and the
 * feedback panel (the texts are in Reading.tsx).
 */
import { createContext, type ComponentChildren } from 'preact';
import { useContext } from 'preact/hooks';
import { textSpans, type AnswerOutcome, type TargetWords } from '../../../core/learning';
import type { NpcId, TeachCard } from '../../../core/types';
import { useThumb } from '../../app/context';
import { AvatarFrame, Button, Icon, cx } from '../../kit';
import { npcTone } from '../shop/parts';
import { SpeakerButton } from './shared';
import { TEXT } from './text';
import { Visual, useRoomy } from './visuals';

// ───────────── progress ─────────────

export type PipMark = 'star' | 'dot';

/**
 * One pip per step: teach cards are little books; an item right at the first try becomes a star.
 * `at`: before which item each card comes (missing: all at the start); `card`: a card is on screen now.
 */
export function Pips({ teach, at, teachDone, card, items, marks }: { teach: number; at?: number[]; teachDone: number; card: boolean; items: number; marks: PipMark[] }) {
  const total = teach + items;
  const done = Math.min(teach, teachDone) + marks.length;
  const books = (before: number) => Array.from({ length: teach }, (_, i) => i).filter(i => (at?.[i] ?? 0) === before).map(i => (
    <span key={'t' + i} class={cx('s-lpip s-lpip--book', i < teachDone && 'is-done', card && i === teachDone && 'is-now')}>
      <Icon name="book" size={16} />
    </span>
  ));
  return (
    <div class={cx('s-lpips', total > 16 && 's-lpips--dense')} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={`Vas en ${done} de ${total}`}>
      {!items && books(0)}
      {Array.from({ length: items }, (_, i) => {
        const m = marks[i];
        const now = !m && !card && i === marks.length;
        return [
          ...books(i),
          <span key={'q' + i} class={cx('s-lpip', m === 'star' && 's-lpip--star', m === 'dot' && 'is-done', now && 'is-now')}>
            {m === 'star' && <Icon name="star" size={18} />}
          </span>,
        ];
      })}
    </div>
  );
}

// ───────────── the teacher ─────────────

export function TeacherPortrait({ npc, name, size }: { npc: NpcId; name: string; size: number }) {
  const thumb = useThumb(npc ? { kind: 'npc', npc, size: size * 2 } : null);
  return (
    <AvatarFrame src={thumb} label={name} size={size} tone={npcTone(npc)} class="s-lteacher__pic">
      {!thumb && <span class="s-lteacher__wait" />}
    </AvatarFrame>
  );
}

/** The teacher's portrait and a speech bubble whose tail points at it. */
export function Teacher({ npc, name, big, children, onSpeak, speakLabel, extra, class: cls }: {
  npc: NpcId; name: string; big: boolean; children: ComponentChildren; onSpeak?: () => void; speakLabel?: string;
  extra?: ComponentChildren; class?: string;
}) {
  const roomy = useRoomy();
  return (
    <div class={cx('s-lteacher', `tone-${npcTone(npc)}`, cls)}>
      <TeacherPortrait npc={npc} name={name} size={roomy ? (big ? 96 : 84) : big ? 72 : 62} />
      <div class="s-lbubble">
        {name && <span class="s-lbubble__name">{name}</span>}
        <div class="s-lbubble__row">
          <div class="s-lbubble__text">{children}</div>
          {onSpeak && <SpeakerButton onSpeak={onSpeak} label={speakLabel ?? 'Escuchar'} class="s-lbubble__say" />}
        </div>
        {extra}
      </div>
    </div>
  );
}

/** The words of the language the lesson teaches (`Langs.lexicon`): they stand out inside an explanation. */
export const LexiconCtx = createContext<TargetWords | null>(null);

/**
 * A text of a lesson. `*d*rum`: the letters to notice in colour (the same stars `unstar` leaves out when it is read
 * aloud). `own`: written in the language of the explanations, so the English words in it stand out.
 */
export function Said({ text, own = false }: { text: string; own?: boolean }) {
  const lexicon = useContext(LexiconCtx);
  return <>{textSpans(text, own ? lexicon : null).map((s, i) => (s.mark ? <em key={i} class="s-lsound">{s.text}</em> : s.target ? <em key={i} class="s-lother" lang="en">{s.text}</em> : s.text))}</>;
}

/** The words of the teacher: an instruction, and under it (after a line break) the sentence it talks about. */
export function Prompt({ text, lang, own, soft }: { text: string; lang?: string; own?: boolean; soft?: boolean }) {
  const cut = text.indexOf('\n');
  if (cut < 0) return <p class={cx('s-lesson__prompt', soft && 'is-ask')} lang={lang}><Said text={text} own={own} /></p>;
  return (
    <>
      <p class="s-lesson__prompt is-ask" lang={lang}><Said text={text.slice(0, cut).trim()} own={own} /></p>
      <p class="s-lesson__prompt is-line" lang={lang}><Said text={text.slice(cut + 1).trim()} own={own} /></p>
    </>
  );
}

// ───────────── teach card ─────────────

/** `words`: the tiles of its words (`TeachWords`). */
export function TeachCardView({ card, index, total, onSpeak, words }: { card: TeachCard; index: number; total: number; onSpeak: () => void; words?: ComponentChildren }) {
  return (
    <article class={cx('s-lteach', !!words && 'has-words', card.visual && (words ? 'has-both' : 'has-pic'))} key={index}>
      <header class="s-lteach__head">
        <span class="s-lteach__badge"><Icon name="book" size={22} /> {total > 1 ? `Aprende · ${index + 1} de ${total}` : 'Aprende'}</span>
        <SpeakerButton onSpeak={onSpeak} label="Escuchar la tarjeta" size="lg" />
      </header>
      {card.visual && <div class={cx('s-lteach__pic', `is-${card.visual.kind}`)}><Visual v={card.visual} size="lg" /></div>}
      {card.title && <h2 class="s-lteach__title" lang={card.lang}><Said text={card.title} own={!card.lang} /></h2>}
      <p class="s-lteach__text" lang={card.lang}><Said text={card.text} own={!card.lang} /></p>
      {words}
      {card.example && (
        <div class="s-lteach__example">
          <span class="s-lteach__example-tag"><Icon name="sparkle" size={18} /> Ejemplo</span>
          <p><Said text={card.example} /></p>
        </div>
      )}
    </article>
  );
}

// ───────────── feedback ─────────────

export function FeedbackPanel({ outcome, answerLine, onNext, onSpeak, extraPraise }: {
  outcome: AnswerOutcome; answerLine: string; onNext: () => void; onSpeak?: () => void; extraPraise?: string;
}) {
  if (!outcome.reveal) {
    return (
      <div class="s-lfeed s-lfeed--neutral" role="status">
        <span class="s-lfeed__icon"><Icon name="pencil" size={34} /></span>
        <div class="s-lfeed__body">
          <strong class="s-lfeed__title">{TEXT.noted}</strong>
          <span class="s-lfeed__line">{TEXT.notedSub}</span>
        </div>
        <Button size="lg" variant="secondary" iconRight="next" onClick={onNext} class="s-lfeed__btn">{TEXT.next}</Button>
      </div>
    );
  }
  const ok = !!outcome.ok;
  const explain = [outcome.feedback, outcome.explain].filter(Boolean) as string[];
  return (
    <div class={cx('s-lfeed', ok ? 's-lfeed--ok' : 's-lfeed--miss')} role="status">
      <span class="s-lfeed__icon" aria-hidden="true"><Icon name={ok ? 'star' : 'heart'} size={36} /></span>
      <div class="s-lfeed__body">
        <strong class="s-lfeed__title">{ok ? (outcome.cheer ?? '¡Muy bien!') : TEXT.almost}</strong>
        {ok && extraPraise && <span class="s-lfeed__line">{extraPraise}</span>}
        {!ok && answerLine && <span class="s-lfeed__answer">{TEXT.rightWas} <b>{answerLine}</b></span>}
        {!ok && explain.map((t, i) => <span key={i} class="s-lfeed__line"><Said text={t} own /></span>)}
        {!ok && !answerLine && !explain.length && <span class="s-lfeed__line">{TEXT.lookUp}</span>}
        {!ok && outcome.comesBack && <span class="s-lfeed__back"><Icon name="refresh" size={18} /> {TEXT.comesBack}</span>}
      </div>
      {!ok && onSpeak && explain.length > 0 && <SpeakerButton onSpeak={onSpeak} label="Escuchar" class="s-lfeed__say" />}
      <Button size="lg" variant={ok ? 'good' : 'primary'} tone={ok ? undefined : 'peach'} iconRight="next" onClick={onNext} class="s-lfeed__btn">{TEXT.next}</Button>
    </div>
  );
}
