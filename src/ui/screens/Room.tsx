/**
 * Inside a casita, and out in its garden (`room`, bare, world 'room'): drawn over the live 3D room.
 *   my room      "Salir", "Mi casita", and two big buttons: Decorar and Ropa (the wardrobe opens over
 *                the room and comes back to it). Tapping a piece shows its English word.
 *   the garden   the button on the right ("Jardín" / "Casita"), or the door itself, walks from one to
 *                the other (room/place.ts); everything else works the same in both, visits included.
 *   Decorar      "¡Listo!", the piece counter, "Guardar todo", the tray (bottom row on phones, a
 *                side panel on tablets) and, with a piece picked, a little bar with Girar / Guardar.
 *   a visit      "Salir", "Casita de <name>" and the "Su avance" card with the Cariñito button.
 * The screen writes `ui.room.edit` and `ui.room.insets` (measured from its own layout, so the 3D
 * room is framed in the free part); the bridge keeps the 3D room in step and writes `selected`.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { badges, room as roomOf } from '../../core/selectors';
import type { ViewInsets } from '../../engine/api';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { onBack } from '../app/back';
import { useApp, useProfileId, useSave, useUi } from '../app/context';
import type { RoomUi } from '../app/uiState';
import { Badge, Button, ConfirmDialog, Icon, IconButton, cx, toast, uiSound } from '../kit';
import { isMomentShowing } from '../hud/Moments';
import { WordBubble } from '../hud/WordBubble';
import { goPlace } from './room/place';
import { Tray } from './room/Tray';
import { VisitPanel } from './room/VisitPanel';
import './Room.css';

const DRAG_TIP = 'room_drag';
/** Been out in the garden: until then its button wears a little mark. */
const GARDEN_TIP = 'garden_door';
/** Same rule as the CSS: landscape and wide enough → side panel; otherwise a bottom tray. */
const SIDE_QUERY = '(orientation: landscape) and (min-width: 540px)';
const CURTAIN_CLOSE_MS = 650;
const CURTAIN_HOLD_MS = 500;

/** Layout box of an element relative to `root`, ignoring transforms (enter animations). */
function boxIn(el: HTMLElement, root: HTMLElement): { x: number; y: number; w: number; h: number } {
  let x = 0, y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

const sameInsets = (a: Partial<ViewInsets>, b: Partial<ViewInsets>): boolean =>
  (['top', 'right', 'bottom', 'left'] as const).every(k => (a[k] ?? 0) === (b[k] ?? 0));

/**
 * Measure what the controls cover and tell the bridge: elements marked `data-inset="top"` (top bar),
 * `"bottom"` (always at the bottom) or `"dock"` (bottom on phones, the right-hand panel on tablets).
 */
function useRoomInsets(root: { current: HTMLDivElement | null }): () => void {
  const app = useApp();
  const measure = (): void => {
    const el = root.current;
    if (!el || !el.offsetWidth) return;
    // a room that is closing (still mounted for its exit animation) no longer frames anything: if it
    // kept measuring while another room opens, the two would overwrite each other's insets for ever
    if (el.closest('.is-leaving')) return;
    const W = el.offsetWidth, H = el.offsetHeight;
    const side = window.matchMedia(SIDE_QUERY).matches;
    const ins: ViewInsets = { top: 0, right: 0, bottom: 0, left: 0 };
    el.querySelectorAll<HTMLElement>('[data-inset]').forEach(n => {
      if (!n.offsetWidth && !n.offsetHeight) return;
      const b = boxIn(n, el);
      const kind = n.dataset.inset;
      if (kind === 'top') ins.top = Math.max(ins.top, b.y + b.h + 6);
      else if (kind === 'dock' && side) ins.right = Math.max(ins.right, W - b.x + 6);
      else ins.bottom = Math.max(ins.bottom, H - b.y + 6);
    });
    const cur = app.ui.get().room;
    if (cur && sameInsets(cur.insets, ins)) return;
    app.ui.set({ room: { place: 'house', edit: false, selected: null, ...cur, insets: ins } });
  };
  useLayoutEffect(measure);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => measure());
    const watch = (): void => { ro.disconnect(); ro.observe(el); el.querySelectorAll('[data-inset]').forEach(n => ro.observe(n)); };
    watch();
    const mo = new MutationObserver(() => { watch(); measure(); });
    mo.observe(el, { childList: true, subtree: true });
    window.addEventListener('resize', measure);
    return () => { ro.disconnect(); mo.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  return measure;
}

/** The little bar over the picked piece: its name, Girar and A la Mochila (put it away). */
function PickedBar({ name, wall, onTurn, onStore }: { name: string; wall: boolean; onTurn: () => void; onStore: () => void }) {
  return (
    <div class="s-room__picked k-hud" role="group" aria-label={name}>
      <span class="s-room__picked-name">{name}</span>
      {!wall && <Button icon="refresh" tone="sky" size="md" onClick={onTurn}>Girar</Button>}
      {/* "A la Mochila", not "Guardar": a child who just moved a piece reads Guardar as "save" */}
      <Button icon="bag" tone="honey" size="md" onClick={onStore}>A la Mochila</Button>
    </div>
  );
}

function RoomScreen({ props, close }: ScreenComponentProps<'room'>) {
  const app = useApp();
  const pid = useProfileId();
  const visiting = !!props.owner && !!pid && props.owner !== pid;
  const ownerId = visiting ? props.owner! : pid;
  const roomUi = useUi(s => s.room);
  const place = roomUi?.place ?? 'house', outdoor = place === 'garden';
  const edit = !visiting && !!roomUi?.edit;
  const selected = edit ? roomUi?.selected ?? null : null;
  const info = useSave((s, env) => (pid && !visiting ? roomOf(s, env, pid, place) : null), [pid, visiting, place]);
  const ownerName = useSave(s => (ownerId ? s.profiles[ownerId]?.name ?? '' : ''), [ownerId]);
  const news = useSave((s, env) => (pid && !visiting ? badges(s, env, pid) : null), [pid, visiting]);
  const newCount = (outdoor ? news?.garden : news?.room) ?? 0, newThere = (outdoor ? news?.room : news?.garden) ?? 0;
  const tipSeen = useSave(s => !!s.settings.seenTips?.[DRAG_TIP]);
  const gardenSeen = useSave(s => !!s.settings.seenTips?.[GARDEN_TIP]);
  const root = useRef<HTMLDivElement>(null);
  const remeasure = useRoomInsets(root);
  const [folded, setFolded] = useState(false);
  // the finger that tapped the sibling also sends a click where the card now is: not a "fold" tap
  const unfoldedAt = useRef(0);
  const fold = (f: boolean): void => { if (f && Date.now() - unfoldedAt.current < 500) return; setFolded(f); };
  const [askStoreAll, setAskStoreAll] = useState(false);
  const leaving = useRef(false);
  const turnedAt = useRef(0);
  // ¡Listo! and Salir share the same corner: a double tap on ¡Listo! must not also leave the casita
  const doneAt = useRef(0);

  const setRoomUi = (patch: Partial<RoomUi>): void => {
    const cur = app.ui.get().room;
    app.ui.set({ room: { place: 'house', edit: false, selected: null, insets: {}, ...cur, ...patch } });
  };
  // a visit never decorates
  useEffect(() => { if (visiting && app.ui.get().room?.edit) setRoomUi({ edit: false }); }, [visiting]);
  useLayoutEffect(() => { remeasure(); }, [edit, folded, visiting, place]);
  useEffect(() => { if (outdoor && !gardenSeen) app.actions.markTipSeen(GARDEN_TIP); }, [outdoor, gardenSeen]);

  // the first-time hint goes away after the first real drag (a turn is not a drag)
  useEffect(() => {
    if (!edit || tipSeen) return;
    return app.world.on('roomPlace', e => {
      if (e.uid && Date.now() - turnedAt.current > 600) app.actions.markTipSeen(DRAG_TIP);
    });
  }, [edit, tipSeen]);
  // tapping the sibling in the room unfolds their card
  useEffect(() => {
    if (!visiting) return;
    return app.world.on('roomTap', e => { if (e.who === 'owner') { unfoldedAt.current = Date.now(); setFolded(false); } });
  }, [visiting]);

  // the back key / Android back: ¡Listo! first, then Salir (with the clouds), like the buttons. Root's own
  // back handling would close the screen without the curtain; this runs first (the key in the capture
  // phase, Android back through app/back.ts) and leaves overlays (sheets, dialogs), celebration cards
  // and screens on top of the room to the shell.
  const backRef = useRef<() => void>(() => {});
  useEffect(() => {
    const mine = (): boolean => app.ui.top()?.id === 'room' && !isMomentShowing() && !document.querySelector('.k-sheet-root, .k-coach-root, .h-welcome');
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || !mine()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      backRef.current();
    };
    window.addEventListener('keydown', onKey, true);
    const off = onBack(() => { if (!mine()) return false; backRef.current(); return true; });
    return () => { window.removeEventListener('keydown', onKey, true); off(); };
  }, []);

  if (!pid || !ownerId) return null;

  const leave = (fromBack = false): void => {
    if (leaving.current || (!fromBack && Date.now() - doneAt.current < 800)) return;
    leaving.current = true;
    app.ui.set({ curtain: 'Volviendo a la isla…' });
    setTimeout(() => {
      if (app.ui.top()?.id === 'room') close();
      setTimeout(() => { if (app.ui.get().curtain !== null) app.ui.set({ curtain: null }); }, CURTAIN_HOLD_MS);
    }, CURTAIN_CLOSE_MS);
  };

  backRef.current = () => { if (edit) done(); else leave(true); };

  const startEdit = (): void => { app.audio.sfx('open'); setRoomUi({ edit: true, selected: null }); };
  const done = (): void => {
    doneAt.current = Date.now();
    app.world.roomSelect(null);
    setRoomUi({ edit: false, selected: null });
    app.audio.sfx('success');
    app.world.celebrate('sparkle');
  };

  const picked = selected && info ? info.placed.find(p => p.uid === selected.uid) ?? null : null;
  const turn = (): void => {
    turnedAt.current = Date.now();
    if (app.world.roomRotate()) { uiSound('tap'); return; }
    uiSound('error');
    toast({ text: 'Aquí no cabe girado. Muévelo a otro lugar y prueba otra vez.', icon: 'refresh', tone: 'sky', id: 'room-turn', duration: 2600 });
  };
  const store = (): void => {
    if (!picked) return;
    if (!app.ok(app.actions.storeFurniture(picked.uid))) return;
    app.audio.sfx('close');
    toast({ text: `${picked.name} regresó a tu Mochila.`, icon: 'bag', tone: 'honey', id: 'room-store', duration: 2200 });
  };
  const storeAll = (): void => {
    setAskStoreAll(false);
    const r = app.ok(app.actions.storeAllFurniture(place));
    if (!r) return;
    app.audio.sfx('whoosh');
    toast({ text: r.stored ? '¡Listo! Todo está guardado en tu Mochila.' : 'No había nada que guardar.', icon: 'bag', tone: 'honey', id: 'room-store' });
  };

  const title = visiting ? `${outdoor ? 'Jardín' : 'Casita'} de ${ownerName}` : outdoor ? 'Mi jardín' : 'Mi casita';
  const go = (): void => goPlace(app.ui, outdoor ? 'house' : 'garden', n => app.audio.sfx(n));

  return (
    <div class={cx('s-room', edit && 'is-edit', visiting && 'is-visit', outdoor && 'is-garden')} ref={root} data-place={place}>
      <header class="s-room__top" data-inset="top">
        {edit
          ? <Button variant="good" icon="check" hud class="s-room__exit" onClick={done}>¡Listo!</Button>
          : <Button variant="secondary" icon="back" hud class="s-room__exit" onClick={() => leave()}>Salir</Button>}
        <h1 class="s-room__title k-hud">
          <Icon name={outdoor ? 'flower' : edit ? 'sofa' : 'home'} size={26} />
          {edit && info
            ? <span class="s-room__count" aria-label={`Decorar: ${info.count} de ${info.max} ${outdoor ? 'cosas en tu jardín' : 'muebles'}`}>{info.count}/{info.max}</span>
            : <span class={cx('s-room__title-t', (visiting || title.length > 15) && 'is-long')}>{title}</span>}
        </h1>
        {edit && (info && info.count > 0
          ? <IconButton icon="broom" label="Guardar todo" size="md" hud class="s-room__all" onClick={() => setAskStoreAll(true)} />
          : <span class="s-room__top-pad" aria-hidden="true" />)}
        {!edit && (
          <span class="s-room__act s-room__door">
            <Button variant="secondary" icon={outdoor ? 'home' : 'flower'} hud onClick={go}
              aria-label={outdoor ? `Entrar a la casita${newThere ? ', hay algo nuevo' : ''}` : `Ir al jardín${newThere || !gardenSeen ? ', hay algo nuevo' : ''}`}>
              {outdoor ? 'Casita' : 'Jardín'}
            </Button>
            {!visiting && (newThere > 0 ? <Badge count={newThere} class="s-room__badge" /> : !outdoor && !gardenSeen && <Badge variant="new" class="s-room__badge" />)}
          </span>
        )}
      </header>

      {edit && !tipSeen && !picked && (
        <p class="s-room__tip k-hud" role="status"><Icon name="hand" size={26} />{outdoor ? 'Toca algo y arrástralo con tu dedo' : 'Toca un mueble y arrástralo con tu dedo'}</p>
      )}

      {visiting && <VisitPanel ownerId={ownerId} folded={folded} onFold={fold} />}

      {!visiting && !edit && (
        <nav class="s-room__actions" data-inset="bottom" aria-label={title}>
          <span class="s-room__act">
            <Button icon="sofa" size="lg" class="s-room__decorate" onClick={startEdit}>Decorar</Button>
            {newCount > 0 && <Badge count={newCount} class="s-room__badge" />}
          </span>
          <Button icon="outfits" tone="berry" variant="secondary" size="lg" onClick={() => app.ui.open('wardrobe', {})}>Ropa</Button>
        </nav>
      )}

      {edit && info && (
        <div class="s-room__dock" data-inset="dock">
          <Tray info={info} asked={props.item} key={place} />
        </div>
      )}
      {edit && picked && <PickedBar key={picked.uid} name={picked.name} wall={picked.kind === 'wallhang'} onTurn={turn} onStore={store} />}

      <WordBubble />

      <ConfirmDialog open={askStoreAll} title={outdoor ? '¿Guardar todo lo de tu jardín?' : '¿Guardar todos los muebles?'} message="Todo regresa a tu Mochila. No se pierde nada y luego lo puedes volver a poner."
        icon="bag" iconTone="honey" confirmLabel="Sí, guardar" onConfirm={storeAll} onCancel={() => setAskStoreAll(false)} />
    </div>
  );
}

defineScreen({ id: 'room', layout: 'bare', world: 'room', component: RoomScreen });
