/**
 * Tiendita de Tito (`shop`, full).
 *   Comprar  seeds and treats (`tiendita`) as big picture cards with their price; tap → a sheet
 *            with what it is for, how many (stepper, never more than the pearls allow) → `buy`.
 *            Not enough pearls: the price turns into "Te faltan N" and the card shakes gently.
 *   Muebles  today's furniture (`furnitureStock`: the season's pieces first, then the day's six; then
 *            "Para tu jardín", `gardenStock`: what lives outdoors),
 *            the pieces of a shop tier that just opened wear a "Nuevo" ribbon). Any card opens its
 *            sheet (a big picture is worth saving for): where it goes, how much room it takes →
 *            `buy` → it waits in the Mochila for "Decorar". Furniture can be bought again.
 *   Vender   the finds Tito buys (`sellable`): tap one → how many → `sell`; "Vender todo" shows the
 *            total in a confirm first → `sellMany`. Pearls fly into the Perlas chip. Tito's daily
 *            basket (`sellToday`) caps the pearls a day: a calm line with a bar; when it is full, or
 *            none of the finds fits in what is left, the "Vender todo" offer goes away, the sheet's
 *            button is disabled and Tito says so; a partial "Vender todo" says what fits today.
 * Tito hosts with a short line that changes with the tab and what just happened.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { errorText, furnitureStock, gardenStock, keptFinds, sellable, sellToday, tiendita, type SellEntry, type ShopEntry } from '../../core/selectors';
import type { FurnitureSpec, Rarity } from '../../core/types';
import type { Result } from '../../core/ctx';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave } from '../app/context';
import { Button, Chip, ConfirmDialog, EmptyState, Icon, Panel, ProgressBar, RARITY_NAMES, Sheet, Stepper, Tabs, cx, formatNumber, rewardBurst, toast } from '../kit';
import { Host, ItemPic, Price, ThumbTile, centerOf, plural, pluralName, useNope, useOnce } from './shop/parts';
import { HeartShape, WishBox } from './boutique/wish';
import { awayText } from './boutique/words';
import { wishable as isWishable } from '../../core/wishes';
import { GiveThing } from './gift/door';
import './Shop.css';

type TabId = 'buy' | 'furniture' | 'sell';

/** Where a piece of furniture goes, in a child's words. */
const GOES: Record<FurnitureSpec['kind'], string> = {
  floor: 'Va en el piso de tu casita.',
  rug: 'Es un tapete: va en el piso y puedes caminar encima.',
  surface: 'Es un adorno: va sobre una mesa, un mueble o en el piso.',
  wallhang: 'Se cuelga en la pared.',
};
const goesIn = (f: FurnitureSpec): string => (!f.outdoor ? GOES[f.kind]
  : f.kind === 'rug' ? 'Va en el suelo de tu jardín y puedes caminar encima.'
  : f.kind === 'surface' ? 'Es un adorno para tu jardín: va sobre una mesa o en el pasto.' : 'Va en tu jardín.');

function ShopScreen({ props, close }: ScreenComponentProps<'shop'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const stock = useSave((s, env) => (pid ? tiendita(s, env, pid) : []), [pid]);
  const furn = useSave((s, env) => (pid ? furnitureStock(s, env, pid) : []), [pid]);
  const outside = useSave((s, env) => (pid ? gardenStock(s, env, pid) : []), [pid]);
  const sells = useSave((s, env) => (pid ? sellable(s, env, pid) : []), [pid]);
  const kept = useSave((s, env) => (pid ? keptFinds(s, env, pid) : 0), [pid]);
  const desk = useSave((s, env) => (pid ? sellToday(s, env, pid) : null), [pid]);
  const [tab, setTab] = useState<TabId>(props.tab ?? 'buy');
  const [buying, setBuying] = useState<ShopEntry | null>(null);
  const [piece, setPiece] = useState<string | null>(null);
  const [selling, setSelling] = useState<SellEntry | null>(null);
  const [askAll, setAskAll] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const allBtn = useRef<HTMLDivElement>(null);
  const gardenSec = useRef<HTMLElement>(null);
  const once = useOnce();
  // from the garden's tray: straight to its shelf
  useEffect(() => { if (props.section === 'garden') gardenSec.current?.scrollIntoView({ block: 'start' }); }, []);

  if (!profile) return null;
  const pearls = profile.wallet.pearls;
  const basket = desk?.basket ?? null;
  const preview = desk?.today ?? null;
  const total = desk?.total ?? 0;
  const count = desk?.count ?? 0;
  // closed: the basket is full, or it has room but none of the finds fits (core sellToday)
  const closed = !!desk && desk.closed;
  const partial = !!desk && desk.partial;
  const seeds = stock.filter(e => e.kind === 'seed');
  const treats = stock.filter(e => e.kind !== 'seed');
  const inSeason = furn.filter(e => !!app.game.data.items[e.item]?.season);
  const today = furn.filter(e => !app.game.data.items[e.item]?.season);
  const pieceEntry = piece ? [...furn, ...outside].find(e => e.item === piece) ?? null : null;

  const line = said ?? (tab === 'buy'
    ? 'Semillas para tu huerto y golosinas para tus amigos. ¡Escoge con calma!'
    : tab === 'furniture' ? 'Muebles para tu casita y cosas para tu jardín. ¡Mañana traigo otros!'
    : closed ? '¡Mi canasta ya está llenita por hoy! Mañana te compro más.'
    : sells.length ? '¡Uy, qué cositas tan bonitas! Te las compro.' : kept ? 'Esas no te las compro: ¡Mora las necesita para su poción!' : 'Cuando encuentres conchas o frutas, tráemelas.');

  const switchTab = (t: TabId): void => { setTab(t); setSaid(null); };

  // like app.ok, with the selling words ("the basket is full") instead of the generic ones
  function okSell<T>(r: Result<T>, action: 'sell' | 'sellMany'): T | null {
    if (r.ok) return r.value;
    app.audio.sfx('error');
    toast({ text: errorText(r.error, action), icon: r.error === 'limit_reached' ? 'shop' : 'info', tone: 'sky', id: 'err-' + r.error });
    if (r.error === 'limit_reached') setSaid('¡Mi canasta ya está llenita por hoy! Mañana te compro más.');
    return null;
  }

  const doBuy = once((e: ShopEntry, qty: number): void => {
    setBuying(null);
    const r = app.ok(app.actions.buy(e.item, qty));
    if (!r) return;
    app.audio.sfx('buy');
    toast({ text: `¡Listo! ${qty > 1 ? `${qty} × ` : ''}${e.name} en tu Mochila.`, icon: 'bag', tone: 'leaf' });
    setSaid(e.kind === 'seed' ? '¡Buena elección! Riégalas diario y verás.' : '¡A tus amigos les va a encantar!');
  });

  const doBuyPiece = once((e: ShopEntry): void => {
    const r = app.ok(app.actions.buy(e.item, 1));
    if (!r) return;
    setPiece(null);
    app.audio.sfx(e.rarity >= 3 ? 'rare' : 'buy');
    toast({ text: `¡Listo! ${e.name} está en tu Mochila.`, icon: 'bag', tone: 'leaf' });
    setSaid(app.game.data.items[e.item]?.furniture?.outdoor ? '¡Va a verse precioso! Ponlo en tu jardín con Decorar.' : '¡Va a verse precioso! Ponlo en tu casita con Decorar.');
  });

  const doSell = once((e: SellEntry, qty: number, from?: { x: number; y: number }): void => {
    setSelling(null);
    const r = okSell(app.actions.sell(e.item, qty), 'sell');
    if (!r) return;
    app.audio.sfx('sell');
    rewardBurst({ from: from ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }, to: 'pearl', icon: 'pearl', amount: r.pearls });
    setSaid('¡Trato hecho! Gracias por traérmelo.');
  });

  const doSellAll = once((): void => {
    setAskAll(false);
    const from = centerOf(allBtn.current);
    const r = okSell(app.actions.sellMany(sells.map(s => ({ item: s.item, qty: s.qty }))), 'sellMany');
    if (!r) return;
    app.audio.sfx('sell');
    rewardBurst({ from: from ?? { x: window.innerWidth / 2, y: window.innerHeight / 3 }, to: 'pearl', icon: 'pearl', amount: r.pearls, count: 8 });
    if (r.capped) {
      toast({ text: 'Tito llenó su canasta. Lo demás te lo compra mañana.', icon: 'shop', tone: 'sky' });
      setSaid('¡Gracias! Lo demás guárdalo para mañana.');
    } else setSaid('¡Todo vendido! Mi repisa quedó llenita.');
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
            { id: 'furniture', label: 'Muebles', icon: 'sofa' },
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
        ) : tab === 'furniture' ? (
          furn.length || outside.length ? (
            <>
              {inSeason.length > 0 && (
                <section class="s-shop__sec">
                  <h3 class="s-shop__h"><Icon name="star" size={28} />De temporada</h3>
                  <div class="s-shop__grid">{inSeason.map((e, i) => <Piece key={e.item} e={e} pearls={pearls} index={i} onPick={() => setPiece(e.item)} />)}</div>
                </section>
              )}
              {today.length > 0 && (
                <section class="s-shop__sec">
                  <h3 class="s-shop__h"><Icon name="sofa" size={28} />Muebles de hoy</h3>
                  <div class="s-shop__grid">{today.map((e, i) => <Piece key={e.item} e={e} pearls={pearls} index={i + inSeason.length} onPick={() => setPiece(e.item)} />)}</div>
                </section>
              )}
              {outside.length > 0 && (
                <section class="s-shop__sec" ref={gardenSec} data-section="garden">
                  <h3 class="s-shop__h"><Icon name="flower" size={28} />Para tu jardín</h3>
                  <div class="s-shop__grid">{outside.map((e, i) => <Piece key={e.item} e={e} pearls={pearls} index={i + furn.length} onPick={() => setPiece(e.item)} />)}</div>
                </section>
              )}
              <p class="s-shop__note"><Icon name="home" size={24} />Lo que compras llega a tu Mochila. Ponlo en tu casita o en tu jardín con Decorar.</p>
            </>
          ) : (
            <EmptyState icon="sofa" title="Tito está acomodando los muebles" text="Vuelve mañana: siempre llegan muebles nuevos." />
          )
        ) : sells.length ? (
          <>
            {basket && <Basket cap={basket.cap} sold={basket.sold} closed={closed} />}
            {/* closed for today: the basket card above already says why, so the offer just goes away */}
            {!closed && (
              <div class="s-shop__all" ref={allBtn}>
                <span class="s-shop__allText">
                  <small>{partial ? 'Hoy te da' : 'Todo junto'}</small>
                  <Price value={partial && preview ? preview.pearls : total} size={30} />
                </span>
                <Button variant="good" size="lg" icon="pearl" onClick={() => setAskAll(true)}>Vender todo</Button>
              </div>
            )}
            <div class="s-shop__sellGrid">
              {sells.map(s => (
                <ThumbTile key={s.item} item={s.item} count={s.qty} price={s.price} showLabel size="md" onClick={() => setSelling(s)} />
              ))}
            </div>
            {kept > 0 && <p class="s-shop__note"><Icon name="potion" size={24} />Lo que Mora necesita para la poción se queda en tu Mochila.</p>}
          </>
        ) : kept > 0 ? (
          <EmptyState
            icon="potion"
            title="¡Guárdalas para Mora!"
            text="Lo que llevas en tu Mochila es para la poción de la historia. Lo demás que encuentres, Tito te lo compra."
            action={<Button variant="secondary" icon="explore" onClick={() => app.ui.home()}>Ir a explorar</Button>}
          />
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
      <PieceSheet entry={pieceEntry} pearls={pearls} onBuy={doBuyPiece} onClose={() => setPiece(null)} />
      <SellSheet entry={selling} room={basket?.left ?? 0} onSell={doSell} onClose={() => setSelling(null)} />
      <ConfirmDialog
        open={askAll}
        title="¿Vender todo?"
        icon="pearl"
        iconTone="leaf"
        message={partial && preview
          ? <span class="s-shop__confirm">Hoy Tito te compra {plural(preview.sold, 'cosa', 'cosas')} por <b><Icon name="pearl" size={24} />{formatNumber(preview.pearls)}</b>. Lo demás te lo compra mañana.</span>
          : <span class="s-shop__confirm">Tito te da <b><Icon name="pearl" size={24} />{formatNumber(total)}</b> por {plural(count, 'cosa', 'cosas')}.</span>}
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

/**
 * Tito's daily basket: one calm line and a small bar ("Hoy: 45 de 120"). `closed`: full, or room
 * left but none of the finds fits; both read as "full for today".
 */
function Basket({ cap, sold, closed }: { cap: number; sold: number; closed: boolean }) {
  const full = closed || sold >= cap;
  return (
    <div class={cx('s-shop__basket', full && 'is-full')}>
      <span class="s-shop__basketIcon" aria-hidden="true"><Icon name="shop" size={30} /></span>
      <div class="s-shop__basketText">
        <p class="s-shop__basketLine">
          {sold >= cap ? '¡La canasta de Tito ya se llenó! Mañana te compra más.'
            : full ? 'La canasta de Tito ya casi está llena. Mañana te compra más.'
            : `Tito compra hasta ${formatNumber(cap)} perlas al día`}
        </p>
        <ProgressBar value={Math.min(sold, cap)} max={cap} size="sm" tone={full ? 'honey' : 'leaf'}
          valueText={`Hoy: ${formatNumber(Math.min(sold, cap))} de ${formatNumber(cap)}`} ariaLabel="Canasta de Tito" />
      </div>
    </div>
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

/** One piece of furniture on Tito's shelf. Every card opens its sheet: a big picture is worth saving for. */
function Piece({ e, pearls, index, onPick }: { e: ShopEntry; pearls: number; index: number; onPick: () => void }) {
  const short = Math.max(0, e.price - pearls);
  const r = e.rarity as Rarity;
  return (
    <button
      type="button"
      class={cx('s-shop__card', 's-shop__card--piece', short > 0 && 'is-short')}
      style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
      onClick={onPick}
      data-item={e.item}
      aria-label={`${e.name}, ${RARITY_NAMES[r]}, ${e.price} perlas${short ? `, te faltan ${short}` : ''}${e.asked ? ', lo pediste' : e.newTier ? ', nuevo' : ''}`}
    >
      {e.asked ? <span class="s-shop__new bq-asked"><Icon name="heart" size={18} />¡Lo pediste!</span> : e.newTier && <span class="s-shop__new">Nuevo</span>}
      {e.wish && !e.asked && <span class="s-btq__wish" aria-hidden="true"><HeartShape /></span>}
      <ItemPic item={e.item} size={104} tone={PIECE_TONE[r]} />
      <span class="s-shop__name">{e.name}</span>
      {e.owned > 0 && <span class="s-shop__owned"><Icon name="bag" size={18} />Tienes {formatNumber(e.owned)}</span>}
      <span class={cx('s-shop__tag', short > 0 && 'is-short')}>
        {short > 0 ? <><Icon name="lock" size={20} />Te faltan {formatNumber(short)}</> : <Price value={e.price} size={24} />}
      </span>
    </button>
  );
}

const PIECE_TONE: Record<Rarity, 'sky' | 'leaf' | 'lilac' | 'honey'> = { 1: 'sky', 2: 'leaf', 3: 'lilac', 4: 'honey' };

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

function PieceSheet({ entry, pearls, onBuy, onClose }: { entry: ShopEntry | null; pearls: number; onBuy: (e: ShopEntry) => void; onClose: () => void }) {
  const app = useApp();
  const e = useHeld(entry); // keep the content while the sheet closes
  if (!e) return null;
  const def = app.game.data.items[e.item];
  const spec = def?.furniture;
  const r = e.rarity as Rarity;
  const short = Math.max(0, e.price - pearls);
  return (
    <Sheet
      open={!!entry}
      onClose={onClose}
      title={e.name}
      icon={spec?.outdoor ? 'flower' : 'sofa'}
      iconTone={spec?.outdoor ? 'leaf' : 'honey'}
      size="sm"
      class="s-shop__sheet"
      footer={
        <Button variant="good" size="lg" block icon="pearl" disabled={short > 0} onClick={() => onBuy(e)} data-autofocus="">
          {short > 0 ? `Te faltan ${formatNumber(short)}` : `Comprar por ${formatNumber(e.price)}`}
        </Button>
      }
    >
      <div class="s-shop__detail">
        <ItemPic item={e.item} size={168} tone={PIECE_TONE[r]} />
        <p class="s-shop__facts">
          <span class={cx('s-shop__pill', `tone-${PIECE_TONE[r]}`)}><Icon name="star" size={22} />{RARITY_NAMES[r]}</span>
          {spec && <span class="s-shop__pill"><Icon name={spec.outdoor ? 'tree' : 'home'} size={22} />Ocupa {spec.w}×{spec.d}</span>}
          {e.owned > 0 && <span class="s-shop__pill"><Icon name="bag" size={22} />Tienes {formatNumber(e.owned)}</span>}
        </p>
        <p class="s-shop__about">{def?.desc ? `${def.desc} ` : ''}{spec ? goesIn(spec) : 'Para tu casita.'}</p>
        {short > 0 && <p class="s-shop__save"><Price value={e.price} size={24} />{awayText(short)}</p>}
        {isWishable(def) && <WishBox item={e.item} />}
        <GiveThing item={e.item} before={onClose} />
      </div>
    </Sheet>
  );
}

function SellSheet({ entry, room, onSell, onClose }: { entry: SellEntry | null; room: number; onSell: (e: SellEntry, qty: number, from?: { x: number; y: number }) => void; onClose: () => void }) {
  const e = useHeld(entry);
  const [qty, setQty] = useState(1);
  const btn = useRef<HTMLDivElement>(null);
  useEffect(() => { if (entry) setQty(1); }, [entry?.item]);
  if (!e) return null;
  // whole pieces that still fit in today's basket
  const fit = Math.min(e.qty, Math.floor(room / Math.max(1, e.price)));
  const n = Math.max(1, Math.min(qty, fit));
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
          <Button variant="good" size="lg" block icon="pearl" disabled={fit < 1} onClick={() => onSell(e, n, centerOf(btn.current))} data-autofocus="">
            {fit < 1 ? 'Mañana te lo compra' : `Vender por ${formatNumber(e.price * n)}`}
          </Button>
        </div>
      }
    >
      <div class="s-shop__detail">
        <ItemPic item={e.item} size={140} tone="sky" />
        <p class="s-shop__about">Tito te da <Price value={e.price} size={24} /> por cada una. Tienes {formatNumber(e.qty)}.</p>
        {fit < e.qty && <p class="s-shop__about">{fit < 1 ? 'La canasta de Tito ya no tiene espacio para esto hoy.' : `Hoy le caben ${plural(fit, 'pieza', 'piezas')} en su canasta.`}</p>}
        {fit > 1 && <Stepper value={n} onChange={setQty} min={1} max={fit} label="¿Cuántas vendes?" />}
      </div>
    </Sheet>
  );
}

defineScreen({ id: 'shop', layout: 'full', component: ShopScreen });
