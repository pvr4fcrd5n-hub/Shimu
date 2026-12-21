/**
 * Mochila (`bag`, full): Hallazgos, Semillas, Cajas, Pociones (once Mora taught one), Otros. Things are big tiles with their count;
 * tapping one opens its card (picture, name, the English word with a speaker, rarity, how many,
 * what it is for). Boxes are opened in `box`. Ropa lives in its own screen (a card in Otros says so).
 * "Nuevo" marks clear when the kid leaves a tab (or closes the Mochila) after seeing them.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { boxList, inventory, potionBook, type BagItem, type PotionBagItem } from '../../core/selectors';
import type { BoxTier, Rarity } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { Button, EmptyState, Icon, Panel, Sheet, Tabs, cx, formatNumber, uiSound, type TabItem } from '../kit';
import { RarityTag, TIER_INFO, ThingTile } from './bag/things';
import { BoxArt } from './box/BoxArt';
import { BottlePic, drink } from './potions/shared';
import './Bag.css';

type Tab = 'finds' | 'seeds' | 'boxes' | 'potions' | 'other';
const TIERS: BoxTier[] = ['big', 'medium', 'small'];

/** The card of one thing: big picture, English word, rarity, count and what it is for. */
function ThingCard({ it, onClose }: { it: BagItem; onClose: () => void }) {
  const app = useApp();
  const def = app.game.data.items[it.item];
  const thumb = useThumb({ kind: 'item', item: it.item, size: 160 });
  const english = def?.find?.english;
  const rarity = it.rarity as Rarity;
  useEffect(() => { if (english) app.say(english, 'en'); }, [it.item]);

  const uses: { icon: Parameters<typeof Icon>[0]['name']; text: string }[] = [];
  if (it.kind === 'find') {
    if (it.sell > 0) uses.push({ icon: 'shop', text: `Tito te lo compra: ${formatNumber(it.sell)} ${it.sell === 1 ? 'perla' : 'perlas'} cada uno.` });
    uses.push({ icon: 'heart', text: 'O regálaselo a un amigo de la isla.' });
  } else if (it.kind === 'seed') {
    const days = def?.seed?.days ?? 3;
    uses.push({ icon: 'seed', text: 'Siémbrala en tu huerto, junto a tu casita.' });
    uses.push({ icon: 'water', text: `Riégala ${days} días y ¡a cosechar!` });
  } else if (it.kind === 'gift') {
    uses.push({ icon: 'heart', text: 'Regálaselo a un amigo de la isla. ¡Le va a encantar!' });
  } else if (it.kind === 'sticker') {
    uses.push({ icon: 'book', text: 'Ya está pegada en tu Álbum.' });
  } else {
    uses.push({ icon: 'bag', text: 'Guárdalo en tu mochila.' });
  }

  return (
    <div class="s-bag__card">
      <div class={cx('s-bag__pic', `r-${rarity}`)}>
        {thumb ? <img src={thumb} alt="" draggable={false} /> : <span class="t-thumb-wait" />}
        {it.qty > 1 && <span class="s-bag__pic-count">×{formatNumber(it.qty)}</span>}
      </div>
      <h3 class="s-bag__name">{it.name}</h3>
      <div class="s-bag__tags">
        <RarityTag rarity={rarity} />
        <span class="s-bag__have">Tienes {formatNumber(it.qty)}</span>
      </div>
      {english && (
        <button type="button" class="s-bag__word" onClick={() => { uiSound('tap'); app.say(english, 'en'); }} aria-label={`Escuchar: ${english}`}>
          <span class="s-bag__word-flag">En inglés</span>
          <span class="s-bag__word-en" lang="en">{english}</span>
          <span class="s-bag__word-play"><Icon name="speaker" size={26} mono /></span>
        </button>
      )}
      {def?.desc && <p class="s-bag__desc">{def.desc}</p>}
      <ul class="s-bag__uses">
        {uses.map(u => <li key={u.text}><span class="s-bag__use-icon"><Icon name={u.icon} size={26} /></span>{u.text}</li>)}
      </ul>
      {it.kind === 'sticker' && (
        <Button variant="secondary" icon="book" onClick={() => { onClose(); app.ui.open('album', { tab: 'stickers' }); }}>Ver mi Álbum</Button>
      )}
    </div>
  );
}

function BoxRow({ tier, count, onOpen, index }: { tier: BoxTier; count: number; onOpen: () => void; index: number }) {
  const info = TIER_INFO[tier];
  return (
    <li class={cx('s-bag__box', `tone-${info.tone}`, `s-bag__box--${tier}`)} style={{ animationDelay: `${index * 60}ms` }}>
      <button type="button" class="s-bag__box-art" onClick={onOpen} aria-label={`Abrir una ${info.name}`}>
        <span class={cx(`bx-${tier}`, 's-bag__box-svg')}><BoxArt level={0} /></span>
      </button>
      <div class="s-bag__box-text">
        <span class="s-bag__box-name">{info.name}<span class="s-bag__box-qty" aria-label={`Tienes ${count}`}>×{count}</span></span>
        <span class="s-bag__box-count">{info.pieces === 1 ? 'Trae 1 sorpresa' : `Trae ${info.pieces} sorpresas`}</span>
      </div>
      <Button icon="gift" onClick={onOpen} class="s-bag__box-open">Abrir</Button>
    </li>
  );
}

function PotionRow({ it, index }: { it: PotionBagItem; index: number }) {
  const app = useApp();
  const def = app.game.data.items[it.item];
  return (
    <li class="s-bag__potion" style={{ animationDelay: `${index * 50}ms` }} data-item={it.item}>
      <span class="s-bag__potion-pic"><BottlePic item={it.item} size={76} /><b aria-label={`Tienes ${it.qty}`}>×{it.qty}</b></span>
      <div class="s-bag__potion-text">
        <span class="s-bag__potion-name">{it.name}</span>
        {def?.potion && (
          <button type="button" class="s-bag__potion-en" lang="en" onClick={() => { uiSound('tap'); app.say(def.potion!.english, 'en'); }} aria-label={`En inglés: ${def.potion.english}. Escuchar`}>
            <Icon name="speaker" size={20} mono />{def.potion.english}
          </button>
        )}
        <span class="s-bag__potion-desc">{def?.desc}</span>
      </div>
      <Button variant="primary" icon="glass" onClick={() => drink(app, it.item)} class="s-bag__potion-go">Tomar</Button>
    </li>
  );
}

function BagScreen({ props, close }: ScreenComponentProps<'bag'>) {
  const app = useApp();
  const pid = useProfileId();
  const inv = useSave((s, env) => (pid ? inventory(s, env, pid) : null), [pid]);
  const boxes = useSave(s => (pid ? boxList(s, pid) : null), [pid]);
  const brewed = useSave((s, env) => (pid ? potionBook(s, env, pid).brewed : 0), [pid]);
  const [tab, setTab] = useState<Tab>(props.tab ?? 'finds');
  const [open, setOpen] = useState<BagItem | null>(null);
  const seen = useRef(new Set<string>());

  const lists: Record<Exclude<Tab, 'boxes' | 'potions'>, BagItem[]> = {
    finds: inv?.finds ?? [],
    seeds: inv?.seeds ?? [],
    other: [...(inv?.gifts ?? []), ...(inv?.stickers ?? []), ...(inv?.other ?? [])],
  };
  const list = tab === 'boxes' || tab === 'potions' ? [] : lists[tab];

  useEffect(() => { for (const it of list) if (it.fresh) seen.current.add(it.item); }, [tab, inv]);
  const flushSeen = (): void => {
    if (!seen.current.size) return;
    const items = [...seen.current];
    seen.current.clear();
    app.actions.markSeen(items);
  };
  useEffect(() => () => flushSeen(), []);

  const fresh = (l: BagItem[]): boolean => l.some(i => i.fresh);
  const tabs: TabItem<Tab>[] = [
    { id: 'finds', label: 'Hallazgos', icon: 'shell', dot: tab !== 'finds' && fresh(lists.finds) },
    { id: 'seeds', label: 'Semillas', icon: 'seed', dot: tab !== 'seeds' && fresh(lists.seeds) },
    { id: 'boxes', label: 'Cajas', icon: 'gift', count: boxes?.boxes.length || undefined },
    ...(brewed > 0 || inv?.potions.length || tab === 'potions' ? [{ id: 'potions' as const, label: 'Pociones', icon: 'potion' as const }] : []),
    { id: 'other', label: 'Otros', icon: 'sparkle', dot: tab !== 'other' && fresh(lists.other) },
  ];
  const pick = (t: Tab): void => { flushSeen(); setTab(t); };
  const openBox = (tier: BoxTier): void => {
    const b = boxes?.boxes.find(x => x.tier === tier);
    if (b) app.ui.open('box', { boxId: b.id });
  };

  const total = list.reduce((n, i) => n + i.qty, 0);

  return (
    <Panel
      title="Mochila"
      icon="bag"
      iconTone="honey"
      onClose={close}
      class="s-bag"
      tabs={<Tabs items={tabs} value={tab} onChange={pick} label="Qué ver" tone="honey" idBase="s-bag" class={cx('t-tabs-fit', tabs.length > 4 && 't-tabs-fit--many')} />}
    >
      <div role="tabpanel" id={`s-bag-panel-${tab}`} aria-labelledby={`s-bag-tab-${tab}`} class="s-bag__panel" key={tab}>
        {tab === 'boxes' ? (
          boxes && boxes.boxes.length ? (
            <>
              <p class="s-bag__lead"><Icon name="sparkle" size={26} />¡Cada caja trae sorpresas y perlas!</p>
              <ul class="s-bag__boxes">
                {TIERS.filter(t => boxes[t] > 0).map((t, i) => <BoxRow key={t} tier={t} count={boxes[t]} index={i} onOpen={() => openBox(t)} />)}
              </ul>
            </>
          ) : (
            <EmptyState icon="gift" title="Aún no tienes cajas"
              text="Las ganas al completar tu día, al subir de nivel y con tu racha." />
          )
        ) : tab === 'potions' ? (
          inv?.potions.length ? (
            <>
              <p class="s-bag__lead"><Icon name="sparkle" size={26} />Tómate una y mira qué pasa. El efecto dura 10 minutos.</p>
              <ul class="s-bag__potions">{inv.potions.map((it, i) => <PotionRow key={it.item} it={it} index={i} />)}</ul>
            </>
          ) : (
            <EmptyState icon="potion" title="Ya no te quedan pociones"
              text="Prepara más con Mora, en su claro del bosquecito." />
          )
        ) : list.length ? (
          <>
            {tab === 'finds' && <p class="s-bag__lead"><Icon name="info" size={26} />Toca algo para saber cómo se dice en inglés.</p>}
            <div class="s-bag__grid">
              {list.map((it, i) => (
                <div class="s-bag__cell" key={it.item} style={{ animationDelay: `${Math.min(i, 16) * 25}ms` }}>
                  <ThingTile item={it.item} thumbSize={128} label={it.name} showLabel count={it.qty} isNew={it.fresh} onClick={() => setOpen(it)} />
                </div>
              ))}
            </div>
            {total > 0 && <p class="s-bag__total">{total === 1 ? '1 cosa' : `${formatNumber(total)} cosas`} en total</p>}
          </>
        ) : tab === 'finds' ? (
          <EmptyState icon="shell" title="Aún no encuentras nada"
            text="Busca conchas, bichitos, flores y frutas en la isla. ¡Brillan en el suelo!" />
        ) : tab === 'seeds' ? (
          <EmptyState icon="seed" title="Aún no tienes semillas"
            text="Tito las vende en su Tiendita. Siémbralas en tu huerto."
            action={<Button variant="secondary" icon="shop" onClick={() => app.ui.open('shop', { tab: 'buy' })}>Ir a la Tiendita</Button>} />
        ) : (
          <EmptyState icon="gift" title="Aquí guardas regalos"
            text="Pastelitos, tecitos y más para tus amigos. Los vende Tito." />
        )}

        {tab === 'other' && (inv?.outfits ?? 0) > 0 && (
          <button type="button" class="s-bag__ropa" onClick={() => { uiSound('tap'); app.ui.open('wardrobe', {}); }}>
            <span class="s-bag__ropa-icon"><Icon name="outfits" size={40} /></span>
            <span class="s-bag__ropa-text">
              <b>Tu ropa está en Ropa</b>
              <span>{inv!.outfits === 1 ? 'Tienes 1 pieza' : `Tienes ${formatNumber(inv!.outfits)} piezas`}</span>
            </span>
            <Icon name="next" size={28} mono class="s-bag__ropa-go" />
          </button>
        )}
      </div>

      <Sheet open={!!open} onClose={() => setOpen(null)} size="sm" label={open?.name ?? 'Detalle'}
        footer={<Button variant="good" icon="check" block onClick={() => setOpen(null)}>¡Listo!</Button>}>
        {open && <ThingCard it={open} onClose={() => setOpen(null)} />}
      </Sheet>
    </Panel>
  );
}

defineScreen({ id: 'bag', layout: 'full', component: BagScreen });
