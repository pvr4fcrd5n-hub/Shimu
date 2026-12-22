/**
 * The Decorar tray: tabs by kind (Muebles, Tapetes, Adornos, Pared) plus Estilo (Papel tapiz, Piso
 * and how big the casita is). In the garden: Jardín (trees, flowers, games), Caminos, Adornos, Muebles
 * (what also lives indoors) and Estilo (Cerca, Suelo). A tile with a free copy pops the piece into the
 * room, selected and ready to drag; a tile whose copies all stand here reads "En tu cuarto" ("En tu
 * jardín") and picks that piece instead; one whose copies stand in the other place says so.
 * "Nuevo" marks clear once their tab was looked at.
 * Upright phones: one horizontally scrolling row of big tiles. Landscape (tablets, a sideways phone): a grid in a side panel.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { errorText, type RoomInfo, type StyleOption, type TrayItem } from '../../../core/selectors';
import { useApp, useThumb } from '../../app/context';
import { Icon, ItemTile, cx, formatNumber, toast, uiSound, type Rarity } from '../../kit';
import { FrameGlyph, PathGlyph, PlainSwatch, RugGlyph } from './glyphs';

export type TabId = TrayItem['kind'] | 'plants' | 'paths' | 'style';

interface Tab { id: TabId; label: string; art: ComponentChildren; empty: string; has: (t: TrayItem) => boolean }

const STYLE: Tab = { id: 'style', label: 'Estilo', art: <Icon name="paint" size={30} />, empty: '', has: () => false };
const HOUSE_TABS: Tab[] = [
  { id: 'floor', label: 'Muebles', art: <Icon name="sofa" size={30} />, empty: 'Aún no tienes muebles.', has: t => t.kind === 'floor' },
  { id: 'rug', label: 'Tapetes', art: <RugGlyph />, empty: 'Aún no tienes tapetes.', has: t => t.kind === 'rug' },
  { id: 'surface', label: 'Adornos', art: <Icon name="flower" size={30} />, empty: 'Aún no tienes adornos.', has: t => t.kind === 'surface' },
  { id: 'wallhang', label: 'Pared', art: <FrameGlyph />, empty: 'Aún no tienes cosas para colgar.', has: t => t.kind === 'wallhang' },
  STYLE,
];
const GARDEN_TABS: Tab[] = [
  { id: 'plants', label: 'Jardín', art: <Icon name="tree" size={30} />, empty: 'Aún no tienes cosas de jardín.', has: t => t.outdoor && t.kind === 'floor' },
  { id: 'paths', label: 'Caminos', art: <PathGlyph />, empty: 'Aún no tienes caminos.', has: t => t.kind === 'rug' },
  { id: 'surface', label: 'Adornos', art: <Icon name="flower" size={30} />, empty: 'Aún no tienes adornos.', has: t => t.kind === 'surface' },
  { id: 'floor', label: 'Muebles', art: <Icon name="sofa" size={30} />, empty: 'Aún no tienes muebles.', has: t => !t.outdoor && t.kind === 'floor' },
  STYLE,
];

/** One piece of furniture in the tray. */
function FurnitureTile({ t, garden, onPick }: { t: TrayItem; garden: boolean; onPick: () => void }) {
  const thumb = useThumb({ kind: 'item', item: t.item, size: 112 });
  const inRoom = t.free <= 0;
  const where = t.placed <= 0 ? (garden ? 'En tu casita' : 'En tu jardín') : garden ? 'En tu jardín' : 'En tu cuarto';
  return (
    <div class={cx('s-room__tile', inRoom && 'is-in-room')} data-item={t.item}>
      <ItemTile
        thumb={thumb ?? <span class="s-room__wait" />}
        label={inRoom ? `${t.name}, ${where.toLowerCase()}` : t.name}
        rarity={t.rarity as Rarity}
        count={t.free > 1 ? t.free : undefined}
        isNew={t.fresh}
        onClick={onPick}
      />
      <span class="s-room__tile-cap" aria-hidden="true">{inRoom ? where : t.name}</span>
    </div>
  );
}

/** One wallpaper, floor, fence or ground. */
function StyleTile({ o, surface, onPick }: { o: StyleOption; surface: 'wall' | 'floor' | 'fence' | 'ground'; onPick: () => void }) {
  const thumb = useThumb(o.item ? { kind: 'item', item: o.item, size: 112 } : null);
  const art = o.item ? thumb ?? <span class="s-room__wait" /> : <span class="s-room__plain"><PlainSwatch surface={surface} /></span>;
  return (
    <div class={cx('s-room__tile', o.on && 'is-on')} data-style={o.item ?? `plain-${surface}`}>
      <ItemTile thumb={art} label={o.on ? `${o.name}, puesto` : o.name} selected={o.on} isNew={o.fresh} onClick={onPick} />
      <span class="s-room__tile-cap" aria-hidden="true">{o.on ? 'Puesto' : o.name}</span>
    </div>
  );
}

/** How big the casita is and what Castor can do about it; a tap goes to his workshop (while it can still grow). */
function GrowCard({ info, onGo }: { info: RoomInfo; onGo: () => void }) {
  const e = info.expansion;
  const garden = info.where === 'garden';
  let text: string;
  if (garden) {
    text = e.next === null ? '¡Tu jardín ya es de los más grandes!'
      : e.can ? `¡Tu jardín puede crecer! Castor amplía tu casita por ${formatNumber(e.pearls)} perlas.`
      : e.levelOk ? 'Tu jardín crece cuando Castor amplía tu casita.'
      : `Tu jardín crece con tu casita. Castor la amplía desde el nivel ${e.level}.`;
  } else if (e.next === null) text = '¡Tu casita ya es de las más grandes!';
  else if (e.can) text = `¡Ya puedes! Castor puede hacer tu casita más grande por ${formatNumber(e.pearls)} perlas.`;
  else if (!e.levelOk) text = `Castor puede hacerla más grande cuando llegues al nivel ${e.level}.`;
  else text = `Castor puede hacerla más grande por ${formatNumber(e.pearls)} perlas. ¡Sigue juntando!`;
  const body = (
    <>
      <span class="s-room__grow-size" aria-hidden="true">
        <Icon name={garden ? 'flower' : 'home'} size={30} />
        <b>{info.size}×{info.size}</b>
      </span>
      <span class="s-room__grow-text">
        <span class="u-sr-only">{garden ? 'Tu jardín' : 'Tu casita'} mide {info.size} por {info.size}. </span>
        {text}
      </span>
      {e.next !== null && !e.can && e.levelOk && <span class="s-room__grow-pearl" aria-hidden="true"><Icon name="pearl" size={22} />{formatNumber(e.pearls)}</span>}
    </>
  );
  if (e.next === null) return <div class="s-room__grow" data-grow="max">{body}</div>;
  return (
    <button type="button" class={cx('s-room__grow is-tap', e.can && 'is-ready')} data-grow={e.can ? 'ready' : 'later'} onClick={onGo}>
      {body}
      <span class="s-room__go" aria-hidden="true"><Icon name="next" size={22} mono /></span>
      <span class="u-sr-only"> Ir al Taller de Castor.</span>
    </button>
  );
}

export interface TrayProps {
  info: RoomInfo;
  /** The piece somebody asked for: its shelf first, and the piece at the front of it. */
  asked?: string;
  /** A new piece was put in the room (the screen hides the first-time hint, plays the sound). */
  onAdded?: () => void;
}

export function Tray({ info, asked, onAdded }: TrayProps) {
  const app = useApp();
  const garden = info.where === 'garden';
  const TABS = garden ? GARDEN_TABS : HOUSE_TABS;
  const tabOf = (id: TabId): Tab => TABS.find(t => t.id === id)!;
  const first = (): TabId => (TABS.find(t => asked && t.id !== 'style' && info.tray.some(i => t.has(i) && i.item === asked))?.id
    ?? TABS.find(t => t.id !== 'style' && info.tray.some(i => t.has(i) && i.fresh))?.id
    ?? (info.walls.some(o => o.fresh) || info.floors.some(o => o.fresh) ? 'style' : TABS[0].id));
  const [tab, setTab] = useState<TabId>(first);
  const seen = useRef(new Set<string>());
  const scroller = useRef<HTMLDivElement>(null);
  // Decorar sits where the first tiles slide in: the second tap of a double tap on Decorar must not
  // drop a piece into the room
  const born = useRef(Date.now());
  const justOpened = (): boolean => Date.now() - born.current < 500;

  const items = tab === 'style' ? [] : info.tray.filter(tabOf(tab).has).sort((a, b) => Number(b.item === asked) - Number(a.item === asked));
  const freshIn = (id: TabId): boolean => (id === 'style' ? info.walls.some(o => o.fresh) || info.floors.some(o => o.fresh) : info.tray.some(t => tabOf(id).has(t) && t.fresh));

  // "Nuevo": what the kid looked at is marked seen when they move on (or finish decorating)
  useEffect(() => {
    if (tab === 'style') { for (const o of [...info.walls, ...info.floors]) if (o.fresh && o.item) seen.current.add(o.item); }
    else for (const t of items) if (t.fresh) seen.current.add(t.item);
  }, [tab, info]);
  const flushSeen = (): void => {
    if (!seen.current.size) return;
    const list = [...seen.current];
    seen.current.clear();
    app.actions.markSeen(list);
  };
  useEffect(() => () => flushSeen(), []);

  const pickTab = (id: TabId): void => {
    if (id === tab || justOpened()) return;
    uiSound('tap');
    flushSeen();
    setTab(id);
    if (scroller.current) { scroller.current.scrollLeft = 0; scroller.current.scrollTop = 0; }
  };

  const add = (t: TrayItem): void => {
    if (justOpened()) return;
    if (t.free <= 0) {
      // every copy already stands in the room: pick it there so the kid sees where it is
      const p = info.placed.find(q => q.item === t.item);
      uiSound('tap');
      // the bar over the picked piece names it; a toast on top of that bar would only cover its buttons
      if (p) app.world.roomSelect(p.uid);
      else toast({
        text: garden ? `${t.name}: está en tu casita. Para traerlo, guárdalo allá en tu Mochila.` : `${t.name}: está en tu jardín. Para traerlo, guárdalo allá en tu Mochila.`,
        icon: garden ? 'home' : 'flower', tone: 'peach', id: 'room-tray', duration: 3400,
      });
      return;
    }
    if (info.count >= info.max) {
      uiSound('error');
      toast({ text: errorText('limit_reached', 'placeFurniture'), icon: 'sofa', tone: 'peach', id: 'room-tray' });
      return;
    }
    if (!app.world.roomAdd(t.item)) {
      uiSound('error');
      toast({ text: 'Ya no hay un lugar libre para eso. Guarda o mueve algo primero.', icon: 'sofa', tone: 'peach', id: 'room-tray' });
      return;
    }
    uiSound('tap');
    onAdded?.();
  };

  const applyStyle = (o: StyleOption, surface: 'wall' | 'floor'): void => {
    if (o.on) { uiSound('tap'); return; }
    if (!app.ok(app.actions.setRoomStyle(surface === 'wall' ? { wall: o.item } : { floor: o.item }, info.where))) return;
    app.audio.sfx('equip');
  };

  // the notes that say where more comes from are one tap away from that shop
  const go = (to: 'expand' | 'styles' | 'furniture'): void => {
    if (justOpened()) return;
    uiSound('tap');
    if (to === 'furniture') app.ui.open('shop', { tab: 'furniture', ...(garden && tab !== 'floor' ? { section: 'garden' as const } : {}) });
    else app.ui.open('workshop', { tab: to });
  };

  const tabInfo = tabOf(tab);
  const surfaces = garden ? ['fence', 'ground'] as const : ['wall', 'floor'] as const;
  const here = garden ? 'en tu jardín' : 'en tu cuarto';

  return (
    <div class="s-room__tray" data-tab={tab}>
      <div class="s-room__tabs" role="tablist" aria-label="Qué poner">
        {TABS.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} class={cx('s-room__tab', tab === t.id && 'is-on')}
            onClick={() => pickTab(t.id)} data-tab={t.id} aria-label={`${t.label}${freshIn(t.id) ? ', hay algo nuevo' : ''}`}>
            <span class="s-room__tab-art" aria-hidden="true">{t.art}{freshIn(t.id) && <span class="s-room__tab-new" />}</span>
            <span class="s-room__tab-label">{t.label}</span>
          </button>
        ))}
      </div>

      <div class="s-room__shelf" role="tabpanel" aria-label={tabInfo.label} ref={scroller} key={tab}>
        {tab === 'style' ? (
          <>
            <span class="s-room__shelf-h"><Icon name="paint" size={22} />{garden ? 'Cerca' : 'Papel tapiz'}</span>
            {info.walls.map((o, i) => (
              <div class="s-room__cell" key={'w' + (o.item ?? '')} style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
                <StyleTile o={o} surface={surfaces[0]} onPick={() => applyStyle(o, 'wall')} />
              </div>
            ))}
            <span class="s-room__shelf-h"><Icon name="paint" size={22} />{garden ? 'Suelo' : 'Piso'}</span>
            {info.floors.map((o, i) => (
              <div class="s-room__cell" key={'f' + (o.item ?? '')} style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
                <StyleTile o={o} surface={surfaces[1]} onPick={() => applyStyle(o, 'floor')} />
              </div>
            ))}
            <button type="button" class="s-room__shelf-go" onClick={() => go('styles')} data-go="styles">
              <span>{garden ? 'Castor vende cercas y suelos nuevos cada día.' : 'Castor vende papel tapiz y pisos nuevos cada día.'}</span>
              <b>Ir al Taller<Icon name="next" size={18} mono /></b>
            </button>
            <GrowCard info={info} onGo={() => go('expand')} />
          </>
        ) : items.length ? (
          <>
            {items.map((t, i) => (
              <div class={cx('s-room__cell', t.item === asked && t.free > 0 && 'is-asked')} key={t.item} style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
                <FurnitureTile t={t} garden={garden} onPick={() => add(t)} />
              </div>
            ))}
            {/* the end of the shelf says where more comes from (and when every piece of this kind already stands here) */}
            <button type="button" class="s-room__shelf-go" onClick={() => go('furniture')} data-go="furniture">
              <span>{items.every(t => t.free <= 0 && t.placed > 0) ? `Todo está ${here}. ` : ''}Lo nuevo sale en las cajitas y con Tito.</span>
              <b>Ver Muebles<Icon name="next" size={18} mono /></b>
            </button>
          </>
        ) : (
          <div class="s-room__empty">
            <span class="s-room__empty-art" aria-hidden="true">{tabInfo.art}</span>
            <p class="s-room__empty-text"><b>{tabInfo.empty}</b> Salen en las cajitas, con Tito y en las Colecciones.</p>
            <button type="button" class="s-room__shelf-go is-wide" onClick={() => go('furniture')} data-go="furniture" aria-label="Ver los Muebles de Tito">
              <b>Ver Muebles<Icon name="next" size={18} mono /></b>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
