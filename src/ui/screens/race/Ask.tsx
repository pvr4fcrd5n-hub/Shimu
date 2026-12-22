/** The question over the road: the prompt and what the bubble of each lane says, in the lane's colour. */
import type { RaceGate } from '../../../core/race';
import { useThumb } from '../../app/context';
import { Icon, cx } from '../../kit';

/** `lane` null: not answered yet. */
export interface Asked { gate: number; lane: 0 | 1 | 2 | null; ok: boolean }

const LANES = ['izquierda', 'en medio', 'derecha'];

/** Letters of the longest word: a word is never cut in two, it is written smaller. */
const widest = (o: string): number => Math.max(...o.split(' ').map(w => w.length), o.length / 2 + 1);

/** Touching an answer drives to its lane (that is what a child does first). */
export function AskCard({ gate, asked, onLane }: { gate: RaceGate; asked: Asked; onLane(lane: 0 | 1 | 2): void }) {
  const done = asked.lane !== null;
  const item = gate.pic && 'item' in gate.pic ? gate.pic.item : null;
  const src = useThumb(item ? { kind: 'item', item, size: 160 } : null);
  return (
    <div class={cx('s-race__ask', done && 'is-done', gate.prompt.length > 24 && 'is-long')} aria-live="polite">
      <div class="s-race__prompt">
        {gate.pic && <span class="s-race__pic">{item ? src && <img src={src} alt="" draggable={false} /> : 'emoji' in gate.pic ? gate.pic.emoji : null}</span>}
        <p>{gate.cap && <small>{gate.cap}</small>}{gate.prompt && <b>{gate.prompt}</b>}</p>
      </div>
      <div class="s-race__chips">
        {gate.options.map((o, i) => (
          <span key={i} class={cx('s-race__chip', `is-l${i}`, done && i === gate.right && 'is-right', done && i !== gate.right && 'is-gone', widest(o) > 7 ? 'is-long' : widest(o) > 5 && 'is-mid')} onPointerDown={done ? undefined : () => onLane(i as 0 | 1 | 2)} aria-label={`${LANES[i]}: ${o}`}>
            <b>{o}</b>{done && i === gate.right && <i><Icon name="star" size={26} /></i>}
          </span>
        ))}
      </div>
      {/* under the card, so that nothing in it moves at the moment of the answer */}
      {done && <em class={cx('s-race__was', asked.ok && 'is-ok')}>{asked.ok ? '¡Sí!' : `Era ${gate.options[gate.right]}`}</em>}
    </div>
  );
}
