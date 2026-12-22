/** After the race: the place, the stars one by one, what it paid, and what was missed with its answer. */
import { useEffect } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import type { RaceGate } from '../../../core/race';
import { RACE_PLANETS } from '../../../data/race';
import type { RaceShow } from '../../../engine/api';
import { useThumb } from '../../app/context';
import { Button, Icon, IconButton, cx, prefersReducedMotion } from '../../kit';
import { BOX_ICON, BOX_NAME } from '../quests/shared';
import type { RaceOver } from '../Race';
import { Face, Stars } from './bits';

const TITLES = ['', '¡Primer lugar!', '¡Segundo lugar!', '¡Tercer lugar!', '¡Qué carrera!'];
type Line = { text: string; lang: 'es' | 'en' };
/** What the little speaker of a missed question reads: the English word, or the question with its answer. */
const aloud = (g: RaceGate): Line => g.after ?? (g.answer.includes('=') ? { text: g.answer, lang: 'es' } : { text: `${(g.say?.text ?? g.prompt).replace(/[.\s]+$/, '')}: ${g.options[g.right]}`, lang: g.say?.lang ?? 'es' });

/** The question with its answer, and the answer a little stronger. */
function Answer({ g }: { g: RaceGate }) {
  const good = g.options[g.right], ends = g.answer.endsWith(good);
  return <span>{ends ? g.answer.slice(0, -good.length) : g.answer}{ends && <em>{good}</em>}</span>;
}

export function RaceEndCard({ innerRef, over, show, missed, onSay, onStar, onAgain, onOther, onClose }: {
  innerRef: { current: HTMLDivElement | null }; over: RaceOver; show: RaceShow; missed: RaceGate[];
  onSay(l: Line): void; onStar(): void; onAgain(): void; onOther(): void; onClose(): void;
}) {
  const { res, order, bolts, place, right } = over, stars = res?.stars ?? 1;
  const me = useThumb({ kind: 'avatar', avatar: show.you.avatar, outfit: show.you.outfit, size: 128, pose: 'bust' });
  useEffect(() => {
    const calm = prefersReducedMotion();
    const t = Array.from({ length: calm ? 1 : stars }, (_, i) => window.setTimeout(onStar, calm ? 100 : 620 + i * 380));
    return () => { for (const x of t) window.clearTimeout(x); };
  }, []);
  const reward = res?.reward;
  return (
    <div class="s-race__card s-race__end" ref={innerRef} role="dialog" aria-label={TITLES[place]}>
      <h2 class={cx('s-race__ribbon', `is-p${place}`)}><span>{TITLES[place]}</span></h2>
      <ol class="s-race__podium">
        {order.map((who, i) => (
          <li key={who} class={cx(who === 'me' && 'is-me', `is-p${i + 1}`)}><span>{who === 'me' ? me && <img src={me} alt="" draggable={false} /> : <Face who={who} />}</span><b>{i + 1}</b></li>
        ))}
      </ol>
      <Stars n={stars} size={52} pop />
      <div class="s-race__got">
        <span><Icon name="check" size={24} />{right} de {CONFIG.race.questions}</span>
        <span><Icon name="bolt" size={24} />{bolts}</span>
        {!!reward?.pearls && <span class="is-paid"><Icon name="pearl" size={24} />+{reward.pearls}</span>}
        {!!reward?.xp && <span class="is-paid"><Icon name="xp" size={24} />+{reward.xp}</span>}
        {(reward?.boxes ?? []).map((b, i) => <span class="is-paid" key={i}><Icon name={BOX_ICON[b] ?? 'gift'} size={24} />{BOX_NAME[b] ?? 'Caja'}</span>)}
      </div>
      {!!res?.opened.length && <p class="s-race__opened"><Icon name="sparkle" size={24} />{res.opened.length > 1 ? `¡Se abrieron ${res.opened.length} planetas!` : `¡Se abrió ${RACE_PLANETS[res.opened[0]!].name}!`}</p>}
      {missed.length > 0 && (
        <div class="s-race__missed">
          <h3>Para la próxima</h3>
          <ul>
            {missed.map(g => <li key={g.key}><Answer g={g} /><IconButton icon="speaker" label={`Escuchar: ${g.answer}`} onClick={() => onSay(aloud(g))} /></li>)}
          </ul>
        </div>
      )}
      <div class="s-race__actions">
        <Button variant="primary" size="lg" icon="cart" block onClick={onAgain}>Otra carrera</Button>
        <div>
          <Button variant="secondary" size="md" block onClick={onOther}>{res?.opened.length ? 'Planeta nuevo' : 'Otro planeta'}</Button>
          <Button variant="secondary" size="md" block onClick={onClose}>Salir</Button>
        </div>
      </div>
    </div>
  );
}
