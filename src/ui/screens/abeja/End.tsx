/** The jar is full: its stars, what it paid, something to wear when it brings one, the words of the round, and what opened. */
import type { BeeResult, BeeRound, BeeTurn } from '../../../core/bee';
import { itemDef } from '../../../data';
import { BEE_HOST, type BeeWord } from '../../../data/beeWords';
import { useThumb } from '../../app/context';
import { Button, Icon, cx } from '../../kit';
import { useWholeWords } from '../lesson/fit';
import { ThingTile } from '../bag/things';
import { Got, Host, Ribbon, Stars, useStarSounds } from '../cuarzo/parts';
import { Jar } from './art';

function Word({ word, onSay }: { word: BeeWord; onSay(): void }) {
  const pic = useThumb({ kind: 'thing', is: word.is, size: 76 }), name = useWholeWords(word.w), means = useWholeWords(word.es);
  return <li><button type="button" onClick={onSay} aria-label={`${word.w}: ${word.es}`}><i>{pic && <img src={pic} alt="" draggable={false} />}</i><b lang="en" ref={name}>{word.w}</b><small ref={means}>{word.es}</small></button></li>;
}

export function BeeEnd({ turns, level, res, line, onSay, onWord, onAgain, onShelf, onClose }: {
  turns: readonly BeeTurn[]; level: BeeRound; res: BeeResult | null; line: string;
  onSay(): void; onWord(w: BeeWord): void; onAgain(): void; onShelf(): void; onClose(): void;
}) {
  const stars = res?.stars ?? 1, prize = res?.prize ? itemDef(res.prize) : undefined, more = !!res?.levelUp && res.next > res.level;
  useStarSounds(stars);
  // (five in a row are narrow: with a long word, three and two)
  const long = turns.length < 6 && turns.some(t => t.word.w.length > 6);
  return (
    <div class={cx('cz-card cz-end s-abeja__card s-abeja__end', level === 'concurso' && 'is-gold')} role="dialog" aria-label="Frasco lleno">
      <Ribbon tone={level === 'concurso' ? 'pink' : 'gold'}>{level === 'concurso' ? '¡Gran Concurso!' : stars === 3 ? '¡Miel perfecta!' : '¡Frasco lleno!'}</Ribbon>
      <div class="s-abeja__won">
        <Jar n={level === 'concurso' ? '★' : level} k={1} gold={level === 'concurso'} />
        <div><Stars n={stars} size={42} pop /><Got reward={res?.reward ?? null} /></div>
        {prize && <span class="s-abeja__prize"><ThingTile item={prize.id} size="md" isNew /><b>{prize.name}</b></span>}
      </div>
      <ul class={cx('s-abeja__words', turns.length > 5 && 'is-many', long && 'is-long')}>{turns.map(t => <Word key={t.word.w} word={t.word} onSay={() => onWord(t.word)} />)}</ul>
      {res?.opened ? <p class="s-abeja__opened"><Icon name="trophy" size={24} />¡Se abrió el Gran Concurso!</p> : more && <p class="s-abeja__opened"><Icon name="sparkle" size={24} />¡Se abrió el frasco {res!.next}!</p>}
      <button type="button" class="s-abeja__host" onClick={onSay} aria-label={`Miss Robin dice: ${line}`}><Host small npc={BEE_HOST} text={line} /></button>
      <div class="cz-actions">
        <Button size="lg" icon="flower" block onClick={onAgain}>{more ? `Al frasco ${res!.next}` : 'Otra vez'}</Button>
        <div><Button variant="secondary" size="lg" onClick={onShelf}>Ver frascos</Button><Button variant="secondary" size="lg" onClick={onClose}>Salir</Button></div>
      </div>
    </div>
  );
}
