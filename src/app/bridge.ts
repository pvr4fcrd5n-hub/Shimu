/**
 * The bridge: the only place where the 3D world, the game rules and the UI state meet.
 *   save  → world   the player's look, the twin, today's finds, quest markers, season, garden, island
 *   world → rules   picking up finds, shaking trees, visiting places, using spots and friends
 *   rules → world   celebrations and sounds for game events; full-screen "moments" for the UI
 *   UI    → world   which mode the world is in while a screen is open
 *   the story       El secreto del Faro on the islands: ./story.ts
 *   casitas         the four lots (roofs, labels, empty lots hidden), entering a room behind the
 *                   cloud curtain, the 3D room kept in step with the save, decorating and visits
 */
import { RIDE_SFX } from '../audio/rides';
import { itemColors, itemDef, npcDef } from '../data';
import { islandLayout } from '../data/islands';
import type { SpotDef } from '../data/islandDef';
import { CONFIG } from '../core/config';
import { cinema, errorText, fiesta, fishing, garden, grapes, hiddenSpawns, houses, mailbox, otherProfiles, pet as petOf, placeCheck, potionBook, questLog, roomState, rosca, worldState } from '../core/selectors';
import type { GameEvent, IslandId, Profile, ProfileId, SaveFile } from '../core/types';
import type { FishShadow, InteractTarget, MarkerKind, RoomScene, SpotGame, ViewInsets, WorldMode } from '../engine/api';
import type { MusicTrack } from '../audio';
import type { App } from '../ui/app/context';
import { onScreensDefined, screenDef } from '../ui/app/screens';
import type { MomentEvent, ScreenEntry, ScreenProps } from '../ui/app/uiState';
import { potionOn } from '../core/potions';
import { dressed } from '../core/dye';
import { gemsFound } from '../core/geodes';
import { STAND, hasStand } from '../core/aguas';
import { topsCode } from '../core/rosca';
import { wildBook } from '../core/library';
import { townSeen, townState } from '../core/town';
import { TOWN_PROJECTS } from '../data/town';
import { petLookOf } from '../ui/screens/pet/model';
import { goPlace } from '../ui/screens/room/place';
import { startStory } from './story';
import { enterCinema } from '../ui/screens/cinema/enter';
import { enterBee } from '../ui/screens/abeja/enter';
import { holdsMoments } from '../ui/hud/Moments';
import { enterLibrary } from '../ui/screens/library/enter';
import { enterRace } from '../ui/screens/race/enter';
import { raceSounds } from '../ui/screens/race/sounds';
import { perchOf } from '../data/stories/perches';
import { toast } from '../ui/kit';
import { startSecrets } from './secretBridge';
import { giftsWaiting } from '../core/gifts';
import { chats, doorGifts } from '../core/selectors';

export interface BridgeOptions {
  /** Freeze the island's hour (URL ?time=18.5). */
  fixedHour?: number;
}

const MOMENTS: GameEvent['type'][] = ['level_up', 'day_complete', 'island_unlocked', 'collection_complete', 'friend_level', 'team_goal', 'story_chapter'];

/** Cloud curtain timing for entering / leaving a casita (the clouds close in ~620 ms). */
const CURTAIN_CLOSE_MS = 650;
const CURTAIN_HOLD_MS = 550;

/** The games that are played where they stand, and the place of each one (Laguna Cristal's three, and Nana Coco's stand). */
const SPOT_GAMES: Record<SpotGame, string> = { geodes: 'la_bench', chimes: 'la_chimes', bowling: 'la_lane', aguas: 'co_aguas', uvas: 'sh_uvas', reyes: 'sh_reyes' };

type RoomEntry = ScreenEntry<'room'> & { props: ScreenProps['room'] };

/** Which lot a prop belongs to: the longest lot id it equals or starts with (`home_3_flowers` → `home_3`). */
function lotOfProp(propId: string, lots: SpotDef[]): string | null {
  let best: string | null = null;
  for (const l of lots) if ((propId === l.id || propId.startsWith(l.id + '_')) && (!best || l.id.length > best.length)) best = l.id;
  return best;
}

/**
 * The name over a sibling's door. The HUD's label pill fits ~14 characters on a phone, so a long
 * name is shown alone ("Maríaluisa12") instead of "Casita de Marí…".
 */
function lotLabel(name: string): string {
  const full = `Casita de ${name}`;
  return full.length <= 14 ? full : name;
}

export function startBridge(app: App, canvas: HTMLCanvasElement, opts: BridgeOptions = {}): { dispose(): void } {
  const { game, world, ui, audio, actions } = app;
  const off: (() => void)[] = [];
  let disposed = false;
  let mounted = false;
  let loading: IslandId | null = null;
  let shown: { island: IslandId | null; profile: string | null } = { island: null, profile: null };
  const keys = { look: '', pet: '', visitors: '', collected: '', state: '', markers: '', mode: '', music: '', spots: '', room: '', roomIn: '', fish: '', potion: '', wild: '', gems: '', gifts: '' };
  let wordSeq = 1;
  /** The room screen being shown (its stack key), where to stand when leaving it, a curtain in progress. */
  let roomKey: number | null = null;
  let roomShown = false;
  /** Next to the finished Rueda de la Fortuna (its music plays). */
  let wheelNear = false;
  let roomDoor: { x: number; z: number } | null = null;
  let entering = false;
  const timers = new Set<number>();
  const secrets = startSecrets(app); // Secretos: hidden surprises of the islands (./secretBridge.ts)
  const later = (fn: () => void, ms: number): void => {
    const t = window.setTimeout(() => { timers.delete(t); if (!disposed) fn(); }, ms);
    timers.add(t);
  };

  const story = startStory(app);
  off.push(story.dispose);

  const hour = (): number => {
    if (opts.fixedHour !== undefined) return opts.fixedHour;
    const d = new Date(game.clock.now());
    return d.getHours() + d.getMinutes() / 60;
  };

  const active = (save: SaveFile): Profile | null => (save.activeProfile ? save.profiles[save.activeProfile] ?? null : null);

  // ───────────── save → world ─────────────

  async function showIsland(id: IslandId, at: { x: number; z: number } | null, label: string): Promise<void> {
    if (loading === id) return;
    loading = id;
    ui.set({ curtain: label, worldReady: false });
    try {
      // the houses, the garden and the stand as they are now: the island is built with them once
      const save = game.store.get();
      world.setWorldState({ props: propsOn(id, save, game.env(), active(save)).props });
      await world.loadIsland(id, at && (at.x !== 0 || at.z !== 0) ? { at } : {});
    } catch (err) {
      console.error('[bridge] island failed to load', err);
      ui.set({ curtain: null, worldReady: true });
    }
    loading = null;
    keys.collected = keys.markers = keys.state = keys.fish = '';
    sync();
  }

  function spotOf(id: string): SpotDef | undefined {
    const isl = world.island();
    return isl ? islandLayout(isl)?.spots.find(s => s.id === id) : undefined;
  }

  /** What the save changes on an island: how its things look now (garden, houses, the wheel, the stand), and whose each lot is. */
  function propsOn(wantIsland: IslandId, save: SaveFile, env: ReturnType<typeof game.env>, p: Profile | null) {
    const layout = islandLayout(wantIsland);
    const props: Record<string, Record<string, string | number | boolean>> = {};
    if (layout && p) {
      const plots = layout.spots.filter(s => s.service === 'plot');
      for (const v of garden(save, env, p.id, plots.map(s => s.id)).plots) {
        const spot = plots.find(s => s.id === v.plotId);
        if (!spot?.prop) continue;
        const grows = v.plant ? itemDef(v.plant.seed)?.seed?.grows : undefined;
        const color = grows ? itemColors(grows)[0] : undefined;
        props[spot.prop] = { stage: !v.plant ? 0 : v.ripe ? 3 : v.plant.stage === 0 ? 1 : 2, ...(color ? { c0: color } : {}) };
      }
    }
    // la Rueda de la Fortuna stands as this player last saw it: what was added since is built before their eyes (townWatch)
    if (wantIsland === 'shimu') props[TOWN_PROJECTS.wheel.prop] = { stage: p ? townSeen(p, 'wheel') : townState(save, 'wheel').stage };
    // Nana Coco's drinks stand has what this player bought for it
    if (wantIsland === 'coral') {
      props[SPOT_GAMES.aguas] = Object.fromEntries(STAND.map(id => [id, !!p && hasStand(p, id)]));
      for (const id of ['mesitas', 'fuente'] as const) props[`${SPOT_GAMES.aguas}_${id}`] = { hidden: !p || !hasStand(p, id) };
    }
    // casita lots: lot i belongs to the i-th player; an empty lot hides its house and its little garden
    const spots: Record<string, { off?: boolean; label?: string }> = {};
    // Las doce uvas: the table and its moon come out on Dec 31 and stay until Reyes
    if (wantIsland === 'shimu') {
      const g = p ? grapes(save, env, p.id) : null;
      props.uvas_table = { hidden: !g?.open };
      props.uvas_moon = { hidden: !g?.open, awake: !!g?.today };
      if (!g?.open) spots[SPOT_GAMES.uvas] = { off: true };
      // La Rosca de Reyes: its long table takes the place of the little one from Jan 5 on
      const r = p ? rosca(save, env, p.id) : null;
      props.reyes_table = { hidden: !r?.open, tops: topsCode(r?.tops ?? []), cut: !!r?.today };
      props.rosca_small = { hidden: !!r?.open };
      spots[r?.open ? 'rosca' : SPOT_GAMES.reyes] = { off: true };
    }
    // (before the first player exists the island keeps its default first casita)
    const lots = layout && save.order.some(id => save.profiles[id]) ? layout.spots.filter(s => s.service === 'home') : [];
    const homes = lots.length ? houses(save, env, p ? p.id : null) : [];
    lots.forEach((spot, i) => {
      const h = homes[i];
      const owner = h?.profile ?? null;
      const propId = spot.prop ?? spot.id;
      props[propId] = owner && h.roof ? { roof: h.roof, stage: h.stage, hidden: false } : { hidden: true };
      for (const q of layout!.props) if (q.id && q.id !== propId && lotOfProp(q.id, lots) === spot.id) props[q.id] = { hidden: !owner };
      spots[spot.id] = owner ? { label: h.mine ? 'Mi casita' : lotLabel(owner.name) } : { off: true };
    });
    return { props, spots, lots, homes };
  }

  function sync(): void {
    if (disposed || !mounted) return;
    const save = game.store.get(), env = game.env();
    const p = active(save);
    const wantIsland: IslandId = p ? p.world.island : 'shimu';
    const profileKey = p ? p.id : null;

    // island / profile switch
    if (shown.island !== wantIsland || shown.profile !== profileKey) {
      const first = shown.island === null;
      const sameIsland = shown.island === wantIsland;
      shown = { island: wantIsland, profile: profileKey };
      if (!sameIsland || first) {
        const name = game.data.islands.find(i => i.id === wantIsland)?.name ?? '';
        void showIsland(wantIsland, p ? p.world.pos : null, first ? '' : `Volando a ${name}…`);
        return;
      }
      if (p) world.teleport(p.world.pos.x || p.world.pos.z ? p.world.pos : islandLayout(wantIsland)?.spawn ?? { x: 0, z: 0 });
    }
    if (loading) return;
    secrets.sync();
    const layout = islandLayout(wantIsland);

    // looks
    const worn = p ? dressed(save, p.id) : {};
    const lookKey = p ? JSON.stringify([p.avatar, worn]) : '';
    if (p && lookKey !== keys.look) { keys.look = lookKey; world.setPlayer(p.avatar, worn); }
    // Mi mascota: a hatched pet trots behind its player, and behind each sibling who has one
    const myPet = p ? petLookOf(petOf(save, env, p.id)) : null;
    const petKey = JSON.stringify(myPet);
    if (petKey !== keys.pet) { keys.pet = petKey; world.setPet(myPet); }
    const others = otherProfiles(save, p ? p.id : null).filter(o => !p || (save.profiles[o.id]?.world.island ?? 'shimu') === wantIsland || wantIsland === 'shimu');
    const vis = others.map(o => ({ id: o.id, name: o.name, avatar: o.avatar, outfit: o.outfit, pet: petLookOf(petOf(save, env, o.id)) ?? undefined }));
    const visKey = JSON.stringify(vis);
    if (visKey !== keys.visitors) { keys.visitors = visKey; world.setVisitors(vis); }

    // finds
    if (layout) {
      const hidden = p ? hiddenSpawns(save, env, p.id, layout.finds) : [];
      const cKey = env.day + '|' + hidden.join(',');
      if (cKey !== keys.collected) { keys.collected = cKey; world.setCollected(hidden); }
      // fish still in the water today at every fishing spot (their shadows swim there)
      const schools: Record<string, FishShadow[]> = {};
      if (p) {
        for (const s of layout.spots) {
          if (s.service !== 'fishing') continue;
          schools[s.id] = fishing(save, env, p.id, s.id).slots.filter(f => !f.caught).map(f => ({ slot: f.slot, size: f.size }));
        }
      }
      const fKey = JSON.stringify(schools);
      if (fKey !== keys.fish) { keys.fish = fKey; world.setFishing(schools); }
    }

    // the story that flew away from the library today, over Isla Shimu
    const flying = p && wantIsland === 'shimu' ? wildBook(p, game.data, env.day) : null;
    const wKey = JSON.stringify([world.island(), env.day, flying?.id ?? null]);
    if (wKey !== keys.wild) {
      keys.wild = wKey;
      world.setRunaway(flying ? { id: flying.id, cover: flying.cover, label: 'Libro volador', at: perchOf(flying.id, env.day).at } : null);
    }

    // season, lighthouse, garden and house colours
    const { props, spots, lots, homes } = propsOn(wantIsland, save, env, p);
    const spKey = JSON.stringify(spots);
    if (spKey !== keys.spots) { keys.spots = spKey; world.setSpots(spots); }
    const ws = worldState(save, env);
    const sKey = JSON.stringify([ws, env.day, props]);
    if (sKey !== keys.state) { keys.state = sKey; world.setWorldState({ ...ws, day: env.day, props }); }

    // the gems this player found, round the Great Crystal
    const gems = p ? gemsFound(p) : [];
    const gKey = JSON.stringify([world.island(), gems]);
    if (gKey !== keys.gems) { keys.gems = gKey; world.setGems(gems); }

    // Regalos: the presents that wait at each casita's door (a sibling's copy too, which changes silently)
    const doors = lots.length ? doorGifts(save, env).flatMap((l, i) => (l.length && lots[i] ? [{ spot: lots[i].id, mine: !!homes[i]?.mine, gifts: l.map(g => ({ id: g.letterId, paper: g.wrap.paper, ribbon: g.wrap.ribbon, bow: g.wrap.bow, ...(g.giver === 'santa' || g.giver === 'reyes' ? { mark: g.giver as 'santa' | 'reyes' } : {}) })) }] : [])) : [];
    const pKey = JSON.stringify([world.island(), doors]);
    if (pKey !== keys.gifts) { keys.gifts = pKey; world.setDoorGifts(doors); }

    story.sync(p, layout ?? null);

    // markers
    const marks: { target: InteractTarget; kind: MarkerKind }[] = [];
    if (p && layout) {
      const seen = new Set<string>();
      const add = (target: InteractTarget, kind: MarkerKind): void => {
        const k = target.kind + ':' + target.id;
        if (seen.has(k)) return;
        seen.add(k); marks.push({ target, kind });
      };
      const spot = (id: string, kind: MarkerKind): void => { const s = layout.spots.find(q => q.id === id); if (s) add({ kind: 'spot', id, service: s.service }, kind); };
      const npc = (id: string, kind: MarkerKind): void => { if (layout.npcs.some(n => n.npc === id)) add({ kind: 'npc', id }, kind); };
      const pot = layout.spots.find(q => q.service === 'potions');
      const shelf = layout.spots.find(q => q.service === 'library');
      const cine = layout.spots.find(q => q.service === 'cinema');
      const books = (): void => { if (shelf) spot(shelf.id, 'island'); };
      const cauldron = (): void => { if (pot) spot(pot.id, 'island'); };
      story.mark(add); // first: using that friend or place plays the story
      const log = questLog(save, env, p.id);
      for (const q of log?.island ?? []) {
        if (q.status !== 'open' || q.island !== wantIsland) continue;
        const g = q.goal;
        if (g.type === 'talk') g.npcs.forEach(n => npc(n, 'island'));
        else if (g.type === 'deliver' || g.type === 'emote') npc(g.npc, 'island');
        else if (g.type === 'visit') spot(g.spot, 'island');
        else if (g.type === 'brew') cauldron();
        else if (g.type === 'story') books();
        else if (g.type === 'film' && cine) spot(cine.id, 'island');
        else if (g.type === 'book' && flying) add({ kind: 'book', id: flying.id }, 'island');
        else if (g.type === 'race') { const s = layout.spots.find(q => q.service === 'race'); if (s) spot(s.id, 'island'); }
      }
      if (cine) { const c = cinema(save, env, p.id); if (!c.seen && c.today) spot(cine.id, 'island'); } // the first film is waiting
      if (pot && !p.potions && potionBook(save, env, p.id).ready > 0) cauldron(); // the first potion can be made now
      for (const q of log?.study ?? []) if (q.status === 'open') npc(q.npc, 'study');
      if (mailbox(save, p.id).unread > 0) { const m = layout.spots.find(s => s.service === 'mailbox'); if (m) spot(m.id, 'mail'); }
      if ((log?.life ?? []).some(r => r.quest.status === 'open')) { const b = layout.spots.find(s => s.service === 'questboard'); if (b) spot(b.id, 'life'); }
      const f = fiesta(save, env, p.id);
      if (f.active && f.canHitPinata) { const s = layout.spots.find(q => q.service === 'pinata'); if (s) spot(s.id, 'gift'); }
      const g = grapes(save, env, p.id);
      if (g?.open && !g.today) spot(SPOT_GAMES.uvas, 'gift'); // today's twelve grapes
      const r = rosca(save, env, p.id);
      if (r?.open && !r.today) spot(SPOT_GAMES.reyes, 'gift'); // today's Rosca de Reyes
      // a sibling's ¡Día completo!: a rosette over their casita
      lots.forEach((s, i) => { const h = homes[i]; if (h?.profile && !h.mine && h.dayComplete) spot(s.id, 'party'); });
      for (const d of doors) if (d.mine) add({ kind: 'gift', id: d.spot }, 'gift'); // presents at the player's own door
      for (const c of chats(save, env, p.id)?.today ?? []) if (!c.done) npc(c.npc, 'english'); // last: a friend with anything else to say wears that sign
    }
    const mKey = JSON.stringify(marks);
    if (mKey !== keys.markers) { keys.markers = mKey; world.setMarkers(marks); }
    syncPotion();
  }

  let potionTimer = 0;
  /**
   * The potion working now shows on the player once nothing covers the island (a puff when it was just
   * drunk, so whoever drank it sees it start), and it ends on time: out of the world and the save together.
   */
  function syncPotion(): void {
    if (disposed || !mounted || loading) return;
    const p = active(game.store.get());
    const on = p ? potionOn(p, game.data, game.clock.now()) : null;
    if (p?.potions?.on && !on) {
      const name = itemDef(p.potions.on.item)?.name;
      actions.stopPotion();
      if (keys.potion && name) { audio.sfx('bubble'); toast({ text: `Se acabó la ${name}.`, icon: 'potion', tone: 'lilac', id: 'potion' }); }
    }
    if (ui.get().stack.length) return;
    const key = p && on ? `${p.id}|${on.item}|${on.until}` : '';
    if (key === keys.potion) return;
    keys.potion = key;
    window.clearTimeout(potionTimer);
    const colors = on ? itemDef(on.item)?.potion?.colors : undefined;
    world.setPotion(on && colors ? { effect: on.effect, colors } : null, { puff: !!on && on.left > CONFIG.potions.lastsMs - 30_000 });
    if (on) potionTimer = window.setTimeout(syncPotion, on.left + 60);
  }

  // ───────────── UI → world ─────────────

  function defaultInsets(layout: string, w: number, h: number): Partial<ViewInsets> {
    // the same numbers as root.css (.app-frame--sheet): bottom 56% upright; sideways 42% of the width,
    // between 330 and 440 px and never more than 55%
    if (layout === 'sheet') return w < h ? { bottom: Math.round(h * 0.56) } : { right: Math.round(Math.min(440, Math.max(w * 0.42, 330), w * 0.55)) };
    return {};
  }

  function syncMode(): void {
    if (disposed || !mounted) return;
    const s = ui.get();
    const top: ScreenEntry | null = s.stack[s.stack.length - 1] ?? null;
    const def = top ? screenDef(top.id) : undefined;
    let mode: WorldMode = 'explore';
    if (top) mode = def?.world ?? (def?.layout === 'full' ? 'paused' : 'explore');
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    const insets = { top: 0, right: 0, bottom: 0, left: 0, close: false, ...(top && def ? (def.insets ? def.insets(w, h) : defaultInsets(def.layout, w, h)) : {}) };
    // inside a casita the room screen measures the area its controls cover; fingers reach the room
    const inRoom = top?.id === 'room';
    if (inRoom) { mode = 'room'; Object.assign(insets, s.room?.insets ?? {}); }
    // a screen over the live world says when more of it gets covered (the card of a catch)
    if (top && s.cover) Object.assign(insets, s.cover);
    const target = top?.id === 'talk' || top?.id === 'chat' ? { npc: (top.props as { npc: string }).npc }
      : top?.id === 'visitor' ? { target: { kind: 'visitor', id: (top.props as { profile: string }).profile } as InteractTarget }
      : top?.id === 'fishing' ? { target: { kind: 'spot', id: (top.props as { spot: string }).spot, service: 'fishing' } as InteractTarget }
      : top && top.id in SPOT_GAMES ? { target: { kind: 'spot', id: SPOT_GAMES[top.id as SpotGame], service: top.id as SpotGame } as InteractTarget }
      : {};
    // in the pet's corner fingers reach the pet (a caress, rubbing in the bath, waking the egg); at the
    // cauldron they stir; in the library they call a book, turn a page and touch what is on it; the crystals
    // ring under them, and in the alley they aim
    // (in Abecé's garden every flower is a letter)
    // (and while playing hide-and-seek or hunting for a treasure the player walks about, with the screen over the island)
    // a celebration card takes the fingers, but not one that waits: for the game on screen to end, or for a sibling's turn
    const mine = game.store.get().activeProfile, card = !holdsMoments(s.stack) && s.moments.some(m => m.event.profile === mine);
    const input = (!top || inRoom || ((top.id === 'hide' || top.id === 'maps' || top.id === 'race') && !!s.walk) || top.id === 'pet' || top.id === 'photo' || top.id === 'potions' || top.id === 'library' || top.id === 'chimes' || top.id === 'bowling' || top.id === 'aguas' || top.id === 'uvas' || top.id === 'reyes' || top.id === 'gift' || top.id === 'present' || top.id === 'bee') && !card;
    const key = JSON.stringify([mode, insets, target, !!top, input]);
    if (key !== keys.mode) {
      keys.mode = key;
      world.setViewInsets(insets);
      world.setMode(mode, target);
      world.setInputEnabled(input);
    }
    if (!top) syncPotion();
    music();
  }

  // Las doce uvas: from the new year (or the first rocket) on, the melody opens up; at the first bell of another round it is quiet again
  let grapeSky = false;
  const grapeTune = (sky: boolean): void => { if (sky !== grapeSky) { grapeSky = sky; music(); } };
  off.push(world.on('uvasAt', at => { if (at === 'year') grapeTune(true); }));
  off.push(world.on('uvasSound', ({ what }) => { if (what === 'bell') grapeTune(false); else if (what === 'launch') grapeTune(true); }));

  function music(): void {
    const s = ui.get();
    const top = s.stack[s.stack.length - 1]?.id;
    const save = game.store.get();
    if (grapeSky && !s.stack.some(e => e.id === 'uvas')) grapeSky = false;
    let track: MusicTrack | null;
    if (!active(save) || top === 'title' || top === 'creator') track = 'title';
    else if (top === 'shop' || top === 'boutique' || top === 'dye' || top === 'premios' || top === 'gift' || top === 'present') track = 'shop';
    else if (top === 'map') track = 'balloon_ride';
    else if (top === 'wheelRide' || (wheelNear && (!top || top === 'wheelShow'))) track = 'wheel';
    else if (top === 'library' || top === 'cinema') track = 'home_night'; // always early night in there
    else if (top === 'race') track = 'race';
    else if (top === 'uvas') track = grapeSky ? 'uvasFiesta' : 'uvas';
    else if (top === 'reyes') track = 'reyes';
    else if (top === 'bee') track = ui.get().tune ?? 'abeja';
    else {
      const isl = world.island() ?? 'shimu';
      const h = hour();
      if (isl === 'coral') track = 'coral';
      else if (isl === 'bosque') track = 'bosque';
      else if (isl === 'cumbre') track = 'cumbre';
      else if (isl === 'numeros') track = h >= 20.5 || h < 6 ? 'laguna_night' : 'laguna';
      else if (h >= 20.5 || h < 6) track = 'home_night';
      else if (worldState(save, game.env()).season === 'fiesta') track = 'festive';
      else track = h >= 17.5 ? 'home_evening' : 'home_day';
    }
    if (track !== keys.music) { keys.music = track ?? ''; audio.music(track); }
  }

  // ───────────── casitas: the room screen ↔ the 3D room ─────────────

  /** The room screen in the stack (the top-most one), if any. */
  function roomEntry(): RoomEntry | null {
    const st = ui.get().stack;
    for (let i = st.length - 1; i >= 0; i--) if (st[i].id === 'room') return st[i] as RoomEntry;
    return null;
  }
  const roomOpen = (): boolean => roomEntry() !== null;

  /** Keep `world.setRoom` and `ui.room` in step with the room screen and the save. */
  function syncRoom(): void {
    if (disposed || !mounted) return;
    const entry = roomEntry();
    if (!entry) {
      if (roomShown) { roomShown = false; world.setRoom(null); }
      keys.room = keys.roomIn = '';
      if (roomKey !== null) { roomKey = null; roomClosed(); }
      if (ui.get().room) ui.set({ room: null });
      return;
    }
    if (entry.key !== roomKey) { roomKey = entry.key; roomOpened(entry); }
    const save = game.store.get(), env = game.env(), s = ui.get();
    const me = active(save);
    const ownerId = entry.props.owner ?? me?.id ?? null;
    const owner = ownerId ? save.profiles[ownerId] : undefined;
    const visiting = !!owner && !!me && owner.id !== me.id;
    const edit = !visiting && !!s.room?.edit;
    // no work when nothing that the room shows changed
    const place = s.room?.place ?? 'house';
    const inKey = `${entry.key}|${save.updatedAt}|${save.activeProfile}|${edit}|${place}`;
    if (inKey === keys.roomIn && roomShown) return;
    keys.roomIn = inKey;
    const room = owner ? roomState(save, env, owner.id, place) : null;
    if (!owner || !room) {
      if (roomShown) { roomShown = false; world.setRoom(null); }
      keys.room = '';
      return;
    }
    const pet = petLookOf(petOf(save, env, owner.id));
    const scene: RoomScene = {
      room,
      owner: { name: owner.name, avatar: owner.avatar, outfit: dressed(save, owner.id) },
      ...(visiting && me ? { guest: { name: me.name, avatar: me.avatar, outfit: dressed(save, me.id) } } : {}),
      ...(pet ? { pet } : {}),
      edit,
    };
    const key = JSON.stringify(scene);
    if (key === keys.room && roomShown) return;
    keys.room = key;
    roomShown = true;
    world.setRoom(scene);
  }

  /** Show the room again as the save has it (after the rules refused a move: the piece glides back). */
  function resendRoom(): void { keys.room = keys.roomIn = ''; syncRoom(); }

  function roomOpened(entry: RoomEntry): void {
    const save = game.store.get();
    const me = active(save);
    const visit = entry.props.owner && me && entry.props.owner !== me.id ? entry.props.owner : null;
    // (a word tapped on the island must not pop up again inside)
    ui.set({ room: { place: entry.props.place ?? 'house', edit: !visit && !!entry.props.edit, selected: null, insets: ui.get().room?.insets ?? {} }, word: null });
    if (!visit) return;
    // a visit: the rules pay the first one of the day and leave the owner a note
    const r = actions.visitSibling(visit);
    const name = save.profiles[visit]?.name ?? '';
    if (r.ok && r.value.first) later(() => toast({ text: `¡Viniste de visita! ${name} lo va a ver en su Buzón.`, icon: 'home', tone: 'peach', id: 'visit-first', duration: 3800 }), CURTAIN_HOLD_MS + 400);
  }

  function roomClosed(): void {
    // back on the island, at the casita's door
    if (roomDoor) world.teleport(roomDoor);
    roomDoor = null;
    // a word tapped inside must not pop up again on the island
    if (ui.get().word) ui.set({ word: null });
  }

  /** Go into a casita behind the cloud curtain. `owner` = a sibling's (a visit); none = mine. */
  function enterRoom(owner: ProfileId | null, door: { x: number; z: number } | null): void {
    if (entering || roomOpen()) return;
    entering = true;
    roomDoor = door;
    const name = owner ? game.store.get().profiles[owner]?.name ?? '' : '';
    ui.set({ curtain: owner ? `Visitando a ${name}…` : 'Entrando a tu casita…' });
    later(() => {
      ui.open('room', owner ? { owner } : {});
      later(() => { entering = false; if (ui.get().curtain !== null) ui.set({ curtain: null }); }, CURTAIN_HOLD_MS);
    }, CURTAIN_CLOSE_MS);
  }

  function useCasita(spotId: string): void {
    const save = game.store.get();
    const me = active(save);
    const isl = world.island();
    const lots = isl ? islandLayout(isl)?.spots.filter(s => s.service === 'home') ?? [] : [];
    const lot = lots.findIndex(s => s.id === spotId);
    if (!me || lot < 0) return;
    const h = houses(save, game.env(), me.id)[lot];
    if (!h?.profile) return;
    const spot = lots[lot];
    enterRoom(h.mine ? null : h.profile.id, { x: spot.x, z: spot.z });
  }

  off.push(world.on('roomPlace', e => {
    const entry = roomEntry();
    const save = game.store.get(), env = game.env();
    const me = active(save);
    if (!entry || !me || (entry.props.owner && entry.props.owner !== me.id) || !ui.get().room?.edit) { resendRoom(); return; }
    const at = { x: e.x, z: e.z, rot: e.rot, ...(e.wall !== undefined ? { wall: e.wall } : {}) };
    const where = ui.get().room?.place ?? 'house';
    const r = e.uid === null ? actions.placeFurniture(e.item, at, where) : actions.moveFurniture(e.uid, at);
    if (r.ok) { audio.sfx('land'); syncRoom(); return; }
    const check = placeCheck(save, env, me.id, e.item, at, e.uid ?? undefined, where);
    audio.sfx('error');
    toast({ text: check.ok ? errorText(r.error, e.uid === null ? 'placeFurniture' : 'moveFurniture') : check.text, icon: 'sofa', tone: 'peach', id: 'room-place' });
    resendRoom();
  }));
  // a tap on the door: out to the garden, or back in
  off.push(world.on('roomDoor', e => goPlace(ui, e.to, n => audio.sfx(n))));
  off.push(world.on('roomSelect', sel => {
    const cur = ui.get().room;
    if (!cur) return;
    const same = (cur.selected?.uid ?? null) === (sel?.uid ?? null);
    if (!same) ui.set({ room: { ...cur, selected: sel ? { uid: sel.uid, item: sel.item } : null } });
  }));

  // ───────────── world → rules / UI ─────────────

  function openSpot(target: Extract<InteractTarget, { kind: 'spot' }>): void {
    switch (target.service) {
      case 'questboard': ui.open('quests', {}); break;
      case 'shop': ui.open('shop', {}); break;
      case 'boutique': ui.open('boutique', {}); break;
      case 'mailbox': ui.open('mail', {}); break;
      case 'balloon': ui.open('map', {}); break;
      case 'home': useCasita(target.id); break;
      case 'lighthouse': ui.open('lighthouse', {}); break;
      case 'plot': ui.open('garden', { plot: target.id }); break;
      case 'pinata': ui.open('pinata', {}); break;
      case 'rosca': ui.open('rosca', {}); break;
      case 'cafe': ui.open('talk', { npc: 'coco' }); break;
      case 'bench': world.emote('sit'); break;
      case 'fishing': ui.open('fishing', { spot: target.id }); break;
      case 'potions': ui.open('potions', {}); break;
      case 'library': enterLibrary({ ui, world, audio }); break;
      case 'cinema': enterCinema({ ui, world, audio }); break;
      case 'wheel': openWheel(); break;
      case 'race': enterRace(app); break;
      case 'geodes': case 'chimes': case 'bowling': case 'aguas': case 'uvas': case 'reyes': ui.open(target.service, {}); if (active(game.store.get())) actions.visitSpot(target.id); break;
      case 'bee': enterBee({ ui, world, audio }); if (active(game.store.get())) actions.visitSpot(target.id); break;
      // sitting down at the table is the visit ("Juega con la Doctora Luna"), not walking past it
      case 'games': ui.open('games', {}); if (active(game.store.get())) actions.visitSpot(target.id); break;
      case 'hide': ui.open('hide', {}); if (active(game.store.get())) actions.visitSpot(target.id); break;
      case 'maps': ui.open('maps', {}); if (active(game.store.get())) actions.visitSpot(target.id); break;
      // looking through it is the visit ("Mira por el Gran Telescopio"), not walking past it
      case 'telescope': ui.open('telescope', {}); if (active(game.store.get())) actions.visitSpot(target.id); break;
      default: break;
    }
  }

  // ───────────── la Rueda de la Fortuna ─────────────

  /** What was built since this player last looked: its show. Built: up we go. Else: putting pearls in. */
  function openWheel(): void {
    const save = game.store.get(), p = active(save);
    if (!p) return;
    const st = townState(save, 'wheel');
    if (st.stage > townSeen(p, 'wheel')) ui.open('wheelShow', { stage: st.stage });
    else ui.open(st.done ? 'wheelRide' : 'wheel', {});
  }
  /** Walking near it: its music, and the show of a stage somebody else in the family finished. */
  function townWatch(): void {
    if (disposed || !mounted || loading) return;
    const s = ui.get(), save = game.store.get(), p = active(save);
    const spot = p && world.island() === 'shimu' ? spotOf(TOWN_PROJECTS.wheel.spot) : undefined;
    const at = world.playerPos();
    const d = spot && at ? Math.hypot(at.x - spot.x, at.z - spot.z) : Infinity;
    const st = p && spot ? townState(save, 'wheel') : null;
    const near = !!st?.done && townSeen(p!, 'wheel') >= st.stages && d < (wheelNear ? 15 : 12);
    if (near !== wheelNear) { wheelNear = near; music(); }
    if (p && st && d < 8 && st.stage > townSeen(p, 'wheel') && s.worldReady && s.curtain === null && !s.stack.length && !s.moments.length) ui.open('wheelShow', { stage: st.stage });
  }
  const townTimer = window.setInterval(townWatch, 700);
  off.push(() => window.clearInterval(townTimer));

  off.push(world.on('ready', () => { ui.set({ worldReady: true, curtain: null }); }));
  off.push(world.on('near', n => { ui.set({ near: n.target ? { target: n.target, label: n.label } : null }); }));
  off.push(world.on('stick', s => { ui.set({ stick: s }); }));
  off.push(world.on('moving', m => { ui.set({ moving: m.moving }); }));
  off.push(world.on('label', l => { ui.set({ word: { id: wordSeq++, es: l.es, en: l.en } }); app.say(l.en, 'en'); }));
  // a new island: the last English word belongs to the island just left
  off.push(world.on('arrive', () => { music(); if (ui.get().word) ui.set({ word: null }); }));
  off.push(world.on('interact', ({ target }) => {
    if (ui.get().stack.length) return;
    audio.sfx('tap');
    if (story.use(target)) return;
    if (target.kind === 'npc') ui.open('talk', { npc: target.id });
    else if (target.kind === 'visitor') ui.open('visitor', { profile: target.id });
    else if (target.kind === 'book') caughtBook(target.id);
    else if (target.kind === 'gift') openPresent();
    else if (target.kind === 'spot') openSpot(target); // ('hider' only exists while the hide screen is open: it listens itself)
  }));
  /** The presents at the player's own door: the first in line. */
  function openPresent(): void {
    const save = game.store.get(), p = active(save), first = p ? giftsWaiting(save, p.id)[0] : undefined;
    if (first) ui.open('present', { letter: first.letterId });
  }
  /** The runaway book was caught: it goes to the shelf, and in the library it shows its cover. */
  function caughtBook(id: string): void {
    const r = actions.catchBook(id);
    if (!r.ok) return;
    audio.sfx('rare');
    world.celebrate('stars');
    later(() => { if (!ui.get().stack.length) enterLibrary({ ui, world, audio }, { story: id, caught: true }); }, 1300);
  }
  off.push(world.on('bookHop', ({ left }) => {
    audio.sfx('giggle');
    toast(left > 0 ? { text: '¡Uy, se escapó! Síguelo.', icon: 'book', tone: 'lilac', id: 'book-hop' } : { text: '¡Ya se cansó! Atrápalo.', icon: 'book', tone: 'leaf', id: 'book-hop' });
  }));
  const LIBRARY_SFX = { swoop: 'whoosh', land: 'land', open: 'bookOpen', turn: 'page', pop: 'popUp', close: 'bookClose', magic: 'magic' } as const;
  off.push(world.on('librarySound', what => { audio.sfx(LIBRARY_SFX[what], what === 'magic' ? { gain: 0.6 } : undefined); }));

  // Paseos: each ride's own soft sound while it moves
  off.push(world.on('ride', ({ ride, sound }) => { const n = sound === 'ring' ? 'rideBell' : RIDE_SFX[ride]; if (n && !ui.get().stack.length) audio.sfx(n); }));

  const CINEMA_SFX = { curtain: 'curtain', turn: 'page', pop: 'popUp' } as const;
  off.push(world.on('cinemaSound', what => { audio.sfx(CINEMA_SFX[what], what === 'curtain' ? undefined : { gain: 0.5 }); }));

  off.push(world.on('raceSound', raceSounds(audio)));
  // the 24th of December and the 5th of January, at night (not over a card or a letter: the island goes on behind them)
  off.push(world.on('visitor', ({ what }) => { if (!ui.get().stack.length) audio.visitor(what); }));

  off.push(world.on('petTap', () => {
    if (ui.get().stack.length || !active(game.store.get())) return;
    audio.sfx('tap');
    ui.open('pet', {});
  }));
  off.push(world.on('visit', ({ spot }) => {
    if (['telescope', 'geodes', 'chimes', 'bowling', 'aguas', 'uvas', 'reyes', 'bee'].includes(spotOf(spot)?.service ?? '')) return; // counted when the kid looks through it, or plays (openSpot)
    if (active(game.store.get()) && !roomOpen()) actions.visitSpot(spot);
  }));
  off.push(world.on('collect', ({ spawn }) => {
    if (roomOpen()) return;
    const isl = world.island();
    const def = isl ? islandLayout(isl)?.finds.find(f => f.id === spawn) : undefined;
    if (!def || !active(game.store.get())) return;
    const r = actions.collectFind(def);
    if (!r.ok) return;
    audio.sfx('collect');
    const name = itemDef(r.value.item)?.name ?? '';
    if (r.value.english) { ui.set({ word: { id: wordSeq++, es: name, en: r.value.english } }); app.say(r.value.english, 'en'); }
    else toast({ text: `¡Encontraste: ${name}!`, icon: 'sparkle', tone: 'leaf' });
  }));
  off.push(world.on('shake', ({ spot }) => {
    if (!active(game.store.get()) || roomOpen()) return;
    audio.sfx('treeShake');
    const fruit = spotOf(spot)?.item ?? 'f_apple';
    const r = actions.shakeTree(spot, fruit);
    if (!r.ok) { toast({ text: r.error === 'already_done' ? 'Este árbol ya dio su fruta hoy. ¡Vuelve mañana!' : 'Ahorita no se puede.', icon: 'tree', id: 'tree' }); return; }
    audio.sfx('fruitDrop');
    const v = r.value;
    if (v.kind === 'fruit') toast({ text: `¡Cayó fruta! +${v.qty} ${itemDef(v.item)?.name ?? ''}`, icon: 'fruit', tone: 'leaf' });
    else if (v.kind === 'pearls') toast({ text: `¡Cayeron ${v.pearls} perlas del árbol!`, icon: 'pearl', tone: 'leaf' });
    else if (v.kind === 'treasure') toast({ text: `¡Un tesoro en el árbol! ${itemDef(v.item)?.name ?? ''}`, icon: 'sparkle', tone: 'leaf' });
  }));

  // ───────────── rules → world / UI ─────────────

  off.push(game.bus.on(e => {
    const pid = game.store.get().activeProfile;
    if ('profile' in e && e.profile !== pid) return;
    switch (e.type) {
      case 'quest_done': audio.sfx('questDone'); world.celebrate('stars'); break;
      case 'quest_pending': audio.sfx('success'); break;
      case 'level_up': audio.sfx('levelUp'); world.celebrate('levelup'); break;
      case 'day_complete': audio.sfx('dayComplete'); world.celebrate('confetti'); break;
      case 'island_unlocked': audio.sfx('unlock'); break;
      case 'collection_complete': audio.sfx('rare'); break;
      case 'friend_level': audio.sfx('heart'); world.celebrate('hearts'); world.npcEmote(e.npc, 'cheer'); break;
      case 'team_goal': audio.sfx('star'); break;
      case 'letter': audio.sfx('letter'); break;
      case 'item_new': break;
      case 'reward': if (e.reward.stars) audio.sfx('star'); else if (e.reward.pearls) audio.sfx('pearl'); break;
      case 'story_chapter': audio.sfx('dayComplete'); world.celebrate('stars'); break;
      case 'streak': if (e.milestone) { audio.sfx('rare'); ui.pushMoment(e); } break;
      default: break;
    }
    if (MOMENTS.includes(e.type)) ui.pushMoment(e as MomentEvent);
  }));

  // ───────────── wiring and timers ─────────────

  let queued = false;
  const queueSync = (): void => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; sync(); syncRoom(); syncMode(); });
  };
  off.push(game.store.subscribe(queueSync));
  let way = '';
  off.push(ui.subscribe(() => {
    syncRoom(); syncMode(); if (!loading) secrets.sync();
    const w = ui.get().story?.way ?? '';
    if (w !== way) { way = w; queueSync(); } // the trail on the ground
  }));
  off.push(() => secrets.dispose());
  // screens register lazily: the top screen's world mode and insets are only known once its module loaded
  off.push(onScreensDefined(() => { keys.mode = ''; syncMode(); }));

  let lastPos = { x: 0, z: 0 };
  const savePos = (): void => {
    const save = game.store.get();
    if (!active(save) || loading || !ui.get().worldReady || roomOpen()) return;
    const pos = world.playerPos();
    if (Math.hypot(pos.x - lastPos.x, pos.z - lastPos.z) < 1) return;
    lastPos = pos;
    actions.savePosition({ x: Math.round(pos.x * 10) / 10, z: Math.round(pos.z * 10) / 10 });
  };
  const everyHalfMinute = window.setInterval(() => {
    if (document.hidden) return;
    actions.tick();
    if (active(game.store.get()) && ui.get().worldReady) { actions.playTick(30); savePos(); }
    music();
  }, 30000);
  const onVisibility = (): void => {
    if (document.hidden) { savePos(); game.flush(); } else { actions.tick(); queueSync(); }
  };
  const onHide = (): void => { savePos(); game.flush(); };
  const onResize = (): void => { keys.mode = ''; syncMode(); };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onHide);
  window.addEventListener('resize', onResize);

  void (async () => {
    try {
      await world.mount(canvas);
      const q = game.store.get().settings.quality;
      if (q !== 'auto') world.setQuality(q);
      if (opts.fixedHour !== undefined) world.setClock({ mode: 'fixed', hour: opts.fixedHour });
    } catch (err) {
      console.error('[bridge] the 3D world could not start', err);
    }
    mounted = true;
    sync();
    syncRoom();
    syncMode();
  })();

  return {
    dispose(): void {
      disposed = true;
      window.clearInterval(everyHalfMinute);
      window.clearTimeout(potionTimer);
      for (const t of timers) window.clearTimeout(t);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('resize', onResize);
      for (const fn of off) fn();
    },
  };
}

/** Ids referenced by the bridge that the data layer must provide (checked by a test). */
export const BRIDGE_NPC_IDS = ['coco'] as const;
export const npcExists = (id: string): boolean => !!npcDef(id);
