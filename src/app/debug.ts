/** `window.__shimu`: the debug API used by automated playtests and by hand in the console. */
import type { SurpriseInput } from '../core/surprise';
import * as selectors from '../core/selectors';
import type { ManualClock } from '../core/game';
import type { AvatarSpec, HomePlace, IslandId, ItemDef, PackId, ProfileStage, Reward, StudyMode } from '../core/types';
import type { LearningEngine } from '../core/learning';
import { CONFIG } from '../core/config';
import { newLibraryState, storyOf, storyOpen } from '../core/library';
import type { CloudClientStatus, CloudJoinResult, CloudResult, CloudSyncReport } from '../core/cloud';
import type { CloudClientImpl } from './cloud';
import type { App, ContentStatus } from '../ui/app/context';
import type { World } from '../engine/world';
import { HIDE_BASE, HIDE_HOST, HIDE_PLACES } from '../data/hide';
import type { MomentEvent, ScreenId, ScreenProps, UiState } from '../ui/app/uiState';

const LOOKS: AvatarSpec[] = [
  { species: 'gatito', fur: '#FFD9A8', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'dot' },
  { species: 'conejito', fur: '#F4F0FF', belly: '#FFFFFF', accent: '#8FD3F4', eyes: 'dot' },
  // a third and a fourth look, so every test casita gets its own roof colour
  { species: 'perrito', fur: '#E8C9A0', belly: '#FFF4E0', accent: '#FFD76A', eyes: 'dot' },
  { species: 'osito', fur: '#C9A38A', belly: '#F6E6D6', accent: '#B7E39A', eyes: 'dot' },
];

export interface DebugApi {
  ready: boolean;
  app: App;
  actions: App['actions'];
  selectors: typeof selectors;
  /** Every game number (read-only use: scenarios compute expected rewards from it). */
  config: typeof CONFIG;
  store: App['game']['store'];
  world: App['world'];
  /** The learning engine (`app.learning`). */
  learning: LearningEngine;
  /** Study content: status and a refresh (resolves when the packs are loaded and offered). */
  content: { status(): ContentStatus; get(): ContentStatus; refresh(): Promise<void> };
  ui: {
    open(panel: string, props?: unknown): void; close(): void; home(): void;
    /** The UI state (`state` and `get` are the same). */
    state(): UiState; get(): UiState;
    set(patch: Partial<UiState>): void;
    pushMoment(event: MomentEvent): void;
    nextMoment(): void;
  };
  dev: {
    /**
     * Erase everything and create `profiles` players (default 1, or `stages.length`), past the intro.
     * `stages` = each player's play style, e.g. ['peque', 'peque', 'grande'].
     */
    newGame(opts?: { profiles?: number; names?: string[]; stages?: ProfileStage[] }): Promise<void>;
    /**
     * Open the lesson screen: for the active player's first open study quest of today, or, with
     * `packId`, extra practice of that pack (default: every skill, 'review', the player's questions per
     * session). Returns false when there is nothing to open (no player, no open quest, unknown pack).
     */
    lesson(opts?: { packId?: PackId; skills?: string[]; mode?: StudyMode; questions?: number }): boolean;
    study: {
      /** Today's study quests of the active player (the card data of `selectors.studyToday`, without the quest objects). */
      plan(): { id: string; key: string; title: string; subject: string; packId: string; skills: string[]; mode: StudyMode; questions: number; status: string; npc: string; npcName: string; stars: number | null }[];
    };
    /**
     * Fill the active player's casita to look at it: gives `n` different furniture pieces (default 30,
     * mixed kinds and rarities), places every one that fits (nearest free spot), and puts on a
     * wallpaper and a floor. `size` (10 or 12) also grants the level and pearls and expands the room
     * first. Returns how many pieces stand in the room.
     * With `where: 'garden'` it buys nothing: it just gives `n` outdoor pieces (every shape before any
     * repeats) and places them in "Mi jardín" (`size` still means the house size). Returns how many
     * pieces stand in the garden.
     */
    furnish(n?: number, opts?: { size?: number; where?: HomePlace }): number;
    give(reward: Reward): void;
    /** Freeze the clock at an ISO date-time, or move today to a decimal hour. */
    setTime(isoOrHour: string | number): void;
    advanceDays(n: number): void;
    teleport(x: number, z: number): void;
    finishQuest(id: string): void;
    /** Biblioteca: put a runaway book on the active player's shelf, whatever day it is (no reward, today's book still flies). True = it can be read now. */
    shelve(story: string): boolean;
    /** Unlock every island that exists (gives stars) and fly to one. */
    fly(island: string): void;
    /**
     * Regalos: the next player of the family sends the active one `n` presents (at most what a day allows), each wrapped
     * differently; `item` = that thing (it becomes a wish when it is not in the shops today). Returns their letters.
     */
    presents(n?: number, opts?: { item?: string; from?: string; card?: number }): string[];
    /** Regalo sorpresa: a parent leaves `item` at a door (`to`: the active player when left out, or 'all'), today or on `day` ('2026-12-25'). Returns its letters. */
    surprise(input: SurpriseInput & { to?: string }): string[];
    /** Escondidas, for a scripted player (on Isla Shimu). */
    hide: {
      /** Open the game and start counting at `level` (default: the next one); levels below it become won. */
      start(level?: number): void;
      /** Every hiding place of the catalog. */
      places(): { id: string; x: number; z: number; near: number; word: string; en: string; es: string }[];
      /** Who is still hidden in the game going on, and where. */
      hidden(): { id: string; x: number; z: number; reach: number }[];
      /** Walk to a hidden friend, near enough to find them. False = the way was cut. */
      walkTo(id: string): Promise<boolean>;
      /** Find the hidden friend in reach, as the round button does. */
      find(): void;
      /** Put one friend at one hiding place, without a game (to look at it). null = everybody back. */
      show(place: string | null, friend?: string): void;
    };
    /** Mapas del tesoro, for a scripted player (on Isla Shimu). */
    maps: {
      /** Open a new map of `level` (default: the next one); levels below it become won. */
      start(level?: number): void;
      /** Where the treasure and the flag of the hunt going on are (null = no hunt). */
      hunt(): { at: { x: number; z: number }; flag?: { x: number; z: number } } | null;
      /** Walk to a point of the island. False = the way was cut. */
      walkTo(x: number, z: number): Promise<boolean>;
    };
    /** La abejita que deletrea: open the game at `level` (default: the next one) or at the contest; the jars below it become full. */
    bee(level?: number | 'concurso'): void;
    /** Pláticas en inglés: have this chat now ('robin-1'; default: today's first), on that friend's island. Its lessons count as begun. False = there is none, or the island did not open. */
    chat(id?: string): Promise<boolean>;
    /** La Rosca de Reyes: Jan 6 at 17:00 (the next one), on Isla Shimu, with the game open. False = no manual clock (?debug=1), nobody is playing, or the island did not open. */
    rosca(): Promise<boolean>;
  };
  /** The family cloud client (null when the app runs without one). Never prints the family code. */
  cloud: {
    client: CloudClientImpl | null;
    status(): CloudClientStatus | null;
    syncNow(): Promise<CloudResult<CloudSyncReport>>;
    available(): Promise<CloudResult<boolean>>;
    create(): Promise<CloudResult<{ code: string; codeText: string; synced: boolean }>>;
    join(code: string): Promise<CloudResult<CloudJoinResult & { synced: boolean }>>;
    unlink(opts?: { discardParked?: boolean }): Promise<CloudResult>;
    bringHere(playerId: string): Promise<CloudResult>;
    useParked(playerId: string): Promise<CloudResult>;
  };
}

const NO_CLOUD = async (): Promise<{ ok: false; error: 'unavailable' }> => ({ ok: false, error: 'unavailable' });

export function installDebug(app: App, clock: ManualClock | null, cloud: CloudClientImpl | null = null): DebugApi {
  const { game, actions, world, ui } = app;
  /** Open a game with levels at `level`; the levels below it become won. */
  const startLevel = (id: 'hide' | 'maps', level?: number): void => {
    const save = game.store.get(), pid = save.activeProfile, p = pid ? save.profiles[pid] : undefined;
    if (!p) return;
    const best = Math.floor(p.stats[`game:${id}`] ?? 0), want = Math.min(CONFIG.games.maxLevel, Math.max(1, level ?? best + 1));
    if (want > best + 1) for (let l = best + 1; l < want; l++) actions.winGame(id, l);
    ui.home();
    ui.open(id, { level: want });
  };
  const api: DebugApi = {
    ready: false,
    app, actions, selectors, config: CONFIG, store: game.store, world,
    learning: app.learning,
    content: { status: () => app.content.get(), get: () => app.content.get(), refresh: () => app.content.refresh() },
    ui: {
      open: (panel, props) => ui.open(panel as ScreenId, (props ?? {}) as ScreenProps[ScreenId]),
      close: () => ui.close(),
      home: () => ui.home(),
      state: () => ui.get(),
      get: () => ui.get(),
      set: patch => ui.set(patch),
      pushMoment: event => ui.pushMoment(event),
      nextMoment: () => ui.nextMoment(),
    },
    dev: {
      async newGame(opts = {}) {
        actions.resetGame();
        const n = opts.profiles ?? opts.stages?.length ?? 1;
        const names = opts.names ?? ['Luna', 'Sol', 'Mar', 'Brisa'];
        const ids: string[] = [];
        for (let i = 0; i < n; i++) {
          const r = actions.createProfile({ name: names[i] ?? `Jugador ${i + 1}`, avatar: LOOKS[i % LOOKS.length], stage: opts.stages?.[i] ?? 'peque' });
          if (r.ok) ids.push(r.value);
        }
        actions.completeSetup();
        if (ids[0]) { actions.selectProfile(ids[0]); actions.setBeat('intro'); }
        ui.home();
        // packs offered and today's study quests planned (waits for the first content load if needed)
        if (!app.learning.lib.packs().length) await app.content.refresh();
        actions.offerPacks();
      },
      lesson(opts = {}) {
        const save = game.store.get();
        const pid = save.activeProfile;
        const p = pid ? save.profiles[pid] : undefined;
        if (!pid || !p) return false;
        if (opts.packId) {
          const skills = opts.skills?.length ? opts.skills : app.learning.lib.skillRefs(opts.packId);
          if (!app.learning.lib.pack(opts.packId) || !skills.length) return false;
          ui.open('lesson', { practice: { packId: opts.packId, skills, mode: opts.mode ?? 'review', questions: opts.questions ?? p.study.questionsPerSession } });
          return true;
        }
        const card = selectors.studyToday(save, game.env(), pid)?.cards.find(c => c.status === 'open');
        if (!card) return false;
        ui.open('lesson', { quest: card.id });
        return true;
      },
      study: {
        plan() {
          const save = game.store.get();
          const pid = save.activeProfile;
          const info = pid ? selectors.studyToday(save, game.env(), pid) : null;
          return (info?.cards ?? []).map(c => ({
            id: c.id, key: c.key, title: c.title, subject: c.subject, packId: c.packId, skills: c.skills, mode: c.mode,
            questions: c.questions, status: c.status, npc: c.npc, npcName: c.npcName, stars: c.stars,
          }));
        },
      },
      give(reward) { actions.devGrant(reward); },
      furnish(n = 30, opts = {}) {
        const save = game.store.get();
        const pid = save.activeProfile;
        const p = pid ? save.profiles[pid] : undefined;
        if (!p) { console.warn('[shimu] furnish needs an active player'); return 0; }
        const sizes = CONFIG.room.sizes;
        const want = opts.size && sizes.includes(opts.size) ? opts.size : null;
        if (want) {
          for (let i = 0; i < sizes.length - 1 && game.store.get().profiles[p.id].world.room.size < want; i++) {
            const exp = CONFIG.room.expansions[i]!;
            actions.devGrant({ xp: 30000, pearls: exp.pearls });
            actions.expandRoom();
          }
        }
        if (opts.where === 'garden') {
          // every shape once before any repeats, the rarest first; then the outdoor pieces again
          const outdoor = game.data.itemList.filter((d: ItemDef) => d.kind === 'furniture' && d.furniture?.outdoor)
            .sort((a: ItemDef, b: ItemDef) => b.rarity - a.rarity || a.id.localeCompare(b.id));
          const seen = new Set<string>();
          const first: ItemDef[] = [], again: ItemDef[] = [];
          for (const d of outdoor) (seen.has(d.furniture!.model) ? again : first).push(d), seen.add(d.furniture!.model);
          const gpick = [...first, ...again].slice(0, n);
          actions.devGrant({ items: gpick.map(d => ({ item: d.id, qty: 1 })) });
          for (const d of gpick) actions.placeFurniture(d.id, undefined, 'garden');
          return game.store.get().profiles[p.id].world.garden.placed.length;
        }
        // a varied pick: round-robin over the kinds (floor, rug, surface, wallhang), rarest first in each
        const all = game.data.itemList.filter((d: ItemDef) => d.kind === 'furniture' && d.furniture && !d.furniture.outdoor);
        const byKind = ['floor', 'rug', 'surface', 'wallhang'].map(k => all.filter(d => d.furniture!.kind === k).sort((a, b) => b.rarity - a.rarity || a.id.localeCompare(b.id)));
        const pick: ItemDef[] = [];
        for (let i = 0; pick.length < n && byKind.some(l => l.length > i); i++) for (const l of byKind) if (l[i] && pick.length < n) pick.push(l[i]!);
        const styles = (kind: 'wall' | 'floor') => game.data.itemList.filter((d: ItemDef) => d.kind === kind);
        const wall = styles('wall')[Math.floor(Math.random() * styles('wall').length)];
        const floor = styles('floor')[Math.floor(Math.random() * styles('floor').length)];
        actions.devGrant({ items: [...pick, ...(wall ? [wall] : []), ...(floor ? [floor] : [])].map(d => ({ item: d.id, qty: 1 })) });
        for (const d of pick) actions.placeFurniture(d.id);
        actions.setRoomStyle({ ...(wall ? { wall: wall.id } : {}), ...(floor ? { floor: floor.id } : {}) });
        return game.store.get().profiles[p.id].world.room.placed.length;
      },
      setTime(v) {
        if (!clock) { console.warn('[shimu] setTime needs ?debug=1 (manual clock)'); return; }
        if (typeof v === 'number') { const d = new Date(clock.now()); d.setHours(Math.floor(v), Math.round((v % 1) * 60), 0, 0); clock.set(d.getTime()); }
        else clock.set(new Date(v).getTime());
        actions.tick();
      },
      advanceDays(n) {
        if (!clock) { console.warn('[shimu] advanceDays needs ?debug=1 (manual clock)'); return; }
        clock.advance(n * 86400000);
        actions.tick();
      },
      teleport(x, z) { world.teleport({ x, z }); },
      finishQuest(id) { actions.completeQuest(id); },
      shelve(story) {
        const pid = game.store.get().activeProfile;
        if (!pid || !storyOf(game.data, story)) return false;
        game.store.update(s => {
          const p = s.profiles[pid];
          if (p && !storyOpen(p, game.data, story)) (p.library ??= newLibraryState()).caught.push(story);
        });
        const p = game.store.get().profiles[pid];
        return !!p && storyOpen(p, game.data, story);
      },
      fly(island) { actions.devGrant({ stars: 200 }); actions.travel(island as IslandId); },
      presents(n = 1, opts = {}) {
        const save = game.store.get(), me = save.activeProfile, from = opts.from ?? save.order.find(id => id !== me && save.profiles[id]);
        const g = game.data.gifts, out: string[] = [];
        if (!me || !from || !g) return out;
        if (opts.item) actions.wish(opts.item, true);
        actions.selectProfile(from);
        actions.devGrant({ pearls: 2000 });
        for (let i = 0; i < n; i++) {
          const t = selectors.gifts(game.store.get(), game.env(), from).siblings.find(s => s.card.id === me);
          const item = opts.item ?? [...(t?.wishes ?? []), ...(t?.today ?? [])].filter(r => r.canBuy)[i * 3]?.item;
          const r = item ? actions.sendGift(me, { item, paper: g.papers[(i * 3) % g.papers.length]!.id, ribbon: g.ribbons[(i + 1) % g.ribbons.length]!.id, bow: g.bows[i % g.bows.length]!.id, card: opts.card ?? i }) : null;
          if (r?.ok) out.push(r.value.letter.id);
        }
        actions.selectProfile(me);
        return out;
      },
      surprise({ to, ...input }) {
        const who = to ?? game.store.get().activeProfile, r = who ? actions.sendSurprise(who, input) : null;
        if (r && !r.ok) console.warn('[shimu] surprise:', r.error);
        return r?.ok ? r.value.map(l => l.id) : [];
      },
      maps: {
        start: level => startLevel('maps', level),
        hunt: () => (world as Partial<World>).debug?.hunt() ?? null,
        walkTo: (x, z) => world.walkTo({ x, z }),
      },
      bee(level) {
        const save = game.store.get(), info = save.activeProfile ? selectors.bee(save, game.env(), save.activeProfile) : null;
        if (!info) return;
        const want = level === 'concurso' ? level : Math.min(info.max, Math.max(1, level ?? info.level));
        for (let l = info.best + 1; l < (want === 'concurso' ? info.max + 1 : want); l++) actions.winBee(l, 0);
        ui.home();
        api.ui.open('bee', { level: want });
      },
      async chat(id) {
        const all = (): selectors.ChatsInfo | null => { const s = game.store.get(); return s.activeProfile ? selectors.chats(s, game.env(), s.activeProfile) : null; };
        const info = all(), want = id ?? (info?.today.find(c => !c.done) ?? info?.list.find(c => c.open))?.id;
        const def = game.data.chats?.list.find(c => c.id === want), island = def && game.data.npcs[def.npc]?.island;
        if (!info || !def || !island) return false;
        if (!info.list.find(c => c.id === def.id)?.open) for (const ref of def.needs) actions.markTaught(ref);
        ui.home();
        if (world.island() !== island) {
          if (!all()?.list.find(c => c.id === def.id)?.near) actions.devGrant({ stars: 200 });
          if (!actions.travel(island).ok) return false;
        }
        // the friend has to stand there before the camera looks for them
        for (let i = 0; world.island() !== island || !ui.get().worldReady; i++) {
          if (i > 300) return false;
          await new Promise(done => window.setTimeout(done, 100));
        }
        ui.open('chat', { npc: def.npc, id: def.id });
        return true;
      },
      async rosca() {
        if (!clock || !game.store.get().activeProfile) return false;
        const d = new Date(clock.now()), past = d.getMonth() > 0 || d.getDate() > 6;
        clock.set(new Date(d.getFullYear() + (past ? 1 : 0), 0, 6, 17).getTime());
        actions.tick();
        ui.home();
        if (world.island() !== 'shimu' && !actions.travel('shimu').ok) return false;
        for (let i = 0; world.island() !== 'shimu' || !ui.get().worldReady; i++) {
          if (i > 300) return false;
          await new Promise(done => window.setTimeout(done, 100));
        }
        ui.open('reyes', {});
        return true;
      },
      hide: {
        start: level => startLevel('hide', level),
        places: () => HIDE_PLACES.map(q => ({ id: q.id, x: q.at.x, z: q.at.z, near: q.near, word: q.word, en: q.en, es: q.es })),
        hidden: () => (world as Partial<World>).debug?.hidden() ?? [],
        walkTo: id => world.walkTo({ kind: 'hider', id }),
        find: () => world.useNearest(),
        show(place, friend = 'castor') {
          const q = HIDE_PLACES.find(h => h.id === place);
          world.setHide(q ? {
            hiders: [{ id: friend, x: q.at.x, z: q.at.z, face: q.face, up: q.up, y: q.y, sit: q.sit, bob: q.bob, peek: q.peek, reach: CONFIG.hide.reach, fx: q.fx, prop: q.prop }],
            host: { id: HIDE_HOST, ...HIDE_BASE.host }, wiggleS: CONFIG.hide.wiggleS,
          } : null);
        },
      },
    },
    cloud: {
      client: cloud,
      status: () => cloud?.status.get() ?? null,
      syncNow: () => (cloud ? cloud.syncNow() : NO_CLOUD()),
      available: () => (cloud ? cloud.available() : NO_CLOUD()),
      create: () => (cloud ? cloud.create() : NO_CLOUD()),
      join: code => (cloud ? cloud.join(code) : NO_CLOUD()),
      unlink: opts => (cloud ? cloud.unlink(opts) : NO_CLOUD()),
      bringHere: id => (cloud ? cloud.bringHere(id) : NO_CLOUD()),
      useParked: id => (cloud ? cloud.useParked(id) : NO_CLOUD()),
    },
  };
  (window as unknown as { __shimu: DebugApi }).__shimu = api;
  return api;
}
