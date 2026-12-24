/** La Rosca de Reyes: the first card and the prize. */
import { CONFIG } from '../../../core/config';
import type { RoscaInfo, RoscaResult } from '../../../core/rosca';
import { ROSCA_DOLLS, ROSCA_HOST } from '../../../data/rosca';
import { useApp, useThumb } from '../../app/context';
import { Button, Icon, IconButton, cx } from '../../kit';
import { DailyLine, Got, Host, Ribbon } from '../cuarzo/parts';
import { StepArt } from './art';
import type { PanelRef } from './parts';

export function Hello({ innerRef, info, text, half, onPlay, onNew, onClose }: { innerRef: PanelRef; info: RoscaInfo; text: string; /** One was left half-way. */ half: boolean; onPlay(): void; onNew(): void; onClose(): void }) {
  const C = CONFIG.rosca;
  return (
    <div class="cz-card s-reyes__card is-hello" ref={innerRef}>
      <IconButton class="cz-x" icon="close" label="Volver a la isla" sound="close" onClick={onClose} />
      <Ribbon>La Rosca de Reyes</Ribbon>
      <Host npc={ROSCA_HOST} text={text} />
      {!half && (
        <ol class="s-reyes__steps">
          <li><StepArt what="adorn" /><b>Adórnala</b></li>
          <li><StepArt what="cut" /><b>Pártela en partes iguales</b></li>
          <li><StepArt what="find" /><b>Busca al muñequito</b></li>
        </ol>
      )}
      <DailyLine paid={info.today} daily={info.days ? C.again : C.first} />
      <Button size="lg" block onClick={onPlay}>{half ? 'Seguir con mi rosca' : '¡A la cocina!'}</Button>
      {half && <Button size="sm" block variant="secondary" icon="refresh" onClick={onNew}>Empezar otra</Button>}
    </div>
  );
}

function Thing({ req, name, note, class: cls, children }: { req: Parameters<typeof useThumb>[0]; name: string; note?: preact.ComponentChildren; class?: string; children?: preact.ComponentChildren }) {
  const src = useThumb(req);
  return <li class={cls}><span class="s-reyes__glow">{src && <img src={src} alt="" draggable={false} />}</span><b>{name}</b>{note && <small>{note}</small>}{children}</li>;
}

export function Prize({ innerRef, title, text, res, dolls, worn, onWear, onAgain, onDone }: {
  innerRef: PanelRef; title: string; text: string; res: RoscaResult; /** Dolls at home. */ dolls: number; worn: boolean; onWear(): void; onAgain(): void; onDone(): void;
}) {
  const app = useApp(), cat = app.game.data.rosca, items = app.game.data.items;
  const doll = ROSCA_DOLLS.find(d => d.item === res.doll), slices = res.reward.items?.find(i => i.item === cat?.slice)?.qty ?? 0;
  const sticker = res.reward.items?.map(x => items[x.item]).find(x => x?.kind === 'sticker');
  const things = Number(res.crown) + Number(!!doll) + Number(slices > 0);
  return (
    <div class={cx('cz-card s-reyes__card is-prize', things > 0 && 'has-things')} ref={innerRef}>
      <Ribbon>{title}</Ribbon>
      {things > 0 && (
        <ul class="s-reyes__things" data-n={things}>
          {doll && <Thing req={{ kind: 'item', item: doll.item, size: 260 }} name={doll.name} note={<>{dolls} de {ROSCA_DOLLS.length}<i> para tu casita</i></>} class="is-doll" />}
          {res.crown && cat && <Thing req={{ kind: 'item', item: cat.crown, size: 260 }} name={items[cat.crown]?.name ?? 'Corona de Reyes'}>{worn ? <small>¡Qué bien te queda!</small> : <button type="button" class="s-reyes__wear" onClick={onWear}>Ponérmela</button>}</Thing>}
          {slices > 0 && cat && <Thing req={{ kind: 'item', item: cat.slice, size: 200 }} name={`${slices} rebanadas`} note="para regalar" />}
        </ul>
      )}
      <div class="s-reyes__got"><Got reward={res.reward} />
      {sticker && <p class="s-reyes__sticker"><Icon name="sparkle" size={24} />{sticker.name}</p>}</div>
      <Host npc={ROSCA_HOST} text={text} small />
      <div class="s-reyes__pair">
        <Button size="md" variant="secondary" icon="refresh" onClick={onAgain}>Partir otra</Button>
        <Button size="md" variant="good" icon="check" onClick={onDone}>¡Listo!</Button>
      </div>
    </div>
  );
}
