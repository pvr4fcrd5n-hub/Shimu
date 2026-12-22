/**
 * Pieces shared by the lesson screen and its widgets: reading aloud (a queue of `Speak`s in their own
 * languages), the subject's colour and icon, a choice drawn as text and/or picture, the speaker
 * button, the wooden letter/word tile, and readable texts for right answers.
 */
import type { ComponentChildren } from 'preact';
import type { Choice, ChoiceLike, NpcId, Question, Speak, SubjectId } from '../../../core/types';
import { normalizeChoice } from '../../../core/learning';
import type { App } from '../../app/context';
import { Icon, cx, formatNumber, uiSound, type IconName, type Tone } from '../../kit';
import { byTeacher } from '../../spoken';
import { Visual, visualText, type VisualSize } from './visuals';

// ───────────── reading aloud ─────────────

let speakSeq = 0;

/**
 * Read a list of texts one after another, each in its own language (speakOf gives them). Respects
 * the voice setting like `app.say`. A new call replaces whatever was being read. `teacher`: the friend on
 * the screen, whose voice says what is in Spanish.
 */
export function speakAll(app: App, list: Speak[], teacher?: NpcId): void {
  const id = ++speakSeq;
  if (!app.game.store.get().settings.voice || !list.length) { app.audio.stopSay(); return; }
  const step = (i: number): void => {
    if (id !== speakSeq || i >= list.length) return;
    const s = byTeacher(list[i], teacher);
    app.audio.say(s.text, s.lang, { who: s.who, onEnd: () => setTimeout(() => step(i + 1), 120) });
  };
  step(0);
}

export function stopSpeaking(app: App): void {
  speakSeq++;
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
  const hasText = !!c.text;
  return (
    <span class={cx('s-lchoice', hasText && c.visual && 's-lchoice--both', !hasText && 's-lchoice--pic', cls)}>
      {c.visual && <Visual v={c.visual} size={size} />}
      {hasText && <span class="s-lchoice__text">{c.text}</span>}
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

/** The right answer (`correct`, in checkAnswer's shape) as one short readable line; '' when there is none. */
export function answerText(q: Question, correct: unknown, promptLang: 'es' | 'en' = 'es'): string {
  try {
    switch (q.type) {
      case 'mcq': return typeof correct === 'number' ? choiceText(q.options[correct]) : '';
      case 'tf': return typeof correct === 'boolean' ? (promptLangOf(q, promptLang) === 'en' ? (correct ? 'True' : 'False') : (correct ? 'Verdadero' : 'Falso')) : '';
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
