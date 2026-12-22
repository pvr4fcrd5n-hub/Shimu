/**
 * One stone. On top, a plate with its number, very big; below, what it has so far in blocks, and the hammers.
 * When it opens, the same card tells the gem's name in both languages and whether it could be done with fewer blows.
 */
import type { GeodeStone } from '../../../core/geodes';
import { fewest, figures } from '../../../core/geodes';
import { GEM_WORDS } from '../../../data/gems';
import { Button, Icon, IconButton, cx } from '../../kit';
import { Blocks } from './Blocks';
import { GemPic } from './GemPic';
import { HammerPic, Host, StonePic, TOOL_LOOK } from './bits';

export type StoneState = 'play' | 'over' | 'opening' | 'open';

export function StonePlate({ innerRef, stones, at, state, onSay }: { innerRef: { current: HTMLDivElement | null }; stones: readonly GeodeStone[]; at: number; state: StoneState; onSay(): void }) {
  const s = stones[at]!, open = state === 'open', { kind, text } = s.say;
  return (
    <div class="s-geodes__plate" ref={innerRef} key={at}>
      <div class="s-geodes__target" data-kind={kind} data-target={s.target}>
        <small>{s.from ? <>Ya tiene {figures(s.from)}. Se abre con</> : 'Se abre con'}</small>
        <div>
          <b lang={kind === 'english' ? 'en' : undefined}>{text}</b>
          {open && kind !== 'number' && <strong>= {figures(s.target)}</strong>}
          {!open && kind !== 'number' && <IconButton icon="speaker" label={kind === 'english' ? 'Escuchar en inglés' : 'Escuchar'} onClick={onSay} />}
        </div>
      </div>
      <ol class="s-geodes__three" aria-label={`Piedra ${at + 1} de ${stones.length}`}>
        {stones.map((q, i) => <li key={i} class={cx(i === at && 'is-now', i === stones.length - 1 && 'is-big', (i < at || (i === at && open)) && 'is-open')}>{i < at || (i === at && open) ? <GemPic id={q.gem} /> : <StonePic state={i === at ? 'next' : 'closed'} />}{i === stones.length - 1 && q.fresh && i >= at && !open && <Icon name="sparkle" size={20} />}</li>)}
      </ol>
    </div>
  );
}

/** 10 + 10 + 1, or 3 × 100 + 4 × 10 when they are many. */
export function sumText(blows: readonly number[]): string {
  if (blows.length <= 8) return blows.map(figures).join(' + ');
  return [...new Set(blows)].map(t => { const n = blows.filter(b => b === t).length; return n > 1 ? `${n} × ${figures(t)}` : figures(t); }).join(' + ');
}

export function StonePanel({ innerRef, stone, hits, state, help, first, host, over, onHit, onUndo, onNext, onGem, onHost }: {
  innerRef: { current: HTMLDivElement | null }; stone: GeodeStone; hits: readonly number[]; state: StoneState; help: boolean; first: boolean;
  host: string; over: { target: number; had: number } | null;
  onHit(by: number): void; onUndo(): void; onNext(): void; onGem(): void; onHost(): void;
}) {
  const total = stone.from + hits.reduce((a, b) => a + b, 0), best = fewest(stone.target - stone.from, stone.tools), star = hits.length <= best.length, w = GEM_WORDS[stone.gem];
  return (
    <div class="s-geodes__card s-geodes__work" ref={innerRef} data-state={state} data-total={total} data-target={stone.target}>
      {state !== 'open' ? (
        <>
          <div class="s-geodes__have">
            {over && !hits.length
              ? <p class="s-geodes__oops" role="status"><b>¡Uy!</b> Era {figures(over.target)} y llevábamos {figures(over.had)}. Otra vez.</p>
              : <p class="s-geodes__sum"><span>Llevas</span><b key={total} class={cx(state === 'opening' && 'is-there')}>{figures(total)}</b></p>}
            {!(over && !hits.length) && <button type="button" class="s-geodes__undo" disabled={!hits.length || state !== 'play'} onClick={onUndo}><Icon name="back" size={22} /><span>Quitar un golpe</span></button>}
          </div>
          <Blocks target={stone.target} from={stone.from} tools={stone.tools} hits={hits} help={help && state !== 'over'} falling={state === 'over'} />
          {over && !hits.length ? <Host small text={host} onSay={onHost} />
            : <p class="s-geodes__hint">{help ? 'Las sombras te dicen qué falta.' : first && !hits.length ? 'Toca los martillos: cada uno cuenta diferente.' : ' '}</p>}
          <div class={cx('s-geodes__tools', `is-${stone.tools.length}`, stone.tools[0]! >= 100 && 'is-tall')} role="group" aria-label="Martillos">
            {stone.tools.map(t => <Tool key={t} by={t} n={hits.filter(h => h === t).length} off={state !== 'play'} onHit={onHit} />)}
          </div>
        </>
      ) : (
        <div class="s-geodes__gem" style={{ '--g': w.look[2] }}>
          <div class="s-geodes__name">
            <span class="s-geodes__jewel"><GemPic id={stone.gem} />{star && <i><Icon name="star" size={42} /></i>}</span>
            <div>
              {stone.fresh && <em>¡Gema nueva!</em>}
              <b>{w.es}</b>
              <button type="button" class="s-geodes__en" lang="en" onClick={onGem} aria-label={`Escuchar: ${w.es}, ${w.en}`}><Icon name="speaker" size={24} />{w.en}</button>
            </div>
          </div>
          <p class="s-geodes__how">{star ? <><b>¡Con {hits.length} golpes!</b> No se puede con menos.</> : <><b>¡Con {hits.length} golpes!</b> También se podía con {best.length}:<span>{sumText(best)}</span></>}</p>
          <Host small text={host} onSay={onHost} />
          <Button variant="primary" size="lg" iconRight="next" block onClick={onNext}>Seguir</Button>
        </div>
      )}
    </div>
  );
}

function Tool({ by, n, off, onHit }: { by: number; n: number; off: boolean; onHit(by: number): void }) {
  const [c, deep, light] = TOOL_LOOK[by]!;
  return (
    <button type="button" class="s-geodes__tool" data-tool={by} aria-disabled={off} style={{ '--c': c, '--d': deep, '--l': light }} aria-label={`Martillo de ${figures(by)}`}
      onPointerDown={e => { if (e.button === 0) { e.preventDefault(); onHit(by); } }} onClick={e => { if (e.detail === 0) onHit(by); }}>
      <span class="s-geodes__swing" key={n}><HammerPic by={by} /></span>
      <b>{figures(by)}</b>
    </button>
  );
}
