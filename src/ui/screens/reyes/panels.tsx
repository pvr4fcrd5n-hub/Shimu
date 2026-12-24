/** La Rosca de Reyes: the panel under the bread (or beside it): the toppings, the cuts, the name of each part, the bites. */
import { CONFIG } from '../../../core/config';
import { ROSCA_PARTS, ROSCA_TOPS, type RoscaPart } from '../../../data/rosca';
import type { RoscaTop } from '../../../data/schema';
import { Button, Icon, IconButton, cx } from '../../kit';
import { PieceArt, RingParts } from './art';
import { People, TopPic, topOf, type PanelRef, type Person } from './parts';

export const LEAST = CONFIG.rosca.places / 2;

export function Adorn({ innerRef, pick, count, onPick, onSurprise, onOven }: { innerRef: PanelRef; /** Null: taking off. */ pick: RoscaTop | null; count: number; onPick(t: RoscaTop | null): void; onSurprise(): void; onOven(): void }) {
  const ready = count >= LEAST, now = pick && topOf(pick);
  return (
    <div class="cz-card s-reyes__panel is-adorn" ref={innerRef}>
      <p class="s-reyes__tag" key={pick ?? 'off'}>{now ? <><b>{now.es}</b><span lang="en">{now.en}</span></> : <b>quitar</b>}</p>
      <div class="s-reyes__tops" role="radiogroup" aria-label="Adornos">
        {ROSCA_TOPS.map(t => <button key={t.id} type="button" role="radio" aria-checked={t.id === pick} aria-label={t.es} data-top={t.id} class={cx(t.id === pick && 'is-on')} onClick={() => onPick(t.id)}><TopPic top={t.id} /></button>)}
      </div>
      <div class="s-reyes__tools">
        <button type="button" class={cx('s-reyes__tool', !pick && 'is-on')} aria-pressed={!pick} onClick={() => onPick(null)}><Icon name="undo" size={26} /><span>Quitar</span></button>
        <button type="button" class="s-reyes__tool" onClick={onSurprise}><Icon name="dice" size={26} /><span>Sorpréndeme</span></button>
        <Button size="md" class={cx('s-reyes__oven', ready && 'is-ready')} variant={ready ? 'primary' : 'secondary'} sound={false} onClick={onOven}>¡Al horno!</Button>
      </div>
    </div>
  );
}

export function Same({ innerRef, onYes, onNo }: { innerRef: PanelRef; onYes(): void; onNo(): void }) {
  return (
    <div class="cz-card s-reyes__panel is-two" ref={innerRef}>
      <Button size="lg" block icon="check" onClick={onYes}>¡Sí, igual!</Button>
      <Button size="lg" block variant="secondary" icon="sparkle" onClick={onNo}>Una nueva</Button>
    </div>
  );
}

export function Cut({ innerRef, people, n, left, all, busy, onHint }: { innerRef: PanelRef; people: readonly Person[]; n: number; /** Cuts still missing, of `all`. */ left: number; all: number; busy: boolean; onHint(): void }) {
  return (
    <div class="cz-card s-reyes__panel is-cut" ref={innerRef}>
      <People list={people} n={n} />
      <div class="s-reyes__cuts">
        <p role="img" aria-label={!left ? 'Ya están todos los cortes' : left === 1 ? 'Falta un corte' : `Faltan ${left} cortes`}>
          <span>{!left ? '¡Ya están!' : left === 1 ? 'Falta un corte' : `Faltan ${left} cortes`}</span>
          <i class="s-reyes__knives" aria-hidden="true">{Array.from({ length: all }, (_, i) => <KnifeIcon key={i} done={i < all - left} />)}</i>
        </p>
        <Button size="sm" variant="secondary" icon="hint" sound={false} disabled={busy} onClick={onHint}>Pista</Button>
      </div>
    </div>
  );
}
const KnifeIcon = ({ done }: { done: boolean }) => (
  <svg viewBox="0 0 20 40" class={cx(done && 'is-done')}><path d="M6 23V5.5C6 2.6 8.4 1.6 10 4.2 13.4 9.6 14.4 16 14 23Z" class="is-blade" /><rect x="6" y="22" width="8" height="16" rx="4" class="is-handle" /></svg>
);

const Frac = ({ n }: { n: number }) => <span class="s-reyes__frac" aria-hidden="true"><b>1</b><i /><b>{n}</b></span>;

export function Names({ innerRef, options, no, english, onPick }: { innerRef: PanelRef; options: readonly RoscaPart[]; no: readonly number[]; english: boolean; onPick(i: number): void }) {
  return (
    <div class="cz-card s-reyes__panel is-options" ref={innerRef} role="group" aria-label="Opciones">
      {options.map((o, i) => {
        const p = ROSCA_PARTS[o];
        return <button key={o} type="button" data-part={o} class={cx('s-reyes__option', no.includes(i) && 'is-no')} disabled={no.includes(i)} onClick={() => onPick(i)}><RingParts n={p.n} /><b lang={english ? 'en' : undefined}>{english ? p.en : p.es}</b><Frac n={p.n} /></button>;
      })}
    </div>
  );
}
/** «¿Cuántos octavos hacen un cuarto?»: each answer with as many eighths in colour. */
export function Many({ innerRef, small, options, no, onPick }: { innerRef: PanelRef; small: RoscaPart; options: readonly number[]; no: readonly number[]; onPick(i: number): void }) {
  return (
    <div class="cz-card s-reyes__panel is-options is-many" ref={innerRef} role="group" aria-label="Opciones">
      {options.map((k, i) => <button key={k} type="button" data-many={k} class={cx('s-reyes__option', no.includes(i) && 'is-no')} disabled={no.includes(i)} onClick={() => onPick(i)}><RingParts n={ROSCA_PARTS[small].n} on={k} /><b class="is-number">{k}</b></button>)}
    </div>
  );
}
/** The right one, big: in Spanish, as it is written, and in English. */
export function Answer({ innerRef, n, on, es, en, big, onSay, onNext }: { innerRef: PanelRef; n: number; on: number; es: string; en: string; /** The fraction, when it is one part. */ big: boolean; onSay(): void; onNext(): void }) {
  return (
    <div class="cz-card s-reyes__panel is-answer" ref={innerRef}>
      <div class="s-reyes__that"><RingParts n={n} on={on} />{big && <Frac n={n} />}<p><b>{es}</b><span lang="en">{en}</span></p></div>
      <div class="s-reyes__go"><IconButton icon="speaker" tone="sky" label={`Oír: ${en}`} sound={false} onClick={onSay} /><Button size="md" iconRight="next" block onClick={onNext}>Seguir</Button></div>
    </div>
  );
}

export function Choose({ innerRef, onAny }: { innerRef: PanelRef; onAny(): void }) {
  return <div class="cz-card s-reyes__panel is-one" ref={innerRef}><Button size="lg" block variant="secondary" icon="dice" sound={false} onClick={onAny}>El que sea</Button></div>;
}

export function MyBite({ innerRef, tops, bites, busy, onBite }: { innerRef: PanelRef; tops: readonly (RoscaTop | null)[]; bites: number; busy: boolean; onBite(): void }) {
  return (
    <div class="cz-card s-reyes__panel is-bite" ref={innerRef}>
      <button type="button" class={cx('s-reyes__bitebtn', busy && 'is-busy')} data-bites={bites} disabled={bites >= 2} onClick={onBite}><PieceArt tops={tops} bites={bites} /><b>{bites > 1 ? '¡Ñam!' : bites ? '¡Otra mordida!' : '¡Muerde!'}</b></button>
    </div>
  );
}
