/** After the third stone: the three gems, the stars, what it paid, a new gem with its fact, and what opened. */
import { useEffect } from 'preact/hooks';
import type { GeodeStone, GeodesResult } from '../../../core/geodes';
import { GEMS } from '../../../core/geodes';
import { itemDef } from '../../../data';
import { GEM_WORDS } from '../../../data/gems';
import { Button, Icon, cx, prefersReducedMotion } from '../../kit';
import { ThingTile } from '../bag/things';
import { BOX_ICON, BOX_NAME } from '../quests/shared';
import { GemPic } from './GemPic';
import { Host, Stars } from './bits';

export function GeodesEnd({ innerRef, stones, stars, res, host, onStar, onSay, onGem, onAgain, onClose }: {
  innerRef: { current: HTMLDivElement | null }; stones: readonly GeodeStone[]; stars: number; res: GeodesResult | null; host: string;
  onStar(): void; onSay(): void; onGem(i: number): void; onAgain(): void; onClose(): void;
}) {
  useEffect(() => {
    const calm = prefersReducedMotion(), t = Array.from({ length: calm ? Math.min(1, stars) : stars }, (_, i) => window.setTimeout(onStar, calm ? 100 : 620 + i * 380));
    return () => { for (const x of t) window.clearTimeout(x); };
  }, []);
  const reward = res?.reward, last = res?.fresh.at(-1), prize = res?.prize ? itemDef(res.prize) : undefined;
  return (
    <div class={cx('s-geodes__card s-geodes__end', res?.all && 'is-all')} ref={innerRef} role="dialog" aria-label="Geodas abiertas">
      <h2 class="s-geodes__ribbon"><span>{res?.all ? '¡Las doce gemas!' : stars === 3 ? '¡Golpes perfectos!' : '¡Las tres abiertas!'}</span></h2>
      {res?.all ? (
        <div class="s-geodes__ring">{GEMS.map((id, i) => <span key={id} style={{ '--i': i }}><GemPic id={id} /></span>)}{prize && <span class="s-geodes__crown"><ThingTile item={prize.id} size="lg" label={prize.name} /></span>}</div>
      ) : (
        <div class="s-geodes__trio">
          {stones.map((s, i) => (
            <button key={i} type="button" class={cx(i === 2 && 'is-big', res?.fresh.includes(s.gem) && 'is-new')} style={{ '--i': i, '--g': GEM_WORDS[s.gem].look[2] }} onClick={() => onGem(i)} aria-label={`${GEM_WORDS[s.gem].es}, en inglés ${GEM_WORDS[s.gem].en}`}>
              <GemPic id={s.gem} />{res?.fresh.includes(s.gem) && <i>Nueva</i>}
            </button>
          ))}
        </div>
      )}
      <Stars n={stars} size={46} pop />
      {(!!reward?.pearls || !!reward?.xp || !!reward?.boxes?.length || prize) && (
        <div class="s-geodes__got">
          {!!reward?.pearls && <span><Icon name="pearl" size={24} />+{reward.pearls}</span>}
          {!!reward?.xp && <span>+{reward.xp} XP</span>}
          {(reward?.boxes ?? []).map((b, i) => <span key={i}><Icon name={BOX_ICON[b] ?? 'gift'} size={26} />{BOX_NAME[b] ?? 'Caja'}</span>)}
          {prize && <span><Icon name="gift" size={24} />{prize.name}</span>}
        </div>
      )}
      {last && !res?.all && (
        <p class="s-geodes__fact"><b>{GEM_WORDS[last].es}</b><small>{res!.found} de {GEMS.length} gemas</small><span>{GEM_WORDS[last].fact}</span></p>
      )}
      {res?.levelUp && res.level < res.next && <p class="s-geodes__opened"><Icon name="sparkle" size={24} />¡Se abrió el nivel {res.next}!</p>}
      <Host small text={host} onSay={onSay} />
      <div class="s-geodes__actions">
        <Button variant="primary" size="lg" icon="hammer" block onClick={onAgain}>Otra ronda</Button>
        <Button variant="secondary" size="lg" block onClick={onClose}>Salir</Button>
      </div>
    </div>
  );
}
