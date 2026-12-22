/** A clue of the notebook: a little card held with tape. */
import type { Clue } from '../../../data/campaign/types';
import { Icon } from '../../kit';
import './clue.css';

export function ClueCard({ clue, i = 0 }: { clue: Clue; i?: number }) {
  return (
    <div class="t-clue" role="listitem" data-clue={clue.id} style={{ '--turn': `${[-1.6, 1.3, -0.7, 1.9][i % 4]}deg`, '--tape': `var(--c-${['lemon', 'sky', 'rose', 'mint'][i % 4]})` }}>
      <Icon name={clue.icon} size={36} /><p>{clue.text}</p>
    </div>
  );
}
