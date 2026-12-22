/**
 * Boutique (`boutique`, full), three tabs:
 *   Hoy       today's pieces (`boutique`, the same rotation for everyone; a wished one comes first with
 *             its ribbon "¡Lo pediste!"): rarity ribbon, name, price tag, "¡Ya es tuya!" when owned.
 *   Catálogo  everything the shop can sell, the three wishes and their hearts (boutique/Catalogue.tsx).
 *   Pintar    the craft table: choose one of your pieces → the Taller de color (`dye`).
 *   sheet     any piece: the piece and the player wearing it, where it goes, and what can be done now:
 *             `buy` → confetti → "Ponérmelo" / "Pintar"; how much is missing, as tasks; the heart.
 * A ribbon says the pieces change tomorrow, so nothing feels like now-or-never.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { catalogue, type CatalogueRow } from '../../core/catalogue';
import { drawId, drawnOutfit, dyeParts } from '../../core/dye';
import { boutique, rides, type RideRow, type ShopEntry } from '../../core/selectors';
import type { OutfitSlot, Rarity } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Chip, EmptyState, Icon, Panel, RARITY_NAMES, Sheet, Tabs, confetti, cx, formatNumber, type IconName } from '../kit';
import { ItemPic, Price, centerOf, useOnce } from './shop/parts';
import { Catalogue } from './boutique/Catalogue';
import { PaintTable } from './boutique/PaintTable';
import { HeartShape, WishBox } from './boutique/wish';
import { awayText } from './boutique/words';
import { GiveThing } from './gift/door';
import { RideShelf } from './shop/RideShelf';
import './Boutique.css';

const SLOT: Record<OutfitSlot, { label: string; icon: IconName }> = {
  head: { label: 'Cabeza', icon: 'hat' },
  face: { label: 'Cara', icon: 'eye' },
  neck: { label: 'Cuello', icon: 'medal' },
  body: { label: 'Cuerpo', icon: 'shirt' },
  back: { label: 'Espalda', icon: 'backpack' },
  hand: { label: 'Mano', icon: 'hand' },
  feet: { label: 'Pies', icon: 'paw' },
  ride: { label: 'Paseo', icon: 'ride' },
};
const RARITY_TONE: Record<Rarity, 'sky' | 'leaf' | 'lilac' | 'honey'> = { 1: 'sky', 2: 'leaf', 3: 'lilac', 4: 'honey' };

type TabId = 'today' | 'catalogue' | 'paint';

function BoutiqueScreen({ props, close }: ScreenComponentProps<'boutique'>) {
  const pid = useProfileId();
  const profile = useProfile();
  const stock = useSave((s, env) => (pid ? boutique(s, env, pid) : []), [pid]);
  const groups = useSave((s, env) => (pid ? catalogue(s, env, pid) : []), [pid]);
  const rideRows = useSave((s, env) => (pid ? rides(s, env, pid) : []), [pid]);
  const [tab, setTab] = useState<TabId>(props.tab ?? 'today');
  const [picked, setPicked] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  if (!profile) return null;
  const pearls = profile.wallet.pearls;
  const ride = picked ? rideRows.find(r => r.item === picked) : undefined;
  const row = ride ? rideAsRow(ride) : picked ? groups.flatMap(g => g.rows).find(r => r.item === picked) ?? null : null;
  const allMine = stock.length > 0 && stock.every(e => e.owned > 0);
  const go = (t: TabId): void => { setTab(t); const sc = body.current?.closest('.k-panel__body'); if (sc) sc.scrollTop = 0; };

  return (
    <Panel
      title="Boutique"
      icon="shirt"
      iconTone="berry"
      onClose={close}
      class={cx('s-btq', tab === 'paint' && 'is-table')}
      headerExtra={<Chip icon="pearl" value={pearls} label="Perlas" size="sm" fxTarget="pearl" />}
      tabs={
        <Tabs
          items={[
            { id: 'today', label: 'Hoy', icon: 'shirt' },
            { id: 'catalogue', label: 'Catálogo', icon: 'book' },
            { id: 'paint', label: 'Pintar', icon: 'paint' },
          ]}
          value={tab}
          onChange={go}
          label="Boutique"
          tone="berry"
          idBase="s-btq"
        />
      }
    >
      <div ref={body} role="tabpanel" id={`s-btq-panel-${tab}`} aria-labelledby={`s-btq-tab-${tab}`} class="s-btq__panel">
        {tab === 'today' && (
          <>
            <div class={cx('s-btq__ribbon', allMine && 'is-all')}>
              <Icon name={allMine ? 'trophy' : 'sparkle'} size={28} />
              {allMine
                ? <span><b>¡Ya tienes toda la ropa de hoy!</b> Mañana llegan cosas nuevas.</span>
                : <span><b>Ropa de hoy</b> Mañana llegan cosas nuevas.</span>}
            </div>
            {stock.length ? (
              <div class="s-btq__grid">
                {stock.map((e, i) => <Piece key={e.item} e={e} pearls={pearls} index={i} onPick={() => setPicked(e.item)} />)}
              </div>
            ) : (
              <EmptyState icon="shirt" title="La Boutique está acomodando ropa" text="Vuelve mañana: siempre llegan cosas nuevas." />
            )}
            <RideShelf rows={rideRows} onPick={setPicked} />
          </>
        )}
        {tab === 'catalogue' && <Catalogue groups={groups} onPick={setPicked} />}
        {tab === 'paint' && <PaintTable />}
      </div>
      <PieceSheet entry={row} onClose={() => setPicked(null)} />
    </Panel>
  );
}

function Piece({ e, pearls, index, onPick }: { e: ShopEntry; pearls: number; index: number; onPick: () => void }) {
  const owned = e.owned > 0;
  const short = Math.max(0, e.price - pearls);
  const r = e.rarity as Rarity;
  return (
    <button
      type="button"
      class={cx('s-btq__card', `s-btq__card--r${r}`, owned && 'is-owned', !owned && short > 0 && 'is-short', e.asked && 'is-asked')}
      style={{ animationDelay: `${Math.min(index, 10) * 45}ms` }}
      onClick={onPick}
      data-item={e.item}
      aria-label={`${e.name}, ${RARITY_NAMES[r]}, ${owned ? 'ya es tuya' : `${e.price} perlas`}${e.asked ? ', la pediste' : e.newTier ? ', nueva' : ''}`}
    >
      {e.asked ? <span class="s-btq__asked"><Icon name="heart" size={20} />¡Lo pediste!</span> : <span class="s-btq__rar">{RARITY_NAMES[r]}</span>}
      {e.newTier && !e.asked && <span class="s-btq__new">Nuevo</span>}
      {e.wish && !e.asked && <span class="s-btq__wish" aria-hidden="true"><HeartShape /></span>}
      <ItemPic item={e.item} size={112} tone={RARITY_TONE[r]} />
      <span class="s-btq__name">{e.name}</span>
      {owned ? (
        <span class="s-btq__tag is-owned"><Icon name="check" size={20} mono />¡Ya es tuya!</span>
      ) : short > 0 ? (
        <span class="s-btq__tag is-short">Te faltan {formatNumber(short)}</span>
      ) : (
        <span class="s-btq__tag"><Price value={e.price} size={24} /></span>
      )}
    </button>
  );
}

/** A ride of the shelf "Para pasear", as the piece's sheet reads it: always there to buy, never a wish. */
const rideAsRow = (r: RideRow): CatalogueRow => ({ item: r.item, name: r.name, slot: 'ride', rarity: r.rarity as Rarity, price: r.price, level: r.level, locked: !r.open, owned: r.owned > 0, wish: false, today: true });

/** A piece, from any tab: buy it when it is on today's shelf, wish it, paint it when it is theirs. */
function PieceSheet({ entry, onClose }: { entry: CatalogueRow | null; onClose: () => void }) {
  const app = useApp();
  const profile = useProfile();
  const held = useRef<CatalogueRow | null>(null);
  if (entry) held.current = entry;
  const e = held.current;
  const [bought, setBought] = useState(false);
  const [worn, setWorn] = useState(false);
  const pic = useRef<HTMLDivElement>(null);
  const once = useOnce();
  useEffect(() => { if (entry) { setBought(false); setWorn(false); } }, [entry?.item]);
  const def = e ? app.game.data.items[e.item] : undefined;
  const slot = def?.outfit?.slot;
  const look = useThumb(profile && e && slot ? { kind: 'avatar', avatar: profile.avatar, outfit: drawnOutfit(profile, { ...profile.outfit, [slot]: e.item }), pose: 'full', size: 240 } : null);
  if (!e || !profile) return null;
  const r = e.rarity as Rarity;
  const owned = e.owned;
  const short = Math.max(0, e.price - profile.wallet.pearls);
  const forSale = e.today && !e.locked;
  const paint = dyeParts(def) > 0;
  const wearing = !!slot && profile.outfit[slot] === e.item, onWheels = slot === 'ride';

  const buy = once((): void => {
    const res = app.ok(app.actions.buy(e.item, 1));
    if (!res) return;
    app.audio.sfx(r >= 3 ? 'rare' : 'buy');
    confetti({ origin: centerOf(pic.current), count: r >= 3 ? 110 : 60 });
    setBought(true);
  });
  const wear = once((): void => {
    if (!app.ok(app.actions.equip(e.item))) return;
    app.audio.sfx('equip');
    setWorn(true);
  });

  const footer = owned ? (
    <div class="s-btq__foot">
      {wearing || worn
        ? <Button variant="secondary" size="lg" block icon="check" onClick={onClose}>{onWheels ? '¡Vámonos de paseo!' : '¡Te queda increíble!'}</Button>
        : <Button variant="good" size="lg" icon={onWheels ? 'ride' : 'shirt'} onClick={wear} block>{onWheels ? 'Usarlo' : 'Ponérmelo'}</Button>}
      {paint
        ? <Button tone="sky" size="lg" icon="paint" onClick={() => { onClose(); app.ui.open('dye', { item: e.item }); }} block>Pintar</Button>
        : <Button variant="secondary" size="lg" onClick={onClose} block>Seguir viendo</Button>}
    </div>
  ) : forSale && short === 0 ? (
    <Button variant="good" size="lg" block icon="pearl" onClick={buy} data-autofocus="">Comprar por {formatNumber(e.price)}</Button>
  ) : onWheels ? <Button size="lg" block disabled icon="pearl">Te faltan {formatNumber(short)}</Button> : <WishBox item={e.item} />;

  return (
    <Sheet open={!!entry} onClose={onClose} title={e.name} icon={slot ? SLOT[slot].icon : 'shirt'} iconTone="berry" size="md" class="s-btq__sheet" footer={footer}>
      <div class="s-btq__detail">
        <div class="s-btq__stage" ref={pic}>
          <span class={cx('s-btq__look', `tone-${RARITY_TONE[r]}`)}>
            {look ? <img src={look} alt={`Tú con ${e.name}`} draggable={false} /> : <span class="s-ppl__wait" />}
            <small>Así te ves</small>
          </span>
          <ItemPic item={drawId(profile, e.item)} size={120} tone={RARITY_TONE[r]} class={cx(bought && 's-btq__got')} />
        </div>
        {bought ? (
          <p class="s-btq__yay"><Icon name="sparkle" size={30} />{slot === 'ride' ? '¡Ya puedes pasear! Está en tu Ropa.' : '¡Es tuya! Ya está en tu Ropa.'}</p>
        ) : (
          <p class="s-btq__facts">
            <span class={cx('s-btq__pill', `tone-${RARITY_TONE[r]}`)}><Icon name="star" size={22} />{RARITY_NAMES[r]}</span>
            {slot && <span class="s-btq__pill"><Icon name={SLOT[slot].icon} size={22} />{SLOT[slot].label}</span>}
            {!owned && e.locked && <span class="s-btq__pill"><Icon name="lock" size={22} />Nivel {e.level}</span>}
            {owned ? <span class="s-btq__pill is-owned"><Icon name="check" size={22} mono />{onWheels ? 'En tu Ropa' : 'Ya es tuya'}</span> : <span class="s-btq__pill"><Price value={e.price} size={22} /></span>}
          </p>
        )}
        {!owned && short > 0 && <p class="bq-away"><Icon name="pearl" size={26} />{awayText(short)}</p>}
        {!owned && !e.today && !e.wish && short === 0 && !e.locked && <p class="bq-away is-enough"><Icon name="sparkle" size={26} />¡Ya te alcanza! Pídela y llega a la Boutique.</p>}
        {!owned && forSale && short === 0 && !onWheels && <WishBox item={e.item} />}
        {!bought && <GiveThing item={e.item} before={onClose} />}
      </div>
    </Sheet>
  );
}

defineScreen({ id: 'boutique', layout: 'full', component: BoutiqueScreen });
