import type { Presentation } from '../../../../core/learning';
import type { ChoiceLike, Lang, Question } from '../../../../core/types';

/** What every answer widget gets from the lesson screen. */
export interface WidgetProps<T extends Presentation['type']> {
  p: Extract<Presentation, { type: T }>;
  q: Extract<Question, { type: T }>;
  /** 'peque' player: bigger tiles and type. */
  big: boolean;
  /** Answered (or the lesson is busy): no more input. */
  locked: boolean;
  /** After an answer that is revealed: right or wrong, and the right answer in checkAnswer's shape. */
  result: { ok: boolean; correct: unknown } | null;
  promptLang: Lang;
  targetLang: Lang;
  /** The answer as it stands, already in the question's original order (null = not ready for "Comprobar"). */
  onChange(answer: unknown): void;
  /** Widgets that finish by themselves (memory) answer directly. */
  onSubmit(answer: unknown): void;
  /** Read an option aloud (its `say`, or its text in the target language). */
  speakChoice(c: ChoiceLike): void;
  /** Changes with every question on screen (the sum in columns shares its boxes with the picture through it). */
  entryKey?: string;
}

export const NOT_READY = null;
