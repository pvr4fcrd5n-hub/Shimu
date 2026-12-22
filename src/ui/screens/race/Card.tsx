/** Before the race: which planet, which cart, what it pays, and "¡A correr!". The planet turns behind it. */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { RACE_PLANET_IDS, type RaceCartId, type RacePlanetId } from '../../../core/race';
import type { RaceInfo } from '../../../core/selectors';
import { RACE_CARTS, RACE_HOST, RACE_PLANETS, RACE_SAY } from '../../../data/race';
import { useApp } from '../../app/context';
import { Button, Icon, IconButton, cx, uiSound } from '../../kit';
import { CartPic, Face, Stars } from './bits';

interface Props {
  innerRef: { current: HTMLDivElement | null };
  info: RaceInfo;
  planet: RacePlanetId;
  /** Opened, and nobody raced there yet. */
  fresh: RacePlanetId[];
  /** Nobody raced here yet: how to steer is told. */
  first: boolean;
  onSay(es: string): void;
  onTurn(by: -1 | 1): void;
  onLook(p: RacePlanetId): void;
  onDrive(cart: RaceCartId): void;
  onGo(): void;
  onClose(): void;
}

export function RaceCard({ innerRef, info, planet, fresh, first, onSay, onTurn, onLook, onDrive, onGo, onClose }: Props) {
  const app = useApp();
  const [pick, setPick] = useState<RaceCartId>(info.cart);
  const [spent, setSpent] = useState(false);
  const hello = useMemo(() => (first ? RACE_SAY.first : RACE_SAY.hello[Math.floor(Math.random() * RACE_SAY.hello.length)]!), []);
  useEffect(() => onSay(hello), []);

  const here = info.planets.find(d => d.id === planet)!, { name, tint } = RACE_PLANETS[planet];
  const cart = info.carts.find(c => c.id === pick)!, short = cart.price - info.pearls;
  const choose = (id: RaceCartId): void => {
    uiSound('tap'); setPick(id); setSpent(false);
    if (info.carts.find(c => c.id === id)?.owned && app.actions.chooseRaceCart(id).ok) onDrive(id);
  };
  const buy = (): void => {
    const r = app.actions.buyRaceCart(pick);
    if (!r.ok) { uiSound('error'); return; }
    app.audio.sfx('buy'); setSpent(true);
    onDrive(pick);
  };
  const { pay } = info, mine = RACE_CARTS[info.cart].name;
  return (
    <div class="s-race__card" ref={innerRef} role="dialog" aria-label="Carrera de Planetitas">
      <div class="s-race__x"><IconButton icon="close" label="Ahora no" onClick={onClose} /></div>
      <div class="s-race__host">
        <span class="s-race__face"><Face who={RACE_HOST} size={160} /></span>
        <p class="s-race__say">{hello}</p>
      </div>

      <div class="s-race__planet" style={{ '--a': tint[0], '--b': tint[1] }}>
        <IconButton icon="back" label="Planeta anterior" onClick={() => onTurn(-1)} />
        <div class="s-race__name" key={planet}>
          {fresh.includes(planet) && <em>¡Planeta nuevo!</em>}
          <b>{name}</b>
          {here.open ? <Stars n={here.stars} /> : <span class="s-race__closed"><Icon name="lock" size={22} />Se abre con {here.need} {here.need === 1 ? 'estrella' : 'estrellas'}</span>}
        </div>
        <IconButton icon="next" label="Planeta siguiente" onClick={() => onTurn(1)} />
      </div>
      <div class="s-race__dots" aria-hidden="true">
        {RACE_PLANET_IDS.map(id => {
          const d = info.planets.find(x => x.id === id)!;
          return <i key={id} class={cx(id === planet && 'is-on', !d.open && 'is-closed', fresh.includes(id) && 'is-new')} style={{ '--a': RACE_PLANETS[id].tint[0], '--b': RACE_PLANETS[id].tint[1] }} onClick={() => { if (id !== planet) onLook(id); }} />;
        })}
      </div>

      <div class="s-race__carts" role="group" aria-label="Carritos">
        {info.carts.map(c => (
          <button key={c.id} type="button" class={cx('s-race__cart', pick === c.id && 'is-on', !c.owned && 'is-shop')} data-cart={c.id} aria-pressed={pick === c.id}
            aria-label={`${RACE_CARTS[c.id].name}${c.owned ? '' : `: ${c.price} perlas`}`} onClick={() => choose(c.id)}>
            <CartPic cart={c.id} />
            {info.cart === c.id && <i class="is-mine"><Icon name="check" size={16} /></i>}
          </button>
        ))}
      </div>
      <div class="s-race__about">
        <p><b>{RACE_CARTS[pick].name}</b><span>{spent ? '¡Ya es para tus carreras!' : !cart.owned && short > 0 ? `Te faltan ${short} perlas. Todos corren igual.` : cart.owned ? RACE_CARTS[pick].line : `${RACE_CARTS[pick].line} Todos corren igual.`}</span></p>
        {!cart.owned && <Button variant="secondary" disabled={short > 0} onClick={buy}><small>Comprar</small><b><Icon name="pearl" size={24} />{cart.price}</b></Button>}
      </div>

      {here.open ? <p class={cx('s-race__prize', !pay.daily.pearls && pay.left === 0 && 'is-paid')}>
        {pay.daily.pearls ? <>Hoy&nbsp;<Icon name="pearl" size={20} />+{pay.daily.pearls}&nbsp;<Icon name="xp" size={20} />+{pay.daily.xp}<i>y</i><Icon name="pearl" size={20} />+{pay.perRight}<em> por acierto</em></>
          : pay.left === 0 ? <><Icon name="check" size={20} />Premios de hoy: listos</> : <><Icon name="pearl" size={20} />+{pay.perRight} por acierto</>}
        {pay.win > 0 && <span>1.º: <Icon name="pearl" size={20} />+{pay.win}</span>}
        {here.stars < 3 && <span>3<Icon name="star" size={20} />: <Icon name="boxSmall" size={22} /></span>}
      </p>
        : <p class="s-race__prize"><Icon name="star" size={22} />Llevas {info.stars} de {here.need}</p>}
      {here.open
        ? <Button variant="primary" size="lg" icon="cart" block onClick={onGo}>{cart.owned ? '¡A correr!' : `¡A correr en ${mine}!`}</Button>
        : <Button variant="secondary" size="lg" icon="back" block onClick={() => onLook([...info.planets].filter(d => d.open).pop()!.id)}>Ir a un planeta abierto</Button>}
    </div>
  );
}
