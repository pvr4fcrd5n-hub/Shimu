/** Las doce uvas: the cards (hello, the three wishes, asking for them, the prize) and the buttons of the sky. */
import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import type { GrapesInfo, GrapesResult } from '../../../core/grapes';
import { GRAPES_HOST, GRAPES_SAY, SKY_NAMES, SKY_SHAPES, WISHES } from '../../../data/grapes';
import type { FireShape, GrapeWish } from '../../../data/schema';
import { useApp, useThumb } from '../../app/context';
import { Button, Icon, IconButton, cx } from '../../kit';
import { DailyLine, Got, Host, Ribbon } from '../cuarzo/parts';
import { FireArt } from './FireArt';

type PanelRef = { current: HTMLDivElement | null };
const N = CONFIG.grapes.wishes;

function Card({ innerRef, title, onClose, class: cls, children }: { innerRef: PanelRef; title?: ComponentChildren; onClose?(): void; class?: string; children: ComponentChildren }) {
  return (
    <div class={cx('cz-card s-uvas__card', cls)} ref={innerRef}>
      {onClose && <IconButton class="cz-x" icon="close" label="Volver a la isla" sound="close" onClick={onClose} />}
      {title && <Ribbon>{title}</Ribbon>}
      {children}
    </div>
  );
}

export function Hello({ innerRef, info, older, half, onPlay, onSky, onMine, onWish, onClose }: {
  innerRef: PanelRef; info: GrapesInfo; older: boolean; /** Grapes eaten before going back to this card. */ half: number; onPlay(): void; onSky(): void; onMine(): void; onWish(): void; onClose(): void;
}) {
  // (told from how it was when the card opened)
  const again = useMemo(() => info.eaten, []);
  const C = CONFIG.grapes;
  return (
    <Card innerRef={innerRef} title="Las doce uvas" onClose={onClose} class={again ? 'is-again' : 'is-first'}>
      <Host npc={GRAPES_HOST} text={again ? GRAPES_SAY.again : GRAPES_SAY.hello} />
      {!again && <p class="s-uvas__how">{older ? GRAPES_SAY.howClues : GRAPES_SAY.how}</p>}
      <DailyLine paid={info.today} daily={again ? C.again : C.first} />
      {!again ? <Button size="lg" block icon="grapes" onClick={onPlay}>{half ? `Seguir: van ${half} de 12` : '¡Empezar!'}</Button> : (
        <div class="s-uvas__doors">
          <Button size="lg" block icon="grapes" onClick={onPlay}>{half ? `Seguir: van ${half} de 12` : 'Las doce uvas'}</Button>
          <Button size="lg" block icon="firework" tone="lilac" onClick={onSky}>Fuegos artificiales</Button>
          {info.wishes.length
            ? <Button size="sm" block variant="secondary" icon="star" onClick={onMine}>Mis deseos</Button>
            : <Button size="md" block tone="honey" icon="star" onClick={onWish}>Pedir mis tres deseos</Button>}
        </div>
      )}
    </Card>
  );
}

export function Mine({ innerRef, info, onSay, onChange, onBack }: { innerRef: PanelRef; info: GrapesInfo; onSay(text: string): void; onChange(): void; onBack(): void }) {
  return (
    <Card innerRef={innerRef} title={`Mis deseos ${info.year}`} class="is-mine">
      <ul class="s-uvas__mine">
        {info.wishes.map(w => <li key={w.id}><button type="button" onClick={() => onSay(w.text)}><FireArt shape={w.fire} /><b>{w.text}</b><i><Icon name="speaker" size={26} /></i></button></li>)}
      </ul>
      <div class="s-uvas__pair">
        <Button size="md" variant="secondary" icon="back" onClick={onBack}>Volver</Button>
        <Button size="md" tone="honey" icon="star" onClick={onChange}>Cambiarlos</Button>
      </div>
    </Card>
  );
}

export function Wishing({ innerRef, picks, shake, onPick, onAsk, onLater }: { innerRef: PanelRef; picks: readonly string[]; shake: { id: string; key: number } | null; onPick(w: GrapeWish): void; onAsk(): void; onLater(): void }) {
  const left = N - picks.length;
  return (
    <Card innerRef={innerRef} class="is-wishing">
      <Host npc={GRAPES_HOST} text={GRAPES_SAY.wish} />
      <div class="s-uvas__wishes" role="group" aria-label="Escoge tres deseos">
        {WISHES.map(w => {
          const at = picks.indexOf(w.id) + 1, no = shake?.id === w.id;
          return (
            <button key={no ? `${w.id}${shake!.key}` : w.id} type="button" data-wish={w.id} aria-pressed={at > 0} class={cx(at > 0 && 'is-on', no && 'is-no', !left && !at && 'is-rest')} onClick={() => onPick(w)}>
              <FireArt shape={w.fire} bare /><span>{w.text}</span>
              {at > 0 && <i class="s-uvas__star"><Icon name="star" size={40} /><b>{at}</b></i>}
            </button>
          );
        })}
      </div>
      <div class="s-uvas__pair is-ask">
        <Button size="md" variant="secondary" onClick={onLater}>Luego</Button>
        <Button size="md" tone="honey" icon={left ? undefined : 'star'} disabled={!!left} sound={false} onClick={onAsk}>{left === N ? 'Escoge tres' : left ? (left === 1 ? 'Falta uno' : `Faltan ${left}`) : '¡Pedir mis deseos!'}</Button>
      </div>
    </Card>
  );
}

export function Prize({ innerRef, year, res, worn, onWear, onGo }: { innerRef: PanelRef; year: number; res: GrapesResult; worn: boolean; onWear(): void; onGo(): void }) {
  const app = useApp();
  const thumb = useThumb(res.prize ? { kind: 'item', item: res.prize, size: 260 } : null);
  const def = res.prize ? app.game.data.items[res.prize] : null, wear = def?.kind === 'outfit';
  const sticker = res.reward.items?.map(x => app.game.data.items[x.item]).find(x => x?.kind === 'sticker');
  return (
    <Card innerRef={innerRef} title={`¡Feliz ${year}!`} class={cx('cz-end is-prize', def && 'has-thing')}>
      {def && (
        <div class="s-uvas__thing">
          <span class="s-uvas__glow">{thumb && <img src={thumb} alt="" draggable={false} />}</span>
          <div><b>{def.name}</b><p>{wear ? (worn ? '¡Qué bien te queda!' : '¡Es para ti!') : 'Está en tu Mochila, para la casita.'}</p></div>
        </div>
      )}
      <Got reward={res.reward} />
      {sticker && <p class="s-uvas__sticker"><Icon name="sparkle" size={26} />{sticker.name}</p>}
      <div class="s-uvas__prizego">
        {wear && !worn && <Button size="lg" block tone="honey" icon="outfits" sound={false} onClick={onWear}>¡Ponérmelo!</Button>}
        <Button size={wear && !worn ? 'md' : 'lg'} block variant={wear && !worn ? 'secondary' : 'primary'} icon="firework" onClick={onGo}>¡A los cohetes!</Button>
      </div>
    </Card>
  );
}

/** The drawings the fingers can launch. Nothing here but the buttons themselves takes a touch: the rest is sky. */
export function SkyBar({ innerRef, shape, word, onShape, onDone }: { innerRef: PanelRef; shape: FireShape | null; word: number; onShape(s: FireShape | null): void; onDone(): void }) {
  const name = SKY_NAMES[shape ?? 'surprise']!;
  return (
    <>
      <div class="s-uvas__done"><Button size="md" icon="check" hud onClick={onDone}>¡Listo!</Button></div>
      {word > 0 && <p class="s-uvas__word" key={word}><b lang="en">{name.en}</b><span>{name.es}</span></p>}
      <div class="s-uvas__shapes" ref={innerRef} role="radiogroup" aria-label="Forma de los cohetes">
        {SKY_SHAPES.map(s => {
          const n = SKY_NAMES[s ?? 'surprise']!;
          return <button key={s ?? 'surprise'} type="button" role="radio" aria-checked={s === shape} data-shape={s ?? 'surprise'} aria-label={n.es} class={cx(s === shape && 'is-on')} onClick={() => onShape(s)}><FireArt shape={s} /></button>;
        })}
      </div>
    </>
  );
}
