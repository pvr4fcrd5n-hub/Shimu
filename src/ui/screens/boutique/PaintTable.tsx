/** Pintar (a tab of the Boutique): the craft table. Choose one of your pieces and the Taller de color opens (`dye`). */
import { useMemo, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { drawId, dyeOf, dyeParts } from '../../../core/dye';
import { wardrobe } from '../../../core/selectors';
import type { OutfitSlot } from '../../../core/types';
import { DYES } from '../../../data/dyes';
import { useApp, useProfile, useSave } from '../../app/context';
import { cx, uiSound } from '../../kit';
import { SlotFilter, LazyPic } from './Catalogue';
import { Pot, Splat } from './pots';

const SHOW = [2, 13, 9, 19, 10, 7];

export function PaintTable() {
  const app = useApp();
  const profile = useProfile();
  const all = useSave((s, env) => (s.activeProfile ? wardrobe(s, env, s.activeProfile) : []));
  const [slot, setSlot] = useState<OutfitSlot | null>(null);
  const groups = useMemo(() => all.map(g => ({ slot: g.slot, pieces: g.pieces.filter(p => dyeParts(app.game.data.items[p.item]) > 0) })).filter(g => g.pieces.length), [all]);
  if (!profile) return null;
  // what is worn first: it is what the child has in mind
  const list = groups.filter(g => !slot || g.slot === slot).flatMap(g => g.pieces).sort((a, b) => Number(b.worn) - Number(a.worn));
  return (
    <div class="bq-table">
      <div class="bq-table__top">
        <span class="bq-table__pots" aria-hidden="true">{SHOW.map((n, i) => <Pot key={n} hex={DYES.find(d => d.n === n)!.hex} size={i % 2 ? 38 : 44} />)}</span>
        <p><b>¿Qué quieres pintar?</b><span>Probar colores es gratis. Cada parte que pintes cuesta {CONFIG.dye.perPart} perlas.</span></p>
      </div>
      <SlotFilter slots={groups.map(g => g.slot)} value={slot} onChange={setSlot} />
      <div class="bq-grid bq-grid--paint">
        {list.map((p, i) => {
          const def = app.game.data.items[p.item]!, id = drawId(profile, p.item), painted = dyeOf(profile, p.item) > 0;
          return (
            <button type="button" key={p.item} class={cx('bq-sheet', painted && 'is-painted')} style={{ '--tilt': `${[-1.4, 0.9, -0.5, 1.5][i % 4]}deg` } as Record<string, string>}
              onClick={() => { uiSound('tap'); app.ui.open('dye', { item: p.item }); }} aria-label={`Pintar ${p.name}${painted ? ', ya tiene tus colores' : ''}`} data-paint={p.item}>
              <LazyPic item={id} size={82} tone="paper">{painted && <span class="bq-sheet__mark"><Splat hex={DYES.find(d => d.n === firstDye(dyeOf(profile, p.item)))?.hex ?? '#E86A9E'} /></span>}</LazyPic>
              <span class="bq-card__name">{def.name}</span>
              {p.worn && <span class="bq-sheet__on">En uso</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The first colour of a paint (its splash on the card). */
const firstDye = (packed: number): number => { let n = packed; while (n > 0 && n % CONFIG.dye.base === 0) n = Math.floor(n / CONFIG.dye.base); return n % CONFIG.dye.base; };
