/**
 * The bridge: the only place where the 3D world, the game rules and the UI state meet.
 *   save  → world   the player's look, the twin, today's finds, quest markers, season, garden, island
 *   world → rules   picking up finds, shaking trees, visiting places, using spots and friends
 *   rules → world   celebrations and sounds for game events; full-screen "moments" for the UI
 *   UI    → world   which mode the world is in while a screen is open
 */
import { itemColors, itemDef, npcDef } from '../data';
import { islandLayout } from '../data/islands';
import type { SpotDef } from '../data/islandDef';
import { fiesta, garden, hiddenSpawns, mailbox, otherProfiles, questLog, worldState } from '../core/selectors';
import type { GameEvent, IslandId, Profile, SaveFile } from '../core/types';
import type { InteractTarget, MarkerKind, ViewInsets, WorldMode } from '../engine/api';
import type { MusicTrack } from '../audio';
import type { App } from '../ui/app/context';
import { onScreensDefined, screenDef } from '../ui/app/screens';
import type { MomentEvent, ScreenEntry } from '../ui/app/uiState';
import { toast } from '../ui/kit';

export interface BridgeOptions {
  /** Freeze the island's hour (URL ?time=18.5). */
  fixedHour?: number;
}

const MOMENTS: GameEvent['type'][] = ['level_up', 'day_complete', 'island_unlocked', 'collection_complete', 'friend_level', 'team_goal'];

export function startBridge(app: App, canvas: HTMLCanvasElement, opts: BridgeOptions = {}): { dispose(): void } {
  const { game, world, ui, audio, actions } = app;
  const off: (() => void)[] = [];
  let disposed = false;
  let mounted = false;
  let loading: IslandId | null = null;
  let shown: { island: IslandId | null; profile: string | null } = { island: null, profile: null };
  const keys = { look: '', visitors: '', collected: '', state: '', markers: '', mode: '', music: '' };
  let wordSeq = 1;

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
      await world.loadIsland(id, at && (at.x !== 0 || at.z !== 0) ? { at } : {});
    } catch (err) {
      console.error('[bridge] island failed to load', err);
      ui.set({ curtain: null, worldReady: true });
    }
    loading = null;
    keys.collected = keys.markers = keys.state = '';
    sync();
  }

  function spotOf(id: string): SpotDef | undefined {
    const isl = world.island();
    return isl ? islandLayout(isl)?.spots.find(s => s.id === id) : undefined;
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
    const layout = islandLayout(wantIsland);

    // looks
    const lookKey = p ? JSON.stringify([p.avatar, p.outfit]) : '';
    if (p && lookKey !== keys.look) { keys.look = lookKey; world.setPlayer(p.avatar, p.outfit); }
    const others = otherProfiles(save, p ? p.id : null).filter(o => !p || (save.profiles[o.id]?.world.island ?? 'shimu') === wantIsland || wantIsland === 'shimu');
    const visKey = JSON.stringify(others.map(o => [o.id, o.name, o.avatar, o.outfit]));
    if (visKey !== keys.visitors) { keys.visitors = visKey; world.setVisitors(others.map(o => ({ id: o.id, name: o.name, avatar: o.avatar, outfit: o.outfit }))); }

    // finds
    if (layout) {
      const hidden = p ? hiddenSpawns(save, env, p.id, layout.finds) : [];
      const cKey = env.day + '|' + hidden.join(',');
      if (cKey !== keys.collected) { keys.collected = cKey; world.setCollected(hidden); }
    }

    // season, lighthouse, garden and house colours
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
      const home = layout.spots.find(s => s.service === 'home');
      if (home?.prop) props[home.prop] = { roof: p.avatar.accent };
      const twin = others[0];
      if (twin && layout.props.some(q => q.id === 'home_twin')) props.home_twin = { roof: twin.avatar.accent };
    }
    const ws = worldState(save, env);
    const sKey = JSON.stringify([ws, env.day, props]);
    if (sKey !== keys.state) { keys.state = sKey; world.setWorldState({ ...ws, day: env.day, props }); }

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
      const log = questLog(save, env, p.id);
      for (const q of log?.island ?? []) {
        if (q.status !== 'open' || q.island !== wantIsland) continue;
        const g = q.goal;
        if (g.type === 'talk') g.npcs.forEach(n => npc(n, 'island'));
        else if (g.type === 'deliver' || g.type === 'emote') npc(g.npc, 'island');
        else if (g.type === 'visit') spot(g.spot, 'island');
      }
      for (const q of log?.study ?? []) if (q.status === 'open') npc(q.npc, 'study');
      if (mailbox(save, p.id).unread > 0) { const m = layout.spots.find(s => s.service === 'mailbox'); if (m) spot(m.id, 'mail'); }
      if ((log?.life ?? []).some(r => r.quest.status === 'open')) { const b = layout.spots.find(s => s.service === 'questboard'); if (b) spot(b.id, 'life'); }
      const f = fiesta(save, env, p.id);
      if (f.active && f.canHitPinata) { const s = layout.spots.find(q => q.service === 'pinata'); if (s) spot(s.id, 'gift'); }
    }
    const mKey = JSON.stringify(marks);
    if (mKey !== keys.markers) { keys.markers = mKey; world.setMarkers(marks); }
  }

  // ───────────── UI → world ─────────────

  function defaultInsets(layout: string, w: number, h: number): Partial<ViewInsets> {
    if (layout === 'sheet') return w < h ? { bottom: Math.round(h * 0.56) } : { right: Math.min(440, Math.round(w * 0.42)) };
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
    const insets = { top: 0, right: 0, bottom: 0, left: 0, ...(top && def ? (def.insets ? def.insets(w, h) : defaultInsets(def.layout, w, h)) : {}) };
    const target = top?.id === 'talk' ? { npc: (top.props as { npc: string }).npc } : top?.id === 'visitor' ? { target: { kind: 'visitor', id: (top.props as { profile: string }).profile } as InteractTarget } : {};
    const key = JSON.stringify([mode, insets, target, !!top, s.moments.length > 0]);
    if (key !== keys.mode) {
      keys.mode = key;
      world.setViewInsets(insets);
      world.setMode(mode, target);
      world.setInputEnabled(!top && s.moments.length === 0);
    }
    music();
  }

  function music(): void {
    const s = ui.get();
    const top = s.stack[s.stack.length - 1]?.id;
    const save = game.store.get();
    let track: MusicTrack | null;
    if (!active(save) || top === 'title' || top === 'creator') track = 'title';
    else if (top === 'shop' || top === 'boutique' || top === 'premios') track = 'shop';
    else if (top === 'map') track = 'balloon_ride';
    else {
      const isl = world.island() ?? 'shimu';
      const h = hour();
      if (isl === 'coral') track = 'coral';
      else if (isl === 'bosque') track = 'bosque';
      else if (h >= 20.5 || h < 6) track = 'home_night';
      else if (worldState(save, game.env()).season === 'fiesta') track = 'festive';
      else track = h >= 17.5 ? 'home_evening' : 'home_day';
    }
    if (track !== keys.music) { keys.music = track ?? ''; audio.music(track); }
  }

  // ───────────── world → rules / UI ─────────────

  function openSpot(target: Extract<InteractTarget, { kind: 'spot' }>): void {
    switch (target.service) {
      case 'questboard': ui.open('quests', {}); break;
      case 'shop': ui.open('shop', {}); break;
      case 'boutique': ui.open('boutique', {}); break;
      case 'mailbox': ui.open('mail', {}); break;
      case 'balloon': ui.open('map', {}); break;
      case 'home': ui.open('home', {}); break;
      case 'lighthouse': ui.open('lighthouse', {}); break;
      case 'plot': ui.open('garden', { plot: target.id }); break;
      case 'pinata': ui.open('pinata', {}); break;
      case 'rosca': ui.open('rosca', {}); break;
      case 'cafe': ui.open('talk', { npc: 'coco' }); break;
      case 'bench': world.emote('sit'); break;
      default: break;
    }
  }

  off.push(world.on('ready', () => { ui.set({ worldReady: true, curtain: null }); }));
  off.push(world.on('near', n => { ui.set({ near: n.target ? { target: n.target, label: n.label } : null }); }));
  off.push(world.on('stick', s => { ui.set({ stick: s }); }));
  off.push(world.on('moving', m => { ui.set({ moving: m.moving }); }));
  off.push(world.on('label', l => { ui.set({ word: { id: wordSeq++, es: l.es, en: l.en } }); app.say(l.en, 'en'); }));
  off.push(world.on('arrive', () => { music(); }));
  off.push(world.on('interact', ({ target }) => {
    if (ui.get().stack.length) return;
    audio.sfx('tap');
    if (target.kind === 'npc') ui.open('talk', { npc: target.id });
    else if (target.kind === 'visitor') ui.open('visitor', { profile: target.id });
    else openSpot(target);
  }));
  off.push(world.on('visit', ({ spot }) => { if (active(game.store.get())) actions.visitSpot(spot); }));
  off.push(world.on('collect', ({ spawn }) => {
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
    if (!active(game.store.get())) return;
    audio.sfx('treeShake');
    const fruit = spotOf(spot)?.item ?? 'f_apple';
    const r = actions.shakeTree(spot, fruit);
    if (!r.ok) { toast({ text: r.error === 'already_done' ? 'Este árbol ya dio su fruta hoy. ¡Vuelve mañana!' : 'Ahorita no se puede.', icon: 'tree', id: 'tree' }); return; }
    audio.sfx('fruitDrop');
    const v = r.value;
    if (v.kind === 'fruit') toast({ text: `¡Cayó fruta! +${v.qty} ${itemDef(v.item)?.name ?? ''}`, icon: 'fruit', tone: 'leaf' });
    else if (v.kind === 'pearls') toast({ text: `¡Cayeron ${v.pearls} perlas del árbol!`, icon: 'pearl', tone: 'leaf' });
    else toast({ text: `¡Un tesoro en el árbol! ${itemDef(v.item)?.name ?? ''}`, icon: 'sparkle', tone: 'leaf' });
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
    queueMicrotask(() => { queued = false; sync(); syncMode(); });
  };
  off.push(game.store.subscribe(queueSync));
  off.push(ui.subscribe(() => { syncMode(); }));
  // screens register lazily: the top screen's world mode and insets are only known once its module loaded
  off.push(onScreensDefined(() => { keys.mode = ''; syncMode(); }));

  let lastPos = { x: 0, z: 0 };
  const savePos = (): void => {
    const save = game.store.get();
    if (!active(save) || loading || !ui.get().worldReady) return;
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
    syncMode();
  })();

  return {
    dispose(): void {
      disposed = true;
      window.clearInterval(everyHalfMinute);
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
