/**
 * Tiendita de Tito (`shop`, full).
 *   Comprar  seeds and treats (`tiendita`) as big picture cards with their price; tap → a sheet
 *            with what it is for, how many (stepper, never more than the pearls allow) → `buy`.
 *            Not enough pearls: the price turns into "Te faltan N" and the card shakes gently.
 *   Vender   the finds Tito buys (`sellable`): tap one → how many → `sell`; "Vender todo" shows the
 *            total in a confirm first → `sellMany`. Pearls fly into the Perlas chip.
 * Tito hosts with a short line that changes with the tab and what just happened.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { sellable, tiendita, type SellEntry, type ShopEntry } from '../../core/selectors';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave } from '../app/context';
import { Button, Chip, ConfirmDialog, EmptyState, Icon, Panel, Sheet, Stepper, Tabs, cx, formatNumber, rewardBurst, toast } from '../kit';
import { Host, ItemPic, Price, ThumbTile, centerOf, plural, pluralName, useNope, useOnce } from './shop/parts';
import './Shop.css';

type TabId = 'buy' | 'sell';

function ShopScreen({ props, close }: ScreenComponentProps<'shop'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const stock = useSave((s, env) => (pid ? tiendita(s, env, pid) : []), [pid]);
  const sells = useSave((s, env) => (pid ? sellable(s, env, pid) : []), [pid]);
  const [tab, setTab] = useState<TabId>(props.tab ?? 'buy');
  const [buying, setBuying] = useState<ShopEntry | null>(null);
  const [selling, setSelling] = useState<SellEntry | null>(null);
  const [askAll, setAskAll] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const allBtn = useRef<HTMLDivElement>(null);
  const once = useOnce();

  if (!profile) return null;
  const pearls = profile.wallet.pearls;
  const total = sells.reduce((n, s) => n + s.total, 0);
  const count = sells.reduce((n, s) => n + s.qty, 0);
  const seeds = stock.filter(e => e.kind === 'seed');
  const treats = stock.filter(e => e.kind !== 'seed');

  const line = said ?? (tab === 'buy'
    ? 'Semillas para tu huerto y golosinas para tus amigos. ¡Escoge con calma!'
    : sells.length ? '¡Uy, qué cositas tan bonitas! Te las compro.' : 'Cuando encuentres conchas o frutas, tráemelas.');

  const switchTab = (t: TabId): void => { setTab(t); setSaid(null); };

  const doBuy = once((e: ShopEntry, qty: number): void => {
    setBuying(null);
    const r = app.ok(app.actions.buy(e.item, qty));
    if (!r) return;
    app.audio.sfx('buy');
    toast({ text: `¡Listo! ${qty > 1 ? `${qty} × ` : ''}${e.name} en tu Mochila.`, icon: 'bag', tone: 'leaf' });
    setSaid(e.kind === 'seed' ? '¡Buena elección! Riégalas diario y verás.' : '¡A tus amigos les va a encantar!');
  });

  const doSell = once((e: SellEntry, qty: number, from?: { x: number; y: number }): void => {
    setSelling(null);
    const r = app.ok(app.actions.sell(e.item, qty));
    if (!r) return;
    app.audio.sfx('sell');
    rewardBurst({ from: from ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }, to: 'pearl', icon: 'pearl', amount: r.pearls });
    setSaid('¡Trato hecho! Gracias por traérmelo.');
  });

  const doSellAll = once((): void => {
    setAskAll(false);
    const from = centerOf(allBtn.current);
    const r = app.ok(app.actions.sellMany(sells.map(s => ({ item: s.item, qty: s.qty }))));
    if (!r) return;
    app.audio.sfx('sell');
    rewardBurst({ from: from ?? { x: window.innerWidth / 2, y: window.innerHeight / 3 }, to: 'pearl', icon: 'pearl', amount: r.pearls, count: 8 });
    setSaid('¡Todo vendido! Mi repisa quedó llenita.');
  });

  return (
    <Panel
      title="Tiendita de Tito"
      icon="shop"
      iconTone="lilac"
      onClose={close}
      class="s-shop"
      headerExtra={<Chip icon="pearl" value={pearls} label="Perlas" size="sm" fxTarget="pearl" />}
      tabs={
        <Tabs
          items={[
            { id: 'buy', label: 'Comprar', icon: 'shop' },
            { id: 'sell', label: 'Vender', icon: 'pearl', count: sells.length || undefined },
          ]}
          value={tab}
          onChange={switchTab}
          label="Tiendita"
          tone="lilac"
          idBase="s-shop"
        />
      }
    >
      <Host npc="tito" text={line} />
      <div role="tabpanel" id={`s-shop-panel-${tab}`} aria-labelledby={`s-shop-tab-${tab}`} class="s-shop__panel">
        {tab === 'buy' ? (
          stock.length ? (
            <>
              {seeds.length > 0 && (
                <section class="s-shop__sec">
                  <h3 class="s-shop__h"><Icon name="seed" size={28} />Semillas para tu huerto</h3>
                  <div class="s-shop__grid">{seeds.map((e, i) => <Product key={e.item} e={e} pearls={pearls} index={i} onPick={() => setBuying(e)} />)}</div>
                </section>
              )}
              {treats.length > 0 && (
                <section class="s-shop__sec">
                  <h3 class="s-shop__h"><Icon name="gift" size={28} />Golosinas para regalar</h3>
                  <div class="s-shop__grid">{treats.map((e, i) => <Product key={e.item} e={e} pearls={pearls} index={i + seeds.length} onPick={() => setBuying(e)} />)}</div>
                </section>
              )}
            </>
          ) : (
            <EmptyState icon="shop" title="La Tiendita está acomodando" text="Tito fue por más cosas. ¡Vuelve al rato!" />
          )
        ) : sells.length ? (
          <>
            <div class="s-shop__all" ref={allBtn}>
              <span class="s-shop__allText">
                <small>Todo junto</small>
                <Price value={total} size={30} />
              </span>
              <Button variant="good" size="lg" icon="pearl" onClick={() => setAskAll(true)}>Vender todo</Button>
            </div>
            <div class="s-shop__sellGrid">
              {sells.map(s => (
                <ThumbTile key={s.item} item={s.item} count={s.qty} price={s.price} showLabel size="md" onClick={() => setSelling(s)} />
              ))}
            </div>
          </>
        ) : (
          <EmptyState
            icon="shell"
            title="Aún no tienes cosas para vender"
            text="Busca conchas, bichos y frutas por la isla. ¡Tito te las compra!"
            action={<Button variant="secondary" icon="explore" onClick={() => app.ui.home()}>Ir a explorar</Button>}
          />
        )}
      </div>

      <BuySheet entry={buying} pearls={pearls} onBuy={doBuy} onClose={() => setBuying(null)} />
      <SellSheet entry={selling} onSell={doSell} onClose={() => setSelling(null)} />
      <ConfirmDialog
        open={askAll}
        title="¿Vender todo?"
        icon="pearl"
        iconTone="leaf"
        message={<span class="s-shop__confirm">Tito te da <b><Icon name="pearl" size={24} />{formatNumber(total)}</b> por {plural(count, 'cosa', 'cosas')}.</span>}
        confirmLabel="¡Sí, vender!"
        confirmIcon="check"
        confirmVariant="good"
        cancelLabel="Mejor no"
        onConfirm={doSellAll}
        onCancel={() => setAskAll(false)}
      />
    </Panel>
  );
}

function Product({ e, pearls, index, onPick }: { e: ShopEntry; pearls: number; index: number; onPick: () => void }) {
  const [nope, shake] = useNope();
  const short = Math.max(0, e.price - pearls);
  const tap = (): void => { if (e.affordable) onPick(); else shake(); };
  return (
    <button
      type="button"
      class={cx('s-shop__card', !e.affordable && 'is-short', nope > 0 && 's-ppl-nope')}
      key={nope}
      style={{ animationDelay: nope ? undefined : `${Math.min(index, 10) * 40}ms` }}
      onClick={tap}
      aria-label={`${e.name}, ${e.price} perlas${short ? `, te faltan ${short}` : ''}`}
    >
      <ItemPic item={e.item} size={92} tone={e.kind === 'seed' ? 'leaf' : 'berry'} />
      <span class="s-shop__name">{e.name}</span>
      {e.owned > 0 && <span class="s-shop__owned"><Icon name="bag" size={18} />Tienes {formatNumber(e.owned)}</span>}
      <span class={cx('s-shop__tag', short > 0 && 'is-short')}>
        {short > 0 ? <><Icon name="lock" size={20} />Te faltan {formatNumber(short)}</> : <Price value={e.price} size={24} />}
      </span>
    </button>
  );
}

function useHeld<T>(v: T | null): T | null {
  const ref = useRef<T | null>(v);
  if (v) ref.current = v;
  return ref.current;
}

function BuySheet({ entry, pearls, onBuy, onClose }: { entry: ShopEntry | null; pearls: number; onBuy: (e: ShopEntry, qty: number) => void; onClose: () => void }) {
  const app = useApp();
  const e = useHeld(entry); // keep the content while the sheet closes
  const [qty, setQty] = useState(1);
  useEffect(() => { if (entry) setQty(1); }, [entry?.item]);
  if (!e) return null;
  const def = app.game.data.items[e.item];
  const max = Math.max(1, Math.min(10, Math.floor(pearls / Math.max(1, e.price))));
  const n = Math.min(qty, max);
  const grows = def?.seed ? app.game.data.items[def.seed.grows] : undefined;
  const about = def?.seed
    ? `Plántala en tu huerto y riégala. En ${plural(def.seed.days, 'día', 'días')} te da ${grows ? pluralName(grows.name, 2) : 'una sorpresa'}.`
    : def?.desc ?? 'Un regalito para tus amigos de la isla.';
  return (
    <Sheet
      open={!!entry}
      onClose={onClose}
      title={e.name}
      icon={e.kind === 'seed' ? 'seed' : 'gift'}
      iconTone={e.kind === 'seed' ? 'leaf' : 'berry'}
      size="sm"
      class="s-shop__sheet"
      footer={
        <Button variant="good" size="lg" block icon="pearl" onClick={() => onBuy(e, n)} data-autofocus="">
          Comprar por {formatNumber(e.price * n)}
        </Button>
      }
    >
      <div class="s-shop__detail">
        <ItemPic item={e.item} size={140} tone={e.kind === 'seed' ? 'leaf' : 'berry'}>
          {grows && <span class="s-shop__grows"><ItemPic item={def!.seed!.grows} size={58} tone="honey" /></span>}
        </ItemPic>
        <p class="s-shop__about">{about}</p>
        {max > 1 ? (
          <Stepper value={n} onChange={setQty} min={1} max={max} label="¿Cuántas?" />
        ) : (
          <p class="s-shop__one"><Price value={e.price} size={26} /> cada una</p>
        )}
      </div>
    </Sheet>
  );
}

function SellSheet({ entry, onSell, onClose }: { entry: SellEntry | null; onSell: (e: SellEntry, qty: number, from?: { x: number; y: number }) => void; onClose: () => void }) {
  const e = useHeld(entry);
  const [qty, setQty] = useState(1);
  const btn = useRef<HTMLDivElement>(null);
  useEffect(() => { if (entry) setQty(1); }, [entry?.item]);
  if (!e) return null;
  const n = Math.min(qty, e.qty);
  return (
    <Sheet
      open={!!entry}
      onClose={onClose}
      title={e.name}
      icon="pearl"
      iconTone="leaf"
      size="sm"
      class="s-shop__sheet"
      footer={
        <div ref={btn} class="s-shop__foot">
          <Button variant="good" size="lg" block icon="pearl" onClick={() => onSell(e, n, centerOf(btn.current))} data-autofocus="">
            Vender por {formatNumber(e.price * n)}
          </Button>
        </div>
      }
    >
      <div class="s-shop__detail">
        <ItemPic item={e.item} size={140} tone="sky" />
        <p class="s-shop__about">Tito te da <Price value={e.price} size={24} /> por cada una. Tienes {formatNumber(e.qty)}.</p>
        {e.qty > 1 && <Stepper value={n} onChange={setQty} min={1} max={e.qty} label="¿Cuántas vendes?" />}
      </div>
    </Sheet>
  );
}

defineScreen({ id: 'shop', layout: 'full', component: ShopScreen });
