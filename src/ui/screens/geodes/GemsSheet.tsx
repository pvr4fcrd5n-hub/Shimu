/** "Mis gemas": the twelve, the found ones big and shining, the rest in shadow. A touch says the name in both languages. */
import { useState } from 'preact/hooks';
import type { GemId } from '../../../core/geodes';
import type { GeodesInfo } from '../../../core/selectors';
import { GEM_WORDS } from '../../../data/gems';
import { useApp } from '../../app/context';
import { Icon, Sheet, cx, uiSound } from '../../kit';
import { GemPic } from './GemPic';
import { hush, sayGem } from './voice';

export function GemsSheet({ open, info, onClose }: { open: boolean; info: GeodesInfo; onClose(): void }) {
  const app = useApp();
  const [pick, setPick] = useState<GemId | null>(null), [hop, setHop] = useState(0);
  const touch = (id: GemId): void => { uiSound('tap'); app.audio.sfx('geodeGem', { gain: 0.5 }); setPick(id); setHop(h => h + 1); sayGem(app, id); };
  const close = (): void => { hush(app); setPick(null); onClose(); };
  const left = info.gems.length - info.found;
  return (
    <Sheet open={open} onClose={close} title={`Mis gemas · ${info.found} de ${info.gems.length}`} icon="gem" iconTone="lilac" size="lg" class="s-geodes-gems">
      <p class="s-geodes-gems__fact" aria-live="polite">
        {pick ? <span key={pick}>{GEM_WORDS[pick].fact}</span> : left ? <span>Toca una para oír su nombre. Las que faltan te esperan en las piedras grandes.</span> : <span>¡Las tienes todas! Brillan alrededor del Gran Cristal.</span>}
      </p>
      <div class="s-geodes-gems__grid">
        {info.gems.map(({ id, n }) => (n > 0 ? (
          <button key={id} type="button" class={cx('s-geodes-gems__gem', pick === id && 'is-on')} style={{ '--g': GEM_WORDS[id].look[2] }} onClick={() => touch(id)} aria-label={`${GEM_WORDS[id].es}, en inglés ${GEM_WORDS[id].en}. Tienes ${n}`}>
            <span key={pick === id ? hop : 0} class={cx('s-geodes-gems__pic', pick === id && 'is-hop')}><GemPic id={id} /></span>
            <b>{GEM_WORDS[id].es}</b>
            <em lang="en"><Icon name="speaker" size={18} mono />{GEM_WORDS[id].en}</em>
            {n > 1 && <i>×{n}</i>}
          </button>
        ) : (
          <div key={id} class="s-geodes-gems__gem is-missing" aria-label="Una gema por descubrir"><span class="s-geodes-gems__pic"><GemPic id={id} missing /></span><b>???</b></div>
        )))}
      </div>
    </Sheet>
  );
}
