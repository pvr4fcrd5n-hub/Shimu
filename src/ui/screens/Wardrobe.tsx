/**
 * Ropa (`wardrobe`, bare, world wardrobe): the player stands in the 3D studio and changes clothes
 * live. Drag the free area to turn around. The panel docks at the bottom (phone) or on the right
 * (tablet): a strip of body parts (each shows what is worn there), the pieces owned for that part
 * (tap = ponérselo, tap again = quitárselo), and "Mis looks" (save, wear, delete up to 6 looks).
 * "Pintar" (over the studio) opens the Taller de color with the piece worn on that part.
 * "Nuevo" marks clear when the kid leaves a part (or closes Ropa) after seeing them.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { wardrobe as wardrobeOf, boxList } from '../../core/selectors';
import { drawId, drawnOutfit, dyeParts } from '../../core/dye';
import { OUTFIT_SLOTS, type EquippedOutfit, type OutfitSlot, type Rarity, type SavedOutfit } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { Button, ConfirmDialog, Icon, IconButton, Panel, cx, uiSound } from '../kit';
import { RarityTag, SLOT_INFO, ThingTile } from './bag/things';
import './Wardrobe.css';

type View = OutfitSlot | 'looks';

/** Panel size, shared by the CSS (custom properties) and the 3D framing (insets). */
const portrait = (w: number, h: number): boolean => w < h * 0.9;
const panelH = (h: number): number => Math.round(Math.min(h * 0.54, 500));
const panelW = (w: number): number => Math.round(Math.min(500, Math.max(380, w * 0.42)));

const sameOutfit = (a: EquippedOutfit, b: EquippedOutfit): boolean => OUTFIT_SLOTS.every(s => (a[s] ?? null) === (b[s] ?? null));

/** Drag anywhere in the free area to turn the avatar around. */
function TurnStage() {
  const app = useApp();
  const last = useRef<number | null>(null);
  const [used, setUsed] = useState(false);
  return (
    <div
      class="s-wr__stage"
      onPointerDown={e => { last.current = e.clientX; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
      onPointerMove={e => {
        if (last.current === null) return;
        const dx = e.clientX - last.current;
        last.current = e.clientX;
        if (dx) { app.world.turn(dx); if (!used) setUsed(true); }
      }}
      onPointerUp={() => { last.current = null; }}
      onPointerCancel={() => { last.current = null; }}
    >
      {!used && (
        <span class="s-wr__hint" aria-hidden="true">
          <Icon name="back" size={20} mono />
          Desliza para girar
          <Icon name="next" size={20} mono />
        </span>
      )}
    </div>
  );
}

/** Round body-part button: shows the worn piece, or the part's icon when nothing is worn. */
function SlotButton({ slot, worn, fresh, on, onPick }: { slot: OutfitSlot; worn: string | null; fresh: boolean; on: boolean; onPick: () => void }) {
  const thumb = useThumb(worn ? { kind: 'item', item: worn, size: 64 } : null);
  const info = SLOT_INFO[slot];
  return (
    <button type="button" role="tab" aria-selected={on} class={cx('s-wr__slot', on && 'is-on', worn && 'is-worn')} onClick={onPick}
      aria-label={`${info.label}${fresh ? ', hay algo nuevo' : ''}`} data-slot={slot}>
      <span class="s-wr__slot-disc" aria-hidden="true">
        {worn && thumb ? <img src={thumb} alt="" draggable={false} /> : <Icon name={info.icon} size={34} class="s-wr__slot-icon" />}
        {fresh && <span class="s-wr__slot-new" />}
      </span>
      <span class="s-wr__slot-label">{info.label}</span>
    </button>
  );
}

/** One saved look: the avatar wearing it. */
function LookCard({ look, index, current, onWear, onDelete }: { look: SavedOutfit; index: number; current: boolean; onWear: () => void; onDelete: () => void }) {
  const profile = useProfile();
  const thumb = useThumb(profile ? { kind: 'avatar', avatar: profile.avatar, outfit: drawnOutfit(profile, look.outfit), pose: 'full', size: 128 } : null);
  return (
    <div class={cx('s-wr__look', current && 'is-on')} style={{ animationDelay: `${index * 50}ms` }}>
      <button type="button" class="s-wr__look-pick" onClick={onWear} aria-pressed={current} aria-label={`Ponerme el look ${index + 1}`}>
        <span class="s-wr__look-pic">{thumb ? <img src={thumb} alt="" draggable={false} /> : <span class="t-thumb-wait" />}</span>
        {current && <span class="s-wr__look-on"><Icon name="check" size={16} mono /> Puesto</span>}
        <span class="s-wr__look-num">Look {index + 1}</span>
      </button>
      <IconButton icon="trash" label={`Borrar el look ${index + 1}`} size="md" class="s-wr__look-del" onClick={onDelete} />
    </div>
  );
}

function WardrobeScreen({ props, close }: ScreenComponentProps<'wardrobe'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const slots = useSave((s, env) => (pid ? wardrobeOf(s, env, pid) : []), [pid]);
  const boxes = useSave(s => (pid ? boxList(s, pid).boxes.length : 0), [pid]);
  const looks = profile?.savedOutfits ?? [];
  const outfit = profile?.outfit ?? {};

  const firstSlot = (): View => {
    const asked = props.item && slots.find(s => s.pieces.some(p => p.item === props.item))?.slot;
    if (asked) return asked;
    if (props.slot === 'looks') return 'looks';
    if (props.slot && (OUTFIT_SLOTS as readonly string[]).includes(props.slot)) return props.slot as OutfitSlot;
    return slots.find(s => s.pieces.some(p => p.fresh))?.slot ?? 'head';
  };
  const [view, setView] = useState<View>(firstSlot);
  const [tag, setTag] = useState<{ key: number; text: string; rarity?: Rarity } | null>(null);
  const [askDelete, setAskDelete] = useState<number | null>(null);
  const tagSeq = useRef(0);
  const seen = useRef(new Set<string>());

  const current = view === 'looks' ? null : slots.find(s => s.slot === view) ?? null;
  const anyPieces = slots.some(s => s.pieces.length > 0);

  // "Nuevo": what the kid has looked at is marked seen when they move on (or close Ropa)
  useEffect(() => {
    if (current) for (const p of current.pieces) if (p.fresh) seen.current.add(p.item);
  }, [current]);
  const flushSeen = (): void => {
    if (!seen.current.size) return;
    const items = [...seen.current];
    seen.current.clear();
    app.actions.markSeen(items);
  };
  useEffect(() => () => flushSeen(), []);

  // Paseos: the studio shows the character on its ride while that part is open
  useEffect(() => { app.world.showRide(view === 'ride' || view === 'looks'); return () => app.world.showRide(false); }, [view]);

  // the name tag over the studio fades after a moment
  useEffect(() => {
    if (!tag) return;
    const t = setTimeout(() => setTag(null), 2600);
    return () => clearTimeout(t);
  }, [tag]);
  const showTag = (text: string, rarity?: Rarity): void => setTag({ key: ++tagSeq.current, text, rarity });

  const pick = (v: View): void => {
    if (v === view) return;
    uiSound('tap');
    flushSeen();
    setView(v);
  };

  const wear = (item: string, worn: boolean): void => {
    if (!current) return;
    if (worn) {
      if (!app.ok(app.actions.unequip(current.slot))) return;
      app.audio.sfx('close');
      showTag('¡Fuera!');
      return;
    }
    const r = app.ok(app.actions.equip(item));
    if (!r) return;
    const def = app.game.data.items[item];
    app.audio.sfx('equip');
    if ((def?.rarity ?? 1) >= 4) app.world.celebrate('sparkle');
    showTag(def?.name ?? '¡Listo!', def?.rarity as Rarity | undefined);
    // the story asked for this piece: a look at it, and back to the island where it goes on
    if (item === props.item) setTimeout(() => { if (app.ui.top()?.id === 'wardrobe') close(); }, 1900);
  };

  const takeOff = (): void => {
    if (!current?.equipped) return;
    if (!app.ok(app.actions.unequip(current.slot))) return;
    app.audio.sfx('close');
    showTag('¡Fuera!');
  };

  /** ¡Sorpréndeme!: a random owned piece (or nothing) on every part. */
  const surprise = (): void => {
    if (!anyPieces) { uiSound('error'); showTag('Aún no tienes ropa'); return; }
    // a random owned piece (or nothing) on every part; roll again if it would look just like now
    type Pick = { slot: OutfitSlot; item: string | null };
    let picks: Pick[] = [];
    for (let attempt = 0; attempt < 8; attempt++) {
      picks = [];
      for (const s of slots) {
        if (!s.pieces.length || s.slot === 'ride') continue; // (the ride is not clothes: it stays as it is)
        const roll = Math.floor(Math.random() * (s.pieces.length + (s.slot === 'body' || s.slot === 'head' ? 0 : 1)));
        picks.push({ slot: s.slot, item: s.pieces[roll]?.item ?? null });
      }
      if (picks.some(p => (p.item ?? null) !== (slots.find(s => s.slot === p.slot)?.equipped ?? null))) break;
    }
    for (const p of picks) {
      if (p.item) { if (p.item !== slots.find(s => s.slot === p.slot)?.equipped) app.actions.equip(p.item); }
      else if (slots.find(s => s.slot === p.slot)?.equipped) app.actions.unequip(p.slot);
    }
    app.audio.sfx('equip');
    app.world.celebrate('sparkle');
    showTag('¡Look sorpresa!');
  };

  const saveLook = (): void => {
    const idx = app.ok(app.actions.saveOutfit(`Look ${looks.length + 1}`));
    if (idx === null) return;
    uiSound('success');
    app.world.celebrate('sparkle');
    showTag('¡Look guardado!');
  };
  const wearLook = (i: number): void => {
    if (!app.ok(app.actions.wearOutfit(i))) return;
    app.audio.sfx('equip');
    showTag(`¡Look ${i + 1}!`);
  };
  const deleteLook = (): void => {
    if (askDelete === null) return;
    if (app.ok(app.actions.deleteOutfit(askDelete))) uiSound('close');
    setAskDelete(null);
  };

  const max = CONFIG.limits.savedOutfits;
  const currentSaved = useMemo(() => looks.findIndex(l => sameOutfit(l.outfit, outfit)), [looks, outfit]);

  const strip = (
    <div class="s-wr__strip" role="tablist" aria-label="Partes del cuerpo">
      {slots.map(s => (
        <SlotButton key={s.slot} slot={s.slot} worn={s.equipped && profile ? drawId(profile, s.equipped) : s.equipped} fresh={s.pieces.some(p => p.fresh)} on={view === s.slot} onPick={() => pick(s.slot)} />
      ))}
      <button type="button" role="tab" aria-selected={view === 'looks'} class={cx('s-wr__slot s-wr__slot--looks', view === 'looks' && 'is-on')} onClick={() => pick('looks')} data-slot="looks">
        <span class="s-wr__slot-disc" aria-hidden="true"><Icon name="heart" size={34} /></span>
        <span class="s-wr__slot-label">Mis looks</span>
      </button>
    </div>
  );

  return (
    <div class="s-wr">
      <TurnStage />
      {tag && (
        <div class="s-wr__tag" key={tag.key} aria-live="polite">
          <span class="s-wr__tag-text">{tag.text}</span>
          {tag.rarity && tag.rarity > 1 && <RarityTag rarity={tag.rarity} />}
        </div>
      )}
      <Button icon="dice" tone="honey" size="sm" hud class="s-wr__dice" onClick={surprise}>¡Sorpréndeme!</Button>
      {current?.equipped && dyeParts(app.game.data.items[current.equipped]) > 0 && (
        <Button icon="paint" tone="sky" size="sm" hud class="s-wr__paint" onClick={() => app.ui.open('dye', { item: current.equipped! })} data-paint={current.equipped}>Pintar</Button>
      )}

      <div class="s-wr__dock">
        <Panel title="Ropa" icon="outfits" iconTone="berry" onClose={close} enter={false} class="s-wr__panel" tabs={strip}
          headerExtra={view === 'looks' ? <span class="s-wr__count">{looks.length}/{max}</span> : undefined}>
          {current && (
            current.pieces.length ? (
              <div class="s-wr__grid" role="tabpanel" aria-label={SLOT_INFO[current.slot].label} key={current.slot}>
                <button type="button" class={cx('s-wr__none', !current.equipped && 'is-on')} onClick={() => { uiSound('tap'); takeOff(); }}
                  aria-pressed={!current.equipped} aria-label="Sin nada">
                  <span class="s-wr__none-frame"><Icon name="close" size={28} mono /><span class="s-wr__none-label">Nada</span></span>
                </button>
                {(props.item ? [...current.pieces].sort((a, b) => Number(b.item === props.item) - Number(a.item === props.item)) : current.pieces).map((p, i) => (
                  <div class={cx('s-wr__cell', p.item === props.item && !p.worn && 'is-asked')} key={p.item} style={{ animationDelay: `${Math.min(i + 1, 12) * 35}ms` }}>
                    <ThingTile item={profile ? drawId(profile, p.item) : p.item} label={p.name} selected={p.worn} isNew={p.fresh} onClick={() => wear(p.item, p.worn)} />
                  </div>
                ))}
              </div>
            ) : (
              <div class="s-wr__empty" role="tabpanel" aria-label={SLOT_INFO[current.slot].label}>
                <span class="s-wr__empty-icon" aria-hidden="true"><Icon name={SLOT_INFO[current.slot].icon} size={40} /></span>
                <p class="s-wr__empty-title">Aún no tienes nada {SLOT_INFO[current.slot].empty}</p>
                <p class="s-wr__empty-text">{current.slot === 'ride' ? 'Los paseos están en la Boutique, en “Para pasear”.' : boxes ? '¡Tienes cajas por abrir! A lo mejor sale algo.' : 'Gana cajas en tu día o compra ropa en la Boutique.'}</p>
                {boxes && current.slot !== 'ride'
                  ? <Button icon="gift" onClick={() => app.ui.open('box', {})}>Abrir caja</Button>
                  : <Button variant="secondary" icon="shop" onClick={() => app.ui.open('boutique', {})}>Ir a la Boutique</Button>}
              </div>
            )
          )}
          {view === 'looks' && (
            <div class="s-wr__looks" role="tabpanel" aria-label="Mis looks">
              {looks.map((l, i) => (
                <LookCard key={i} look={l} index={i} current={i === currentSaved} onWear={() => wearLook(i)} onDelete={() => { uiSound('tap'); setAskDelete(i); }} />
              ))}
              {looks.length < max ? (
                <button type="button" class={cx('s-wr__look s-wr__look--add', currentSaved >= 0 && 'is-dim')} onClick={currentSaved >= 0 ? () => { uiSound('error'); showTag('Ese look ya está guardado'); } : saveLook}
                  style={{ animationDelay: `${looks.length * 50}ms` }}>
                  <span class="s-wr__add-plus" aria-hidden="true"><Icon name="plus" size={40} mono /></span>
                  <span class="s-wr__add-text">{currentSaved >= 0 ? 'Ya está guardado' : 'Guardar este look'}</span>
                </button>
              ) : (
                <p class="s-wr__full"><Icon name="info" size={26} />Ya guardaste {max} looks. Borra uno para guardar otro.</p>
              )}
              {!looks.length && <p class="s-wr__looks-tip">Arma tu look favorito y guárdalo aquí para ponértelo con un toque.</p>}
            </div>
          )}
        </Panel>
      </div>

      <ConfirmDialog open={askDelete !== null} title={`¿Borrar el look ${(askDelete ?? 0) + 1}?`} message="La ropa no se borra, solo el look guardado."
        icon="trash" iconTone="coral" confirmLabel="Sí, borrar" confirmVariant="warn" onConfirm={deleteLook} onCancel={() => setAskDelete(null)} />
    </div>
  );
}

defineScreen({
  id: 'wardrobe',
  layout: 'bare',
  world: 'wardrobe',
  insets: (w, h) => (portrait(w, h) ? { bottom: panelH(h) + 12, top: 70 } : { right: panelW(w) + 24, top: 20 }),
  component: WardrobeScreen,
});
