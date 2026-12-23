/**
 * The words of a teach card (`TeachCard.words`): a tile each, with its picture, the word and what it means. A touch
 * says it, the tile being said lights up, and the ones already heard keep a little star. Sentences get a row each, and
 * single letters a board of keys.
 */
import { useEffect, useState } from 'preact/hooks';
import type { TeachCard, TeachWord } from '../../../core/types';
import { isLetter, unstar } from '../../../core/learning';
import { Icon, cx } from '../../kit';
import { useWholeWords } from './fit';
import { Said } from './parts';
import { Visual, type VisualSize } from './visuals';

type Shape = 'tiles' | 'rows' | 'keys';
/** A sentence, or something too long for a tile. */
const long = ({ text }: TeachWord): boolean => { const t = unstar(text); return /[.!?]$/.test(t) || [...t].length > 16; };

/** How they are laid out, and how many side by side: on a phone or a tablet, and on a phone on its side (beside the text). */
function layout({ words = [], perRow }: TeachCard): { shape: Shape; phone: number; wide: number } {
  const n = words.length;
  if (n > 2 && words.every(w => isLetter(w.text))) return { shape: 'keys', phone: n <= 5 ? n : 6, wide: n <= 5 ? n : 8 };
  if (n === 1) return { shape: 'tiles', phone: 1, wide: 1 };
  if (words.some(long)) return { shape: 'rows', phone: 1, wide: 1 };
  // (two by two they are pairs: a pair is never broken)
  if (perRow) return { shape: 'tiles', phone: perRow, wide: perRow === 2 && n > 2 && n < 5 ? 4 : perRow };
  return { shape: 'tiles', phone: n <= 3 ? n : n === 4 ? 2 : 3, wide: n <= 4 ? n : n <= 6 ? 3 : n <= 8 ? 4 : 5 };
}

function Tile({ w, lit, heard, size, onSay }: { w: TeachWord; lit: boolean; heard: boolean; size: VisualSize; onSay: () => void }) {
  const text = unstar(w.text), word = useWholeWords(text), means = useWholeWords(w.means);
  return (
    <button type="button" class={cx('s-lw__tile', !w.visual && 'is-plain', lit && 'is-lit', heard && 'is-heard')} onClick={onSay} aria-label={`Escuchar: ${text}${w.means ? `, ${w.means}` : ''}`}>
      {w.visual && <span class={cx('s-lw__pic', `is-${w.visual.kind}`)}><Visual v={w.visual} size={size} /></span>}
      <span class="s-lw__names">
        <span class="s-lw__word" lang="en" ref={word}><Said text={w.text} /></span>
        {w.means && <span class="s-lw__means" ref={means}>{w.means}</span>}
      </span>
      <span class="s-lw__mark" aria-hidden="true"><Icon name={heard ? 'star' : 'speaker'} size={16} /></span>
    </button>
  );
}

export function TeachWords({ card, lit, onSay }: { card: TeachCard; /** The one being said. */ lit: number | null; onSay: (i: number) => void }) {
  const [heard, setHeard] = useState<ReadonlySet<number>>(() => new Set());
  useEffect(() => { if (lit !== null) setHeard(h => (h.has(lit) ? h : new Set(h).add(lit))); }, [lit]);
  const words = card.words ?? [], { shape, phone, wide } = layout(card);
  // short words two by two, and many of them: the picture beside the word, so that they fit
  const beside = shape === 'tiles' && phone === 2 && words.length > 4 && words.every(w => unstar(w.text).length < 9);
  const few = shape === 'rows' && words.length < 4, many = phone === 2 && !beside && words.length > 4;
  const size: VisualSize = words.length === 1 ? 'lg' : (shape === 'rows' && !few) || phone > 3 ? 'sm' : phone === 2 && !beside && !many ? 'lg' : 'md';
  return (
    <div class={cx('s-lw', `s-lw--${shape}`, shape === 'tiles' && `s-lw--${phone}`, beside && 'is-beside', few && 'is-few', many && 'is-many')} style={`--n: ${phone}; --w: ${wide}`}>
      {words.map((w, i) => <Tile key={i} w={w} lit={lit === i} heard={heard.has(i)} size={size} onSay={() => onSay(i)} />)}
    </div>
  );
}
