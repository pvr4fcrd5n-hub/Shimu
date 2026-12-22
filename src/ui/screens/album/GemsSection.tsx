/** Álbum → Hallazgos, last section: the twelve gems of Cuarzo's geodes. A touch says the name in both languages. */
import { useState } from 'preact/hooks';
import { geodes } from '../../../core/selectors';
import type { GemId } from '../../../core/geodes';
import { GEM_WORDS } from '../../../data/gems';
import { useApp, useProfileId, useSave } from '../../app/context';
import { Icon, ProgressBar, cx, uiSound } from '../../kit';
import { GemPic } from '../geodes/GemPic';
import { sayGem } from '../geodes/voice';

function Gem({ id, n, index }: { id: GemId; n: number; index: number }) {
  const app = useApp(), w = GEM_WORDS[id];
  const [hop, setHop] = useState(0);
  const delay = { animationDelay: `${Math.min(index, 14) * 25}ms` };
  if (!n) return (
    <div class="s-album__find is-missing" style={delay} aria-label="Por descubrir en las geodas de Cuarzo">
      <span class="s-album__find-tile"><GemPic id={id} missing size={80} /></span>
      <span class="s-album__find-name">???</span>
      <span class="s-album__find-where"><Icon name="geode" size={18} /><span class="s-album__where-list"><span>Geodas</span></span></span>
    </div>
  );
  return (
    <button type="button" class="s-album__find" style={delay} onClick={() => { uiSound('tap'); setHop(h => h + 1); sayGem(app, id); }} aria-label={`${w.es}. En inglés: ${w.en}. Escuchar`}>
      <span class={cx('s-album__find-tile', hop > 0 && 'is-hop')} key={hop}><GemPic id={id} size={80} /></span>
      <span class="s-album__find-name">{w.es}</span>
      <span class={cx('s-album__find-en', w.en.length >= 7 && !w.en.includes(' ') && 'is-long')} lang="en"><Icon name="speaker" size={w.en.length >= 7 ? 16 : 18} mono />{w.en}</span>
    </button>
  );
}

export function GemsSection() {
  const pid = useProfileId(), info = useSave((s, env) => (pid ? geodes(s, env, pid) : null), [pid]);
  if (!info) return null;
  const total = info.gems.length;
  return (
    <section class="s-album__sec" aria-label="Gemas" data-tag="gemas">
      <header class="s-album__sec-head">
        <span class="s-album__sec-icon tone-lilac"><Icon name="gem" size={30} /></span>
        <h3 class="s-album__sec-title">Gemas</h3>
        <ProgressBar value={info.found} max={total} tone="sky" size="sm" class="s-album__sec-bar" ariaLabel={`Gemas: ${info.found} de ${total}`} />
        <span class="s-album__sec-count">{info.found}/{total}</span>
      </header>
      <div class="s-album__grid">{info.gems.map((g, i) => <Gem key={g.id} id={g.id} n={g.n} index={i} />)}</div>
    </section>
  );
}
