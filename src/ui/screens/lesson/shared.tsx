/**
 * Pieces shared by the lesson screen and its widgets: reading aloud (a queue of `Speak`s in their own
 * languages), the subject's colour and icon, a choice drawn as text and/or picture, the speaker
 * button, the wooden letter/word tile, and readable texts for right answers.
 */
import type { ComponentChildren } from 'preact';
import type { Choice, ChoiceLike, Question, Speak, SubjectId } from '../../../core/types';
import { normalizeChoice } from '../../../core/learning';
import type { App } from '../../app/context';
import { Icon, cx, formatNumber, uiSound, type IconName, type Tone } from '../../kit';
import { useWholeWords } from './fit';
import { Visual, visualText, type VisualSize } from './visuals';

// ───────────── reading aloud ─────────────

let speakSeq = 0;
/** Whoever follows what is being read (a tile that lights up) is told when it stops. */
let quiet: ((piece: null) => void) | null = null;

/**
 * Read a list of texts one after another, each in its own language (speakOf gives them). Respects
 * the voice setting like `app.say`. A new call replaces whatever was being read. One voice reads every
 * lesson (the one the parents chose), whoever teaches it. `onPiece`: each text as it starts, and null at the end.
 */
export function speakAll<S extends Speak>(app: App, list: S[], onPiece?: (piece: S | null) => void): void {
  const id = ++speakSeq;
  quiet?.(null);
  quiet = onPiece ?? null;
  if (!app.game.store.get().settings.voice || !list.length) { app.audio.stopSay(); return; }
  const step = (i: number): void => {
    if (id !== speakSeq) return;
    if (i >= list.length) { onPiece?.(null); return; }
    const s = list[i];
    onPiece?.(s);
    app.audio.say(s.text, s.lang, { onEnd: () => setTimeout(() => step(i + 1), 120) });
  };
  step(0);
}

export function stopSpeaking(app: App): void {
  speakSeq++;
  quiet?.(null);
  quiet = null;
  app.audio.stopSay();
}

// ───────────── subject look ─────────────

export const SUBJECT_TONE: Record<string, Tone> = { mate: 'sky', espanol: 'coral', ingles: 'lilac', ciencias: 'leaf' };
export const subjectTone = (s: SubjectId | string | undefined): Tone => (s && SUBJECT_TONE[s]) || 'honey';
const SUBJECT_ICON: Record<string, IconName> = { mate: 'mate', espanol: 'espanol', ingles: 'ingles', ciencias: 'ciencias' };
export const subjectIcon = (s: SubjectId | string | undefined): IconName => (s && SUBJECT_ICON[s]) || 'book';

// ───────────── choices ─────────────

export function choiceText(c: ChoiceLike | undefined): string {
  if (c === undefined) return '';
  const n = normalizeChoice(c);
  return n.text ?? visualText(n.visual);
}

/** Text and/or picture of an option, a card or a tile. */
export function ChoiceView({ c, size = 'md', class: cls }: { c: Choice; size?: VisualSize; class?: string }) {
  const hasText = !!c.text, words = useWholeWords(c.text);
  const long = hasText && c.text!.split(/\s+/).some(w => [...w].length > 7); // the picture beside it makes room
  return (
    <span class={cx('s-lchoice', hasText && c.visual && 's-lchoice--both', long && 'has-long', !hasText && 's-lchoice--pic', c.visual && `has-${c.visual.kind}`, cls)}>
      {c.visual && <Visual v={c.visual} size={size} />}
      {hasText && <span ref={words} class={cx('s-lchoice__text', /^[.,!?'’]$/.test(c.text!.trim()) && 'is-mark')}>{c.text}</span>}
    </span>
  );
}

/** A round speaker button (52 px) that reads something aloud. */
export function SpeakerButton({ onSpeak, label = 'Escuchar', size = 'md', class: cls }: { onSpeak: () => void; label?: string; size?: 'md' | 'lg'; class?: string }) {
  return (
    <button
      type="button"
      class={cx('s-lspeak', `s-lspeak--${size}`, cls)}
      aria-label={label}
      title={label}
      onClick={e => { e.stopPropagation(); uiSound('tap'); onSpeak(); }}
    >
      <Icon name="speaker" size={size === 'lg' ? 30 : 26} />
    </button>
  );
}

/**
 * A little wooden game tile (letters, words, numbers): a face over a darker lip; `lifted` tilts it up.
 * `ghost` keeps its place in a pool once it was moved away.
 */
export function Tile({ children, onTap, lifted, ghost, state, disabled, label, class: cls, tone }: {
  children: ComponentChildren; onTap?: () => void; lifted?: boolean; ghost?: boolean; state?: 'right' | 'wrong' | null;
  disabled?: boolean; label?: string; class?: string; tone?: Tone;
}) {
  return (
    <button
      type="button"
      class={cx('s-ltile', lifted && 'is-lifted', ghost && 'is-ghost', state && `is-${state}`, tone && `tone-${tone}`, cls)}
      disabled={disabled || ghost}
      aria-label={label}
      aria-pressed={lifted || undefined}
      onClick={() => { if (!onTap) return; uiSound('tap'); onTap(); }}
    >
      <span class="s-ltile__face">{children}</span>
    </button>
  );
}

// ───────────── right answers as text ─────────────

/** Language of a question's prompt (for True/False labels). */
export const promptLangOf = (q: Question, fallback: 'es' | 'en'): 'es' | 'en' => q.lang ?? fallback;

const fmtNum = (n: number): string => (Number.isFinite(n) ? formatNumber(n).replace(/^-/, '−') : String(n));

/** The two cards of a true or false question, or of a yes or no one. */
export const tfWord = (v: boolean, en: boolean, yes: boolean): string => (yes ? (v ? (en ? 'Yes' : 'Sí') : 'No') : en ? (v ? 'True' : 'False') : v ? 'Verdadero' : 'Falso');

/** The right answer (`correct`, in checkAnswer's shape) as one short readable line; '' when there is none. */
export function answerText(q: Question, correct: unknown, promptLang: 'es' | 'en' = 'es'): string {
  try {
    switch (q.type) {
      case 'mcq': return typeof correct === 'number' ? choiceText(q.options[correct]) : '';
      case 'tf': return typeof correct === 'boolean' ? tfWord(correct, promptLangOf(q, promptLang) === 'en', q.words === 'yes') : '';
      case 'match': return Array.isArray(correct) ? q.pairs.map((p, i) => `${choiceText(p.left)} → ${choiceText(q.pairs[correct[i] as number]?.right)}`).join(' · ') : '';
      case 'order': return Array.isArray(correct) ? correct.join(' ') : '';
      case 'fill': {
        if (!Array.isArray(correct)) return '';
        const parts = q.text.split(/_{3,}/);
        return parts.map((p, i) => p + (i < correct.length ? String(correct[i]) : '')).join('').trim();
      }
      case 'spell': return typeof correct === 'string' ? correct : '';
      case 'number': return typeof correct === 'number' ? fmtNum(correct) + (q.unit ? ` ${q.unit}` : '') : String(correct ?? '');
      case 'sort': {
        if (!Array.isArray(correct)) return '';
        return q.groups.map(g => `${g.label}: ${g.items.map(choiceText).join(', ')}`).join(' · ');
      }
      default: return '';
    }
  } catch {
    return '';
  }
}

/** A quest title without its "Aprende: " / "Repasa: " start (for "Estudiar: …"). */
export function shortTitle(title: string): string {
  return title.replace(/^(Aprende|Repasa|Examen|Practica)\s*:\s*/i, '');
}
