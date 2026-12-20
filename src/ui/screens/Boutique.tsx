/**
 * Boutique (`boutique`, full): today's outfit pieces (`boutique`, the same rotation for both twins).
 *   grid     big picture cards: rarity ribbon, name, price tag; "¡Ya es tuya!" stamp when owned;
 *            not enough pearls → "Te faltan N" and a gentle shake.
 *   sheet    tap a piece: the piece and the player wearing it (avatar thumbnail with the piece on),
 *            where it goes, the price → `buy` → confetti, "¡Es tuya!" and "Ponérmelo" (`equip`).
 * A ribbon says the pieces change tomorrow, so nothing feels like now-or-never.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { boutique, type ShopEntry } from '../../core/selectors';
import type { OutfitSlot, Rarity } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Chip, EmptyState, Icon, Panel, RARITY_NAMES, Sheet, confetti, cx, formatNumber, type IconName } from '../kit';
import { ItemPic, Price, centerOf, useNope, useOnce } from './shop/parts';
import './Boutique.css';

const SLOT: Record<OutfitSlot, { label: string; icon: IconName }> = {
  head: { label: 'Cabeza', icon: 'hat' },
  face: { label: 'Cara', icon: 'eye' },
  neck: { label: 'Cuello', icon: 'medal' },
  body: { label: 'Cuerpo', icon: 'shirt' },
  back: { label: 'Espalda', icon: 'backpack' },
  hand: { label: 'Mano', icon: 'hand' },
  feet: { label: 'Pies', icon: 'paw' },
};
const RARITY_TONE: Record<Rarity, 'sky' | 'leaf' | 'lilac' | 'honey'> = { 1: 'sky', 2: 'leaf', 3: 'lilac', 4: 'honey' };

function BoutiqueScreen({ close }: ScreenComponentProps<'boutique'>) {
  const pid = useProfileId();
  const profile = useProfile();
  const stock = useSave((s, env) => (pid ? boutique(s, env, pid) : []), [pid]);
  const [picked, setPicked] = useState<string | null>(null);
  if (!profile) return null;
  const pearls = profile.wallet.pearls;
  const entry = picked ? stock.find(e => e.item === picked) ?? null : null;
  const allMine = stock.length > 0 && stock.every(e => e.owned > 0);

  return (
    <Panel
      title="Boutique"
      icon="shirt"
      iconTone="berry"
      onClose={close}
      class="s-btq"
      headerExtra={<Chip icon="pearl" value={pearls} label="Perlas" size="sm" fxTarget="pearl" />}
    >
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
      <PieceSheet entry={entry} onClose={() => setPicked(null)} />
    </Panel>
  );
}

function Piece({ e, pearls, index, onPick }: { e: ShopEntry; pearls: number; index: number; onPick: () => void }) {
  const [nope, shake] = useNope();
  const owned = e.owned > 0;
  const short = Math.max(0, e.price - pearls);
  const r = e.rarity as Rarity;
  return (
    <button
      type="button"
      key={nope}
      class={cx('s-btq__card', `s-btq__card--r${r}`, owned && 'is-owned', !owned && short > 0 && 'is-short', nope > 0 && 's-ppl-nope')}
      style={{ animationDelay: nope ? undefined : `${Math.min(index, 10) * 45}ms` }}
      onClick={() => (owned || short === 0 ? onPick() : shake())}
      aria-label={`${e.name}, ${RARITY_NAMES[r]}, ${owned ? 'ya es tuya' : `${e.price} perlas`}${e.newTier ? ', nueva' : ''}`}
    >
      <span class="s-btq__rar">{RARITY_NAMES[r]}</span>
      {e.newTier && <span class="s-btq__new">Nuevo</span>}
      <ItemPic item={e.item} size={112} tone={RARITY_TONE[r]} />
      <span class="s-btq__name">{e.name}</span>
      {owned ? (
        <span class="s-btq__tag is-owned"><Icon name="check" size={20} mono />¡Ya es tuya!</span>
      ) : short > 0 ? (
        <span class="s-btq__tag is-short"><Icon name="lock" size={20} />Te faltan {formatNumber(short)}</span>
      ) : (
        <span class="s-btq__tag"><Price value={e.price} size={24} /></span>
      )}
    </button>
  );
}

function PieceSheet({ entry, onClose }: { entry: ShopEntry | null; onClose: () => void }) {
  const app = useApp();
  const profile = useProfile();
  const held = useRef<ShopEntry | null>(null);
  if (entry) held.current = entry;
  const e = held.current;
  const [bought, setBought] = useState(false);
  const [worn, setWorn] = useState(false);
  const pic = useRef<HTMLDivElement>(null);
  const once = useOnce();
  useEffect(() => { if (entry) { setBought(false); setWorn(false); } }, [entry?.item]);
  const def = e ? app.game.data.items[e.item] : undefined;
  const slot = def?.outfit?.slot;
  const look = useThumb(profile && e && slot ? { kind: 'avatar', avatar: profile.avatar, outfit: { ...profile.outfit, [slot]: e.item }, pose: 'full', size: 240 } : null);
  if (!e || !profile) return null;
  const r = e.rarity as Rarity;
  const owned = e.owned > 0;
  const wearing = !!slot && profile.outfit[slot] === e.item;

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
    wearing || worn ? (
      <Button variant="secondary" size="lg" block icon="check" onClick={onClose}>¡Te queda increíble!</Button>
    ) : (
      <div class="s-btq__foot">
        <Button variant="good" size="lg" icon="shirt" onClick={wear} block>Ponérmelo</Button>
        <Button variant="secondary" size="lg" onClick={onClose} block>Seguir viendo</Button>
      </div>
    )
  ) : (
    <Button variant="good" size="lg" block icon="pearl" onClick={buy} disabled={!e.canBuy} data-autofocus="">
      {e.canBuy ? `Comprar por ${formatNumber(e.price)}` : `Te faltan ${formatNumber(Math.max(0, e.price - profile.wallet.pearls))}`}
    </Button>
  );

  return (
    <Sheet open={!!entry} onClose={onClose} title={e.name} icon={slot ? SLOT[slot].icon : 'shirt'} iconTone="berry" size="md" class="s-btq__sheet" footer={footer}>
      <div class="s-btq__detail">
        <div class="s-btq__stage" ref={pic}>
          <span class={cx('s-btq__look', `tone-${RARITY_TONE[r]}`)}>
            {look ? <img src={look} alt={`Tú con ${e.name}`} draggable={false} /> : <span class="s-ppl__wait" />}
            <small>Así te ves</small>
          </span>
          <ItemPic item={e.item} size={120} tone={RARITY_TONE[r]} class={cx(bought && 's-btq__got')} />
        </div>
        {bought ? (
          <p class="s-btq__yay"><Icon name="sparkle" size={30} />¡Es tuya! Ya está en tu Ropa.</p>
        ) : (
          <p class="s-btq__facts">
            <span class={cx('s-btq__pill', `tone-${RARITY_TONE[r]}`)}><Icon name="star" size={22} />{RARITY_NAMES[r]}</span>
            {slot && <span class="s-btq__pill"><Icon name={SLOT[slot].icon} size={22} />{SLOT[slot].label}</span>}
            {owned ? <span class="s-btq__pill is-owned"><Icon name="check" size={22} mono />Ya es tuya</span> : <span class="s-btq__pill"><Price value={e.price} size={22} /></span>}
          </p>
        )}
      </div>
    </Sheet>
  );
}

defineScreen({ id: 'boutique', layout: 'full', component: BoutiqueScreen });
