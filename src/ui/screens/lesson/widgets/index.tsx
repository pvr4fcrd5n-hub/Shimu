/** One answer widget per presentation kind (src/core/learning/present.ts). */
import type { Presentation } from '../../../../core/learning';
import type { ChoiceLike, Lang, Question } from '../../../../core/types';
import { FillWidget } from './Fill';
import { MatchWidget } from './Match';
import { McqWidget } from './Mcq';
import { MemoryWidget } from './Memory';
import { NumberWidget } from './NumberPad';
import { OrderWidget } from './Order';
import { SortWidget } from './Sort';
import { SpellWidget } from './Spell';
import { TfWidget } from './Tf';
import type { WidgetProps } from './types';

export interface AnswerWidgetProps {
  p: Presentation;
  q: Question;
  big: boolean;
  locked: boolean;
  result: { ok: boolean; correct: unknown } | null;
  promptLang: Lang;
  targetLang: Lang;
  onChange(answer: unknown): void;
  onSubmit(answer: unknown): void;
  speakChoice(c: ChoiceLike): void;
  entryKey?: string;
}

export function AnswerWidget(props: AnswerWidgetProps) {
  const { p, q } = props;
  if (p.type !== q.type) return null;
  // the presentation and the question always share a type (checked above)
  const w = props as unknown as WidgetProps<never>;
  switch (p.type) {
    case 'mcq': return <McqWidget {...(w as unknown as WidgetProps<'mcq'>)} />;
    case 'tf': return <TfWidget {...(w as unknown as WidgetProps<'tf'>)} />;
    case 'match': return <MatchWidget {...(w as unknown as WidgetProps<'match'>)} />;
    case 'order': return <OrderWidget {...(w as unknown as WidgetProps<'order'>)} />;
    case 'fill': return <FillWidget {...(w as unknown as WidgetProps<'fill'>)} />;
    case 'spell': return <SpellWidget {...(w as unknown as WidgetProps<'spell'>)} />;
    case 'number': return <NumberWidget {...(w as unknown as WidgetProps<'number'>)} />;
    case 'sort': return <SortWidget {...(w as unknown as WidgetProps<'sort'>)} />;
    case 'memory': return <MemoryWidget {...(w as unknown as WidgetProps<'memory'>)} />;
    default: return null;
  }
}

/** The widget answers by itself (no "Comprobar" button). */
export const selfSubmitting = (p: Presentation): boolean => p.type === 'memory';
