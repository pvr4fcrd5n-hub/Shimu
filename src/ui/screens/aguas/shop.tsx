/**
 * "Mi puesto" and "Vasos": the eight pieces of the stand, paid with what is in the piggy bank, and the six glasses, paid
 * with pearls. Every one is a tile with its picture; the one that is touched is told below with its price and what is
 * still missing. The island shows a new piece at once.
 */
import { useRef, useState } from 'preact/hooks';
import type { AguasInfo, GlassId, StandId } from '../../../core/aguas';
import { AGUAS_HOST, AGUA_GLASSES, AGUA_SAY, AGUA_STAND, AGUA_UI, pesos } from '../../../data/aguas';
import { useApp } from '../../app/context';
import { Button, ConfirmDialog, Icon, IconButton, confetti, cx } from '../../kit';
import { Host, oneOf } from '../cuarzo/parts';
import { GlassArt, PiggyArt, StandArt, TASTE } from './art';
import type { ShopTab } from './home';
import { Awning, type Ref } from './serve';

const SIP = { ...TASTE('fresa', 'mango', 'limon'), straw: true };
export function ShopCard({ innerRef, info, tab, onTab, onSay, onBack }: { innerRef: Ref; info: AguasInfo; tab: ShopTab; onTab(t: ShopTab): void; onSay(t: string): void; onBack(): void }) {
  const app = useApp(), { audio, actions, world } = app;
  const [piece, setPiece] = useState<StandId>(() => (info.stand.find(s => !s.owned && s.cost <= info.caja) ?? info.stand.find(s => !s.owned) ?? info.stand[0]!).id);
  const [glass, setGlass] = useState<GlassId>(() => info.glasses.find(g => g.on)!.id), [ask, setAsk] = useState(false), [said, setSaid] = useState<string | null>(null), pic = useRef<HTMLSpanElement>(null);
  const s = info.stand.find(x => x.id === piece)!, g = info.glasses.find(x => x.id === glass)!;
  const joy = (): void => { const r = pic.current?.getBoundingClientRect(); confetti({ count: 46, ...(r ? { origin: { x: r.left + r.width / 2, y: r.top + r.height / 2 } } : {}) }); world.npcEmote(AGUAS_HOST, 'cheer'); };
  const buy = (): void => {
    if (!app.ok(actions.buyStand(piece))) return;
    const line = oneOf(AGUA_SAY.bought);
    audio.sfx('buy'); audio.agua('till'); joy(); setSaid(line); onSay(line);
  };
  const buyGlass = (): void => { setAsk(false); if (!app.ok(actions.buyGlass(glass))) return; audio.sfx('buy'); joy(); };
  const use = (): void => { if (app.ok(actions.chooseGlass(glass))) audio.sfx('equip'); };
  const pick = (fn: () => void): void => { audio.sfx('tap'); setSaid(null); fn(); };
  const stand = tab === 'stand';
  return (
    <div class="cz-card s-agua__shop" ref={innerRef}>
      <Awning />
      <IconButton class="cz-x" icon="back" label="Volver" sound="close" onClick={onBack} />
      <header>
        <div class="s-agua__tabs" role="tablist">
          <button type="button" role="tab" aria-selected={stand} class={cx(stand && 'is-on')} onClick={() => pick(() => onTab('stand'))}>{AGUA_UI.stand}</button>
          <button type="button" role="tab" aria-selected={!stand} class={cx(!stand && 'is-on')} onClick={() => pick(() => onTab('glasses'))}>{AGUA_UI.glasses}</button>
        </div>
        {stand ? <span class="s-agua__purse1" aria-label={`En la alcancía: ${pesos(info.caja)}`}><PiggyArt size={46} /><b>{pesos(info.caja)}</b></span> : <span class="s-agua__purse1" aria-label={`Tienes ${info.pearls} perlas`}><Icon name="pearl" size={30} /><b>{info.pearls}</b></span>}
      </header>
      <div class={cx('s-agua__tiles', !stand && 'is-glasses')}>
        {stand ? info.stand.map(x => (
          <button key={x.id} type="button" aria-pressed={x.id === piece} aria-label={`${AGUA_STAND[x.id].name}${x.owned ? ', ya está' : `, ${pesos(x.cost)}`}`} class={cx(x.id === piece && 'is-at', x.owned && 'is-mine', !x.owned && x.cost <= info.caja && 'is-near')} onClick={() => pick(() => setPiece(x.id))}>
            <StandArt id={x.id} size={52} /><b>{x.owned ? <Icon name="check" size={22} /> : pesos(x.cost)}</b>
          </button>
        )) : info.glasses.map(x => (
          <button key={x.id} type="button" aria-pressed={x.id === glass} aria-label={`${AGUA_GLASSES[x.id]}${x.on ? ', en uso' : x.owned ? ', es tuyo' : `, ${x.price} perlas`}`} class={cx(x.id === glass && 'is-at', x.owned && 'is-mine')} onClick={() => pick(() => setGlass(x.id))}>
            <GlassArt glass={x.id} drink={SIP} parts={3} size={50} /><b>{x.on ? <Icon name="heart" size={22} /> : x.owned ? <Icon name="check" size={22} /> : <><Icon name="pearl" size={18} />{x.price}</>}</b>
          </button>
        ))}
      </div>
      <div class="s-agua__detail" key={stand ? piece : glass}>
        <span class="s-agua__pic" ref={pic}>{stand ? <StandArt id={piece} size={96} /> : <GlassArt glass={glass} drink={SIP} parts={3} size={76} />}</span>
        <div>
          <h2>{stand ? AGUA_STAND[piece].name : AGUA_GLASSES[glass]}</h2>
          {stand && <p>{AGUA_STAND[piece].line}</p>}
          {stand ? (s.owned ? <span class="s-agua__mine"><Icon name="check" size={24} />{AGUA_UI.yours}</span>
            : s.cost <= info.caja ? <Button size="md" tone="coral" icon="hammer" sound={false} onClick={buy}>{AGUA_UI.put} · {pesos(s.cost)}</Button>
              : <span class="s-agua__far"><span><i style={{ width: `${Math.max(4, Math.min(100, (info.caja / s.cost) * 100))}%` }} /></span>{AGUA_UI.missing(s.cost - info.caja)}</span>)
            : g.on ? <span class="s-agua__mine"><Icon name="check" size={24} />{AGUA_UI.using}</span> : g.owned ? <Button size="md" tone="leaf" icon="check" sound={false} onClick={use}>{AGUA_UI.use}</Button>
              : g.price <= info.pearls ? <Button size="md" tone="coral" icon="pearl" onClick={() => setAsk(true)}>{g.price} · Comprar</Button> : <span class="s-agua__far"><span><i style={{ width: `${Math.max(4, (info.pearls / g.price) * 100)}%` }} /></span>{AGUA_UI.fewPearls(g.price - info.pearls)}</span>}
        </div>
      </div>
      {said && <Host small npc={AGUAS_HOST} text={said} />}
      <ConfirmDialog open={ask} title={AGUA_UI.ask(g.price)} message={AGUA_GLASSES[glass]} icon="pearl" iconTone="sky" confirmLabel="Sí, comprar" cancelLabel="No" onConfirm={buyGlass} onCancel={() => setAsk(false)} />
    </div>
  );
}
