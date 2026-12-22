/**
 * "Inventa tu agua": any of the waters known, as much as one likes, with everything; somebody of the line drinks it and
 * Nana Coco tells what she thinks. Eight mixtures are secret recipes, and her notebook keeps the ones that were found.
 * The fruits are changed on the counter without losing what is in the glass (`set` without guests: only the jars).
 */
import { useEffect, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { FLAVORS, RECIPES, emptyDrink, marksIn, type AguasInfo, type Drink, type FlavorId, type RecipeId } from '../../../core/aguas';
import type { Reward } from '../../../core/types';
import type { AguaCue } from '../../../engine/api';
import { AGUAS_HOST, AGUA_FLAVORS, AGUA_RECIPES, AGUA_SAY, AGUA_UI } from '../../../data/aguas';
import { useApp } from '../../app/context';
import { Button, IconButton, Sheet, cx } from '../../kit';
import { Got, Host, Ribbon } from '../cuarzo/parts';
import { DropArt, GlassArt } from './art';
import { JarTags, Tray, type Ref } from './serve';

export interface MixState { drink: Drink; jars: FlavorId[]; step: 'come' | 'pour' | 'drink' | 'told'; full: number; running: boolean; told: { recipe: RecipeId | null; first: boolean; reward: Reward; line: string } | null }
export const MIX_PARTS = 4;
/** Four waters to begin with: the newest ones known, of different colours as far as there are. */
export const mixJars = (known: readonly FlavorId[]): FlavorId[] => known.slice(-CONFIG.aguas.jars);
export const inOrder = (a: readonly FlavorId[]): FlavorId[] => [...a].sort((x, y) => FLAVORS.indexOf(x) - FLAVORS.indexOf(y));

export function MixTable({ info, m, head, foot, side, cue, onPut, onEmpty, onTaste, onJars, onAgain, onBack }: {
  info: AguasInfo; m: MixState; head: Ref<HTMLElement>; foot: Ref; side: boolean; cue(c: AguaCue): void; onPut(d: Drink): void; onEmpty(): void; onTaste(): void; onJars(j: FlavorId[]): void; onAgain(): void; onBack(): void;
}) {
  const [sheet, setSheet] = useState<'fruits' | 'book' | null>(null), line = m.told?.line ?? AGUA_SAY.mix, recipe = m.told?.recipe ?? null, found = info.recipes.filter(r => r.found).length;
  const body = m.step === 'told' && m.told ? (
    <div class={cx('s-agua__told', recipe && 'is-secret')}>
      {recipe && <Ribbon tone="gold">{AGUA_RECIPES[recipe].name}</Ribbon>}
      <div><GlassArt glass={info.glasses.find(g => g.on)!.id} drink={m.drink} parts={MIX_PARTS} size={recipe ? 92 : 76} />{recipe ? <span><p>{AGUA_RECIPES[recipe].line}</p>{m.told.first ? <Got reward={m.told.reward} /> : <p class="s-agua__knew">{AGUA_UI.known}</p>}</span> : <h2>{AGUA_UI.invented}</h2>}</div>
      <Button size="lg" tone="coral" block icon="refresh" onClick={onAgain}>{AGUA_UI.again}</Button>
    </div>
  ) : (
    <Tray has={{ ice: true, slices: true, extras: true }} drink={m.drink} on={m.step === 'pour'} ready={m.step === 'pour' && marksIn(m.drink) > 0 && !m.running} empty={(marksIn(m.drink) > 0 || m.drink.ice > 0 || m.drink.slices > 0 || m.drink.straw || m.drink.umbrella) && !m.running} pulse={false} done={AGUA_UI.taste} onPut={onPut} onEmpty={onEmpty} onDone={onTaste}>
      <div class="s-agua__tools">
        <button type="button" disabled={info.known.length <= 4 || m.running} onClick={() => setSheet('fruits')}><span>{m.jars.map(f => <DropArt key={f} color={AGUA_FLAVORS[f].color} light={AGUA_FLAVORS[f].light} size={17} />)}</span>{AGUA_UI.fruits}</button>
        <button type="button" onClick={() => setSheet('book')}><Notebook />{AGUA_UI.bookShort}<b>{found}/{info.recipes.length}</b></button>
      </div>
    </Tray>
  );
  const top = <div class="s-agua__coco"><Host key={line} npc={AGUAS_HOST} text={line} /></div>;
  return (
    <>
      <header class="s-agua__top is-mix" ref={head}>
        <IconButton hud icon="back" label="Volver" sound="close" onClick={onBack} />
        {!side && top}
      </header>
      <JarTags jars={m.jars} lang="es" on={m.step === 'pour'} full={m.full} />
      {side ? <div class="cz-card s-agua__side" ref={foot}>{top}{body}</div> : <div class="s-agua__foot" ref={foot}>{body}</div>}
      <FruitSheet open={sheet === 'fruits'} known={info.known} jars={m.jars} onClose={() => setSheet(null)} onDone={j => { setSheet(null); if (inOrder(j).join() !== inOrder(m.jars).join()) onJars(j); }} />
      <Sheet open={sheet === 'book'} onClose={() => setSheet(null)} title={AGUA_UI.book} icon="book" iconTone="peach" size="md"><Book info={info} found={found} /></Sheet>
    </>
  );
}
const Notebook = () => <svg class="s-agua__art" viewBox="0 0 40 44" width="28" height="31" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round"><rect x="7" y="5" width="29" height="35" rx="6" fill="#ff8f80" stroke="#c4543f" stroke-width="2.6" /><rect x="15" y="12" width="15" height="12" rx="4" fill="#fff6e4" /><path d="M22.5 14.500C24.5 17 26 18.5 26 20A3.5 3 0 0 1 19 20C19 18.5 20.5 17 22.5 14.500Z" fill="#6fd3d8" /><path d="M4 12H10M4 22.500H10M4 33H10" stroke="#8c5c3f" stroke-width="3" /></svg>;

function FruitSheet({ open, known, jars, onClose, onDone }: { open: boolean; known: readonly FlavorId[]; jars: readonly FlavorId[]; onClose(): void; onDone(j: FlavorId[]): void }) {
  const { audio } = useApp(), [on, setOn] = useState<FlavorId[]>([...jars]), n = CONFIG.aguas.jars;
  useEffect(() => { if (open) setOn([...jars]); }, [open]);
  // a fifth one takes the place of the one chosen longest ago
  const tap = (f: FlavorId): void => { audio.sfx('tap'); setOn(on.includes(f) ? on.filter(x => x !== f) : [...on, f].slice(-n)); };
  return (
    <Sheet open={open} onClose={onClose} title={AGUA_UI.pick} icon="glass" iconTone="sky" size="md" footer={<Button size="lg" tone="coral" block icon="check" disabled={on.length !== n} onClick={() => onDone(on)}>{on.length === n ? AGUA_UI.pickDone : `${on.length} de ${n}`}</Button>}>
      <div class="s-agua__fruits">
        {known.map(f => { const c = AGUA_FLAVORS[f]; return <button key={f} type="button" aria-pressed={on.includes(f)} class={cx(on.includes(f) && 'is-on')} style={{ '--w': c.color, '--wl': c.light }} onClick={() => tap(f)}><DropArt color={c.color} light={c.light} size={32} /><b>{c.es}</b></button>; })}
      </div>
    </Sheet>
  );
}

function Book({ info, found }: { info: AguasInfo; found: number }) {
  return (
    <div class="s-agua__book">
      <p class="s-agua__found">{AGUA_UI.found(found, info.recipes.length)}</p>
      <ul>
        {info.recipes.map(r => { const w = AGUA_RECIPES[r.id], waters = RECIPES[r.id] as readonly FlavorId[]; return (
          <li key={r.id} class={cx(r.found && 'is-found')}>
            {r.found ? <GlassArt drink={{ pours: waters.map(flavor => ({ flavor, marks: 1 })), straw: true }} parts={waters.length} size={52} /> : <span class="s-agua__quest"><GlassArt size={52} /><b>?</b></span>}
            <div><h3>{r.found ? w.name : 'Receta secreta'}</h3>{r.found ? <p class="s-agua__drops">{waters.map(f => <span key={f}><DropArt color={AGUA_FLAVORS[f].color} light={AGUA_FLAVORS[f].light} size={18} />{AGUA_FLAVORS[f].es}</span>)}</p> : <p>{w.hint}</p>}</div>
          </li>
        ); })}
      </ul>
    </div>
  );
}
