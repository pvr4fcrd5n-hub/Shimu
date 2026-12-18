/**
 * Small but complete fixture catalogs and a test harness that runs core functions inside immer
 * `produce` exactly like the app will (so leaked drafts or non-JSON values fail loudly).
 */
import { produce } from 'immer';
import type { Catalogs, IslandQuestTemplate, NpcDialogue } from '../../src/data/schema';
import type { Ctx } from '../../src/core/ctx';
import type { AvatarSpec, GameEvent, ItemDef, Ms, ProfileId, SaveFile } from '../../src/core/types';
import { createRng } from '../../src/core/util/rng';
import { dayKey } from '../../src/core/util/time';
import { createNullLearning } from '../../src/core/learning';
import { newSave } from '../../src/core/save/defaults';
import { createProfile } from '../../src/core/family';
import type { LearningApi } from '../../src/core/learning/api';

const FIESTA = { from: '12-16', to: '01-06' };

function outfit(id: string, slot: NonNullable<ItemDef['outfit']>['slot'], rarity: 1 | 2 | 3 | 4, extra: Partial<ItemDef> = {}): ItemDef {
  const price = rarity === 1 ? 40 : rarity === 2 ? 100 : rarity === 3 ? 200 : undefined;
  return {
    id, kind: 'outfit', name: id, rarity, sources: ['box', 'shop'], ...(price ? { price } : {}),
    outfit: { slot, model: 'hat_cap' }, ...extra,
  };
}

const SLOTS = ['head', 'face', 'neck', 'body', 'back', 'hand', 'feet'] as const;

function boxPieces(): ItemDef[] {
  const out: ItemDef[] = [];
  const counts: [1 | 2 | 3 | 4, number][] = [[1, 16], [2, 12], [3, 8], [4, 4]];
  let n = 0;
  for (const [rarity, count] of counts) {
    for (let i = 0; i < count; i++) {
      const slot = SLOTS[n % SLOTS.length];
      const extra: Partial<ItemDef> = rarity === 4 ? { sources: ['box'], price: undefined } : {};
      if (rarity <= 2 && i % 4 === 3) extra.minLevel = 6;
      out.push(outfit(`o_r${rarity}_${i}`, slot, rarity, extra));
      n++;
    }
  }
  // a seasonal box piece (only in fiesta season)
  out.push(outfit('o_fiesta_box', 'head', 2, { season: FIESTA }));
  return out;
}

function find(id: string, tag: NonNullable<ItemDef['find']>['tag'], rarity: 1 | 2 | 3 | 4, english: string): ItemDef {
  return { id, kind: 'find', name: id, rarity, sources: ['find'], find: { tag, model: 'shell_fan', islands: ['shimu'], english } };
}

export function fixtureItems(): ItemDef[] {
  return [
    // starter outfit
    { id: 'st_shirt', kind: 'outfit', name: 'Playera', rarity: 1, sources: ['starter'], outfit: { slot: 'body', model: 'shirt' } },
    { id: 'st_shoes', kind: 'outfit', name: 'Tenis', rarity: 1, sources: ['starter'], outfit: { slot: 'feet', model: 'sneakers' } },
    { id: 'st_cap', kind: 'outfit', name: 'Gorra', rarity: 1, sources: ['starter'], outfit: { slot: 'head', model: 'hat_cap' } },
    ...boxPieces(),
    // team, fiesta, friend pieces, crown
    ...[0, 1, 2, 3, 4, 5, 6].map(i => outfit(`team_${i}`, SLOTS[i], 3, { sources: ['event'], price: undefined })),
    ...[0, 1, 2, 3].map(i => outfit(`fiesta_${i}`, SLOTS[i], 2, { sources: ['event'], price: undefined, season: FIESTA })),
    outfit('tula_1', 'neck', 3, { sources: ['friend'], price: undefined }),
    outfit('tula_2', 'back', 3, { sources: ['friend'], price: undefined }),
    outfit('tito_1', 'hand', 3, { sources: ['friend'], price: undefined }),
    outfit('tito_2', 'face', 3, { sources: ['friend'], price: undefined }),
    outfit('reyes_crown', 'head', 4, { sources: ['event'], price: undefined }),
    // finds
    find('shell_a', 'concha', 1, 'shell'),
    find('shell_b', 'concha', 2, 'scallop'),
    find('bug_a', 'bicho', 1, 'ladybug'),
    find('apple', 'fruta', 1, 'apple'),
    find('carrot', 'fruta', 1, 'carrot'),
    find('daisy', 'flor', 1, 'daisy'),
    find('gem', 'tesoro', 3, 'gem'),
    { ...find('coin', 'tesoro', 2, 'coin'), sell: 9 },
    // seeds, treats, stickers
    { id: 'seed_daisy', kind: 'seed', name: 'Semillas de margarita', rarity: 1, price: 10, sources: ['shop'], seed: { grows: 'daisy', days: 2, model: 'seed_bag' } },
    { id: 'seed_carrot', kind: 'seed', name: 'Semillas de zanahoria', rarity: 1, price: 15, sources: ['shop'], seed: { grows: 'carrot', days: 3, model: 'seed_bag' } },
    { id: 'cupcake', kind: 'gift', name: 'Pastelito', rarity: 1, price: 15, sources: ['shop'], model: 'cupcake' },
    { id: 'candy', kind: 'gift', name: 'Dulce', rarity: 1, sources: ['event'], model: 'candy' },
    { id: 'stk_streak14', kind: 'sticker', name: 'Racha 14', rarity: 2, sources: ['event'], model: 'sticker' },
    { id: 'stk_faro', kind: 'sticker', name: 'Faro encendido', rarity: 3, sources: ['event'], model: 'sticker' },
    { id: 'stk_faro_oro', kind: 'sticker', name: 'Faro dorado', rarity: 3, sources: ['event'], model: 'sticker' },
    { id: 'stk_tula', kind: 'sticker', name: 'Tula', rarity: 2, sources: ['friend'], model: 'sticker' },
  ];
}

const dlg = (name: string): NpcDialogue => ({
  first: [`¡Hola! Soy ${name}.`, '¡Mucho gusto!'],
  daily: [[`${name}: día 1`], [`${name}: día 2`], [`${name}: día 3`]],
  levels: { 1: [`${name}: nivel 1`], 2: [`${name}: nivel 2`], 3: [`${name}: nivel 3`], 4: [`${name}: nivel 4`], 5: [`${name}: nivel 5`] },
  giftLoved: ['¡Me encanta!'],
  giftLiked: ['¡Gracias!'],
  thanks: ['¡Gracias por ayudar!'],
  cheerTodo: ['¡Tú puedes con tus tareas!'],
  cheerDone: ['¡Qué gran día!'],
  fiesta: [[`${name}: ¡felices fiestas!`]],
});

export function fixtureTemplates(): IslandQuestTemplate[] {
  return [
    { id: 't_shells', title: 'Junta 2 conchas', icon: 'shell', island: 'shimu', goal: { type: 'collect', tag: 'concha', count: 2 } },
    { id: 't_water', title: 'Riega 1 plantita', icon: 'water', island: 'shimu', goal: { type: 'water', count: 1 } },
    { id: 't_shake', title: 'Sacude 2 árboles', icon: 'tree', island: 'shimu', goal: { type: 'shake', count: 2 } },
    { id: 't_talk', title: 'Saluda a Tula y Tito', icon: 'chat', island: 'shimu', goal: { type: 'talk', npcs: ['tula', 'tito'] } },
    { id: 't_visit', title: 'Visita el muelle', icon: 'pin', island: 'shimu', goal: { type: 'visit', spot: 'pier' } },
    { id: 't_emote', title: 'Baila con Tula', icon: 'music', island: 'shimu', goal: { type: 'emote', npc: 'tula' }, npc: 'tula' },
    { id: 't_wear', title: 'Estrena algo', icon: 'shirt', island: 'shimu', goal: { type: 'wear' } },
    { id: 't_deliver', title: 'Lleva un pastelito a Tula', icon: 'gift', island: 'shimu', goal: { type: 'deliver', item: 'cupcake', npc: 'tula' }, npc: 'tula' },
    { id: 't_coral', title: 'Concha en Cayo Coral', icon: 'shell', island: 'coral', goal: { type: 'collect', tag: 'concha', count: 1 } },
    { id: 't_lvl8', title: 'Gran safari', icon: 'bug', island: 'shimu', goal: { type: 'collect', tag: 'bicho', count: 4 }, minLevel: 8 },
    { id: 't_fiesta', title: 'Pega a la piñata', icon: 'star', island: 'shimu', goal: { type: 'visit', spot: 'pinata' }, season: FIESTA },
  ];
}

export function fixtureCatalogs(): Catalogs {
  const itemList = fixtureItems();
  const items = Object.fromEntries(itemList.map(i => [i.id, i]));
  const avatar = { species: 'tortuga', fur: '#88aa66', belly: '#eeddaa', accent: '#446633', eyes: 'dot' } as const;
  const npcList = [
    { id: 'tula', name: 'Tula', role: 'Bibliotecaria', subject: 'espanol' as const, island: 'shimu', avatar: { ...avatar }, loves: ['cupcake'], voice: 'calmada' },
    { id: 'tito', name: 'Tito', role: 'Tiendita', island: 'shimu', avatar: { ...avatar, species: 'mapache' as const }, loves: ['gem'], voice: 'alegre', service: 'shop' as const },
    { id: 'robin', name: 'Miss Robin', role: 'Maestra', subject: 'ingles' as const, island: 'shimu', avatar: { ...avatar, species: 'petirrojo' as const }, loves: [], voice: 'english' },
  ];
  return {
    items,
    itemList,
    collections: [
      { id: 'c_test', name: 'Colección de prueba', pieces: ['o_r1_0', 'o_r1_1', 'o_r1_2', 'o_r1_3'], bonus: { pearls: 50, boxes: ['small'] } },
      { id: 'c_fiesta', name: 'Fiesta', pieces: ['fiesta_0', 'fiesta_1', 'fiesta_2', 'fiesta_3'], bonus: { pearls: 80 } },
    ],
    npcs: Object.fromEntries(npcList.map(n => [n.id, n])),
    npcList,
    islands: [
      { id: 'shimu', name: 'Isla Shimu', tagline: '', stars: 0, accent: '#ffaacc' },
      { id: 'coral', name: 'Cayo Coral', tagline: '', stars: 12, accent: '#66ccdd' },
      { id: 'bosque', name: 'Bosque Susurro', tagline: '', stars: 40, accent: '#88aa55' },
      { id: 'cumbre', name: 'Cumbre Estelar', tagline: '', stars: 130, accent: '#8866cc', soon: true },
      { id: 'numeros', name: 'Laguna Cristal', tagline: '', stars: 280, accent: '#ddbb55', soon: true },
    ],
    questTemplates: fixtureTemplates(),
    dialogue: { tula: dlg('Tula'), tito: dlg('Tito') },
    friendGifts: { tula: { piece1: 'tula_1', piece2: 'tula_2' }, tito: { piece1: 'tito_1', piece2: 'tito_2' } },
    teamPieces: ['team_0', 'team_1', 'team_2', 'team_3', 'team_4', 'team_5', 'team_6'],
    fiestaPieces: ['fiesta_0', 'fiesta_1', 'fiesta_2', 'fiesta_3'],
    reyesCrown: 'reyes_crown',
    starterOutfit: ['st_shirt', 'st_shoes', 'st_cap'],
    tiendita: ['seed_daisy', 'seed_carrot', 'cupcake'],
    treeTreasures: ['gem', 'coin'],
    candy: 'candy',
    stickers: { streak14: 'stk_streak14', faro: 'stk_faro', faro_oro: 'stk_faro_oro', 'friend:tula': 'stk_tula' },
    routines: [{
      id: 'vacaciones', name: 'Vacaciones', desc: 'Rutina de vacaciones',
      tasks: [
        { title: 'Tender la cama', icon: 'bed', category: 'hogar', effort: 1, timeOfDay: 'manana', schedule: { kind: 'daily' } },
        { title: 'Lavarme los dientes', icon: 'tooth', category: 'cuerpo', effort: 1, timeOfDay: 'manana', schedule: { kind: 'daily' } },
        { title: 'Leer 20 minutos', icon: 'book', category: 'lectura', effort: 2, timeOfDay: 'tarde', schedule: { kind: 'daily' } },
        { title: 'Recoger mi cuarto', icon: 'broom', category: 'hogar', effort: 2, timeOfDay: 'tarde', schedule: { kind: 'daily' } },
        { title: 'Ayudar a poner la mesa', icon: 'plate', category: 'familia', effort: 1, timeOfDay: 'tarde', schedule: { kind: 'daily' } },
        { title: 'Lavarme los dientes', icon: 'tooth', category: 'cuerpo', effort: 1, timeOfDay: 'noche', schedule: { kind: 'daily' } },
      ],
    }],
    taskSuggestions: [{ title: 'Regar las plantas', icon: 'water', category: 'hogar', effort: 1, schedule: { kind: 'daily' } }],
    coupons: [
      { title: '30 minutos de videojuego', icon: 'game', price: 200, weeklyLimit: 2 },
      { title: 'Elegir la película', icon: 'movie', price: 150, weeklyLimit: 2 },
    ],
  };
}

// ───────────── time ─────────────

/** Local-time epoch ms (works in any TZ). Month is 1-based. */
export function localMs(y: number, m: number, d: number, h = 12, min = 0): Ms {
  return new Date(y, m - 1, d, h, min).getTime();
}

export const AVATAR: AvatarSpec = { species: 'conejito', fur: '#ffffff', belly: '#ffeeee', accent: '#ff99aa', eyes: 'sparkle' };

// ───────────── harness ─────────────

export interface Harness {
  save: SaveFile;
  now: Ms;
  events: GameEvent[];
  data: Catalogs;
  learning: LearningApi;
  /** A fresh Ctx at the current time (day from the family's dayStartHour). */
  ctx(): Ctx;
  /** Run a core function the way the app does: inside immer produce, events flushed after. */
  run<T>(fn: (s: SaveFile, ctx: Ctx) => T): T;
  /** Set the clock to a local date/time (month 1-based). */
  at(y: number, m: number, d: number, h?: number, min?: number): void;
  /** Move the clock n calendar days (same local time). */
  advanceDays(n: number): void;
  pid(i?: number): ProfileId;
  eventsOf<T extends GameEvent['type']>(type: T): Extract<GameEvent, { type: T }>[];
  clearEvents(): void;
}

export function createHarness(opts: { now?: Ms; profiles?: number; seed?: number; data?: Catalogs; learning?: LearningApi } = {}): Harness {
  let counter = 0;
  const seed = opts.seed ?? 1234;
  const h: Harness = {
    save: newSave(opts.now ?? localMs(2026, 12, 20, 10), 'dev_test'),
    now: opts.now ?? localMs(2026, 12, 20, 10),
    events: [],
    data: opts.data ?? fixtureCatalogs(),
    learning: opts.learning ?? createNullLearning(),
    ctx() {
      const out: Ctx = {
        now: h.now,
        day: dayKey(h.now, h.save.family.options.dayStartHour),
        rng: createRng(seed * 1000 + counter++),
        data: h.data,
        learning: h.learning,
        emit: e => { h.events.push(e); },
      };
      return out;
    },
    run<T>(fn: (s: SaveFile, ctx: Ctx) => T): T {
      const ctx = h.ctx();
      const before = h.events.length;
      let result!: T;
      h.save = produce(h.save, d => { result = fn(d as SaveFile, ctx); });
      // anything returned or emitted must be plain data that survives the draft being finalized
      JSON.stringify(result);
      JSON.stringify(h.events.slice(before));
      JSON.parse(JSON.stringify(h.save));
      return result;
    },
    at(y, m, d, hr = 12, min = 0) { h.now = localMs(y, m, d, hr, min); },
    advanceDays(n) {
      const dt = new Date(h.now);
      h.now = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n, dt.getHours(), dt.getMinutes()).getTime();
    },
    pid(i = 0) { return h.save.order[i]; },
    eventsOf(type) { return h.events.filter(e => e.type === type) as never; },
    clearEvents() { h.events.length = 0; },
  };
  for (let i = 0; i < (opts.profiles ?? 0); i++) {
    h.run((s, ctx) => createProfile(s, ctx, { name: i === 0 ? 'Uno' : `Perfil ${i + 1}`, avatar: AVATAR }));
  }
  return h;
}

/** Shorthand: profile object of the current save. */
export const prof = (h: Harness, i = 0) => h.save.profiles[h.pid(i)];
