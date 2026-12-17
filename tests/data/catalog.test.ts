import { describe, expect, it } from 'vitest';
import { SPECIES, OUTFIT_SLOTS, type ItemDef, type Rarity } from '../../src/core/types';
import { FIND_MODELS, MISC_MODELS, OUTFIT_MODELS, PRODUCE_FOR_GARDEN } from '../../src/data/modelKit';
import {
  CATALOGS, ITEM_COLORS, boxPool, collectionOfItem, itemColors, itemDef, itemModel, rarityName, shopPool,
} from '../../src/data/index';
import { SHIMU_SPOTS } from '../../src/data/questTemplates';

// ── Design numbers (docs/GAME_DESIGN.md §10, §11). Repeated here on purpose: the test is the check. ──
const OUTFIT_PRICE: Record<1 | 2 | 3, [number, number]> = { 1: [30, 60], 2: [80, 140], 3: [180, 260] };
const FIND_SELL: Record<Rarity, number> = { 1: 3, 2: 6, 3: 12, 4: 25 };
const SEED_PRICE: [number, number] = [10, 20];
const TREAT_PRICE: [number, number] = [12, 30];
const SHOP_TIERS = [1, 3, 6, 9, 12];
const ISLAND_STARS: Record<string, number> = { shimu: 0, coral: 12, bosque: 40, cumbre: 90, numeros: 150 };
const SOON = ['cumbre', 'numeros'];
const FIESTA = { from: '12-16', to: '01-06' };
const SHIMU_FRIENDS = ['tula', 'robin', 'castor', 'luna', 'coco', 'tito', 'brisa', 'mimi'];
const FRIEND_SPECIES: Record<string, string> = {
  tula: 'tortuga', robin: 'petirrojo', castor: 'castor', luna: 'ajolote',
  coco: 'capibara', tito: 'mapache', brisa: 'pelicano', mimi: 'colibri',
};
const NPC_SPECIES = ['tortuga', 'castor', 'petirrojo', 'capibara', 'mapache', 'pelicano', 'colibri'];

const ICONS = new Set(('explore quests boxes bag outfits fly map home shop pearl star heart xp streak freeze check ' +
  'close back next plus minus edit trash lock unlock speaker mute music settings mail gift parent calendar clock ' +
  'camera hand info refresh sparkle search play pause hint flag pin save eye swap undo hogar estudio lectura ' +
  'cuerpo familia creatividad habito otro ingles mate espanol ciencias shirt hat sofa shell bug fish fruit ' +
  'flower seed boxSmall boxMedium boxBig coupon balloon lighthouse book pencil bed broom tooth plate paw sun ' +
  'moon cloud rain snow trophy medal crown key bell note dice puzzle water tree pet shower clothes trashbin dish ' +
  'backpack ball bike paint piano pray hug sleep apple glass tv phone').split(' '));

const C = CATALOGS;
const outfits = C.itemList.filter(i => i.kind === 'outfit');
const finds = C.itemList.filter(i => i.kind === 'find');
const outfitModel = new Map(OUTFIT_MODELS.map(m => [m.id, m]));
const findModel = new Map(FIND_MODELS.map(m => [m.id, m]));
const miscModel = new Map(MISC_MODELS.map(m => [m.id, m]));
const islandIds = new Set(C.islands.map(i => i.id));
const openIslands = new Set(C.islands.filter(i => !i.soon).map(i => i.id));
const npcIds = new Set(C.npcList.map(n => n.id));

const special = new Set<string>([
  ...C.starterOutfit, ...C.teamPieces, ...C.fiestaPieces, C.reyesCrown,
  ...Object.values(C.friendGifts).flatMap(g => [g.piece1, g.piece2]),
]);

const HEX = /^#[0-9A-F]{6}$/i;
function isSoftHex(h: string): boolean {
  if (!HEX.test(h)) return false;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  return !(r === g && g === b); // never pure black, white or grey
}

const MMDD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
function validSeason(s: { from: string; to: string } | undefined): boolean {
  if (!s) return true;
  return MMDD.test(s.from) && MMDD.test(s.to);
}

const inBand = (n: number | undefined, [lo, hi]: [number, number]) => n !== undefined && n >= lo && n <= hi;

describe('items', () => {
  it('ids are unique and the record matches the list', () => {
    const ids = C.itemList.map(i => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(C.items).sort()).toEqual([...ids].sort());
    for (const [id, item] of Object.entries(C.items)) expect(item.id).toBe(id);
  });

  it('every item has a Spanish name, a valid rarity, sources and a valid season', () => {
    for (const i of C.itemList) {
      expect(i.name.trim().length, i.id).toBeGreaterThan(0);
      expect([1, 2, 3, 4], i.id).toContain(i.rarity);
      expect(i.sources.length, i.id).toBeGreaterThan(0);
      expect(validSeason(i.season), i.id).toBe(true);
    }
  });

  it('colours are soft #RRGGBB hexes (never pure black, white or grey)', () => {
    for (const i of outfits) for (const h of i.outfit!.colors ?? []) expect(isSoftHex(h), `${i.id} ${h}`).toBe(true);
    for (const [id, cs] of Object.entries(ITEM_COLORS)) for (const h of cs) expect(isSoftHex(h), `${id} ${h}`).toBe(true);
    for (const n of C.npcList) {
      for (const h of [n.avatar.fur, n.avatar.belly, n.avatar.accent]) expect(isSoftHex(h), `${n.id} ${h}`).toBe(true);
    }
    for (const isl of C.islands) expect(isSoftHex(isl.accent), isl.id).toBe(true);
  });
});

describe('outfits', () => {
  it('has at least 150 pieces over all seven slots', () => {
    expect(outfits.length).toBeGreaterThanOrEqual(150);
    for (const slot of OUTFIT_SLOTS) expect(outfits.some(o => o.outfit!.slot === slot), slot).toBe(true);
  });

  it('every piece uses a kit model in its slot, with no more colours than the model has slots', () => {
    for (const o of outfits) {
      const m = outfitModel.get(o.outfit!.model);
      expect(m, `${o.id} model ${o.outfit!.model}`).toBeDefined();
      expect(o.outfit!.slot, o.id).toBe(m!.slot);
      const n = o.outfit!.colors?.length ?? 0;
      expect(n, o.id).toBeGreaterThan(0);
      expect(n, o.id).toBeLessThanOrEqual(m!.colors.length);
    }
  });

  it('uses every outfit model at least once', () => {
    const used = new Set(outfits.map(o => o.outfit!.model));
    expect(OUTFIT_MODELS.filter(m => !used.has(m.id)).map(m => m.id)).toEqual([]);
  });

  it('two pieces never look identical (same model and colours)', () => {
    const seen = new Map<string, string>();
    for (const o of outfits) {
      const key = `${o.outfit!.model}|${(o.outfit!.colors ?? []).join(',').toUpperCase()}`;
      expect(seen.get(key), `${o.id} looks like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, o.id);
    }
  });

  it('outfits cannot be sold', () => {
    for (const o of outfits) expect(o.sell, o.id).toBeUndefined();
  });

  it('prices sit inside the rarity band; Legendario is never sold', () => {
    for (const o of outfits) {
      if (o.rarity === 4) {
        expect(o.price, o.id).toBeUndefined();
        expect(o.sources, o.id).not.toContain('shop');
        continue;
      }
      if (o.price !== undefined) expect(inBand(o.price, OUTFIT_PRICE[o.rarity as 1 | 2 | 3]), `${o.id} ${o.price}`).toBe(true);
    }
  });

  it('a piece is in the boutique exactly when it has a price and a shop tier', () => {
    for (const o of outfits) {
      const inShop = o.sources.includes('shop');
      expect(o.price !== undefined, o.id).toBe(inShop);
      if (inShop) expect(SHOP_TIERS, o.id).toContain(o.minLevel);
    }
  });

  it('box pool holds at least 95 pieces of every rarity; Legendario only comes from boxes', () => {
    const box = boxPool();
    expect(box.length).toBeGreaterThanOrEqual(95);
    for (const r of [1, 2, 3, 4] as Rarity[]) expect(box.filter(o => o.rarity === r).length, `rarity ${r}`).toBeGreaterThan(4);
    for (const o of outfits.filter(o => o.rarity === 4)) expect(o.sources, o.id).toEqual(['box']);
    // Enough Común/Especial so a 21-day break (55–65 pieces, mostly low rarity) never runs dry of new ones.
    expect(box.filter(o => o.rarity <= 2).length).toBeGreaterThanOrEqual(65);
  });

  it('boutique pool holds at least 45 pieces over all shop tiers, enough to fill a day at level 1', () => {
    const shop = shopPool();
    expect(shop.length).toBeGreaterThanOrEqual(45);
    for (const t of SHOP_TIERS) expect(shop.some(o => o.minLevel === t), `tier ${t}`).toBe(true);
    expect(shop.filter(o => o.minLevel === 1).length).toBeGreaterThanOrEqual(8);
  });

  it('pool pieces are never seasonal and never special', () => {
    for (const o of [...boxPool(), ...shopPool()]) {
      expect(special.has(o.id), o.id).toBe(false);
      expect(o.season, o.id).toBeUndefined();
    }
  });
});

describe('special pieces', () => {
  it('starter: three Común pieces in different slots, owned from the start, never sold or boxed', () => {
    expect(C.starterOutfit).toHaveLength(3);
    const defs = C.starterOutfit.map(id => itemDef(id)!);
    expect(new Set(defs.map(d => d.outfit!.slot)).size).toBe(3);
    for (const d of defs) {
      expect(d.kind).toBe('outfit');
      expect(d.rarity).toBe(1);
      expect(d.price).toBeUndefined();
      expect(d.sources).toEqual(['starter']);
    }
  });

  it('team "Guardianes del Faro": four pieces, a collection, only from team milestones', () => {
    expect(C.teamPieces).toHaveLength(4);
    const col = C.collections.find(c => c.id === 'col_team')!;
    expect(col.name).toBe('Guardianes del Faro');
    expect(col.pieces).toEqual(C.teamPieces);
    for (const id of C.teamPieces) expect(itemDef(id)!.sources).toEqual(['event']);
  });

  it('fiesta: four piñata pieces in the fiesta season, a collection, plus the Reyes crown', () => {
    expect(C.fiestaPieces).toHaveLength(4);
    const col = collectionOfItem(C.fiestaPieces[0]!)!;
    expect(col.pieces).toEqual(C.fiestaPieces);
    for (const id of C.fiestaPieces) {
      const d = itemDef(id)!;
      expect(d.season).toEqual(FIESTA);
      expect(d.sources).toEqual(['event']);
    }
    const crown = itemDef(C.reyesCrown)!;
    expect(crown.outfit!.slot).toBe('head');
    expect(crown.sources).toEqual(['event']);
    expect(C.fiestaPieces).not.toContain(C.reyesCrown);
  });

  it('every friend has two own pieces, different from each other, only from friendship', () => {
    for (const n of C.npcList) {
      const g = C.friendGifts[n.id];
      expect(g, n.id).toBeDefined();
      expect(g!.piece1).not.toBe(g!.piece2);
      for (const id of [g!.piece1, g!.piece2]) {
        const d = itemDef(id);
        expect(d?.kind, id).toBe('outfit');
        expect(d!.sources, id).toEqual(['friend']);
        expect(d!.rarity, id).toBeLessThan(4);
      }
    }
    expect(Object.keys(C.friendGifts).sort()).toEqual([...npcIds].sort());
  });
});

describe('collections', () => {
  it('at least 22 collections with unique ids and names', () => {
    expect(C.collections.length).toBeGreaterThanOrEqual(22);
    expect(new Set(C.collections.map(c => c.id)).size).toBe(C.collections.length);
    expect(new Set(C.collections.map(c => c.name)).size).toBe(C.collections.length);
  });

  it('each holds exactly 4 existing outfit pieces in different slots, tagged with the collection', () => {
    for (const c of C.collections) {
      expect(c.pieces, c.id).toHaveLength(4);
      const defs = c.pieces.map(id => itemDef(id));
      for (const d of defs) {
        expect(d?.kind, c.id).toBe('outfit');
        expect(d!.outfit!.collection, d!.id).toBe(c.id);
      }
      expect(new Set(defs.map(d => d!.outfit!.slot)).size, c.id).toBe(4);
      expect((c.bonus.pearls ?? 0) + (c.bonus.xp ?? 0), c.id).toBeGreaterThan(0);
      expect(c.bonus.stars, c.id).toBeUndefined(); // stars only come from real-life effort
    }
  });

  it('a piece belongs to at most one collection and every tagged piece is listed', () => {
    const all = C.collections.flatMap(c => c.pieces);
    expect(new Set(all).size).toBe(all.length);
    for (const o of outfits) {
      if (o.outfit!.collection) expect(collectionOfItem(o.id)?.id, o.id).toBe(o.outfit!.collection);
    }
  });

  it('has a themed collection for coral and for bosque', () => {
    expect(C.collections.some(c => c.theme === 'island:coral')).toBe(true);
    expect(C.collections.some(c => c.theme === 'island:bosque')).toBe(true);
  });

  it('regular collections can actually be completed from boxes', () => {
    for (const c of C.collections.filter(c => c.id !== 'col_team' && c.id !== 'col_fiesta')) {
      for (const id of c.pieces) expect(itemDef(id)!.sources, `${c.id} ${id}`).toContain('box');
    }
  });
});

describe('finds and other things', () => {
  it('at least 48 finds; each uses a find model with its tag, an English word and its sell price', () => {
    expect(finds.length).toBeGreaterThanOrEqual(48);
    for (const f of finds) {
      const m = findModel.get(f.find!.model);
      expect(m, f.id).toBeDefined();
      expect(f.find!.tag, f.id).toBe(m!.tag);
      expect(f.find!.english?.trim().length, f.id).toBeGreaterThan(0);
      expect(f.sell, f.id).toBe(FIND_SELL[f.rarity]);
      expect(f.price, f.id).toBeUndefined();
    }
  });

  it('finds appear on existing, open islands; coral and bosque each have exclusives', () => {
    for (const f of finds) {
      expect(f.find!.islands.length, f.id).toBeGreaterThan(0);
      for (const isl of f.find!.islands) expect(openIslands.has(isl), `${f.id} ${isl}`).toBe(true);
    }
    for (const isl of ['shimu', 'coral', 'bosque']) {
      const only = finds.filter(f => f.find!.islands.length === 1 && f.find!.islands[0] === isl);
      expect(only.length, isl).toBeGreaterThanOrEqual(4);
    }
  });

  it('colour variants only colour models that have colour slots, within their count', () => {
    for (const [id, cs] of Object.entries(ITEM_COLORS)) {
      const model = itemModel(id)!;
      const m = findModel.get(model) ?? miscModel.get(model);
      expect(m, id).toBeDefined();
      expect(cs.length, id).toBeGreaterThan(0);
      expect(cs.length, id).toBeLessThanOrEqual(m!.colors.length);
    }
    // Variants of one find model must differ in colour.
    const seen = new Set<string>();
    for (const f of finds) {
      const key = `${f.find!.model}|${itemColors(f.id).join(',')}`;
      expect(seen.has(key), f.id).toBe(false);
      seen.add(key);
    }
  });

  it('non-outfit, non-find items use misc models from the kit', () => {
    for (const i of C.itemList.filter(i => i.kind !== 'outfit' && i.kind !== 'find')) {
      expect(miscModel.has(i.model ?? ''), `${i.id} ${i.model}`).toBe(true);
    }
  });

  it('seeds grow garden produce with the design days and prices', () => {
    const seeds = C.itemList.filter(i => i.kind === 'seed');
    expect(seeds.length).toBeGreaterThanOrEqual(PRODUCE_FOR_GARDEN.length);
    const produced = new Set<string>();
    for (const s of seeds) {
      const grows = itemDef(s.seed!.grows);
      expect(grows?.kind, s.id).toBe('find');
      expect(PRODUCE_FOR_GARDEN, s.id).toContain(grows!.find!.model);
      expect(miscModel.has(s.seed!.model), s.id).toBe(true);
      expect(s.seed!.days, s.id).toBe(grows!.find!.tag === 'flor' ? 2 : 3);
      expect(inBand(s.price, SEED_PRICE), s.id).toBe(true);
      // A harvest of 2 must at least pay the seed back.
      expect(2 * grows!.sell!, s.id).toBeGreaterThanOrEqual(s.price!);
      produced.add(grows!.find!.model);
    }
    expect([...produced].sort()).toEqual([...PRODUCE_FOR_GARDEN].sort());
  });

  it('at least 8 treats priced within the band; the candy is a non-sold gift', () => {
    const treats = C.itemList.filter(i => i.kind === 'gift' && i.id !== C.candy);
    expect(treats.length).toBeGreaterThanOrEqual(8);
    for (const t of treats) expect(inBand(t.price, TREAT_PRICE), t.id).toBe(true);
    const candy = itemDef(C.candy)!;
    expect(candy.kind).toBe('gift');
    expect(candy.price).toBeUndefined();
  });

  it('tiendita sells only priced seeds and treats; tree treasures are treasure finds', () => {
    expect(C.tiendita.length).toBeGreaterThan(0);
    for (const id of C.tiendita) {
      const d = itemDef(id);
      expect(['seed', 'gift'], id).toContain(d?.kind);
      expect(d!.price, id).toBeDefined();
    }
    expect(C.tiendita).not.toContain(C.candy);
    expect(C.treeTreasures.length).toBeGreaterThan(0);
    for (const id of C.treeTreasures) {
      const d = itemDef(id)!;
      expect(d.find?.tag, id).toBe('tesoro');
      expect(d.find!.islands, id).toContain('shimu');
    }
  });

  it('stickers exist for the streak, the lighthouse and every friend', () => {
    const keys = ['streak14', 'faro', ...[...npcIds].map(n => `friend:${n}`)];
    expect(Object.keys(C.stickers).sort()).toEqual(keys.sort());
    for (const id of Object.values(C.stickers)) expect(itemDef(id)?.kind, id).toBe('sticker');
  });
});

describe('npcs', () => {
  it('the eight friends of the design live on shimu with their species and services', () => {
    for (const id of SHIMU_FRIENDS) {
      const n = C.npcs[id];
      expect(n, id).toBeDefined();
      expect(n!.island).toBe('shimu');
      expect(n!.avatar.species).toBe(FRIEND_SPECIES[id]);
    }
    expect(C.npcs.tito!.service).toBe('shop');
    expect(C.npcs.brisa!.service).toBe('balloon');
    expect(C.npcs.mimi!.service).toBe('mail');
    expect(C.npcs.coco!.service).toBe('cafe');
  });

  it('one more friend on coral and one on bosque, both of player species', () => {
    for (const isl of ['coral', 'bosque']) {
      const here = C.npcList.filter(n => n.island === isl);
      expect(here.length, isl).toBeGreaterThanOrEqual(1);
      for (const n of here) expect((SPECIES as readonly string[]).includes(n.avatar.species), n.id).toBe(true);
    }
  });

  it('npcs are consistent: ids, islands, species, loved items, outfit', () => {
    expect(Object.keys(C.npcs).sort()).toEqual(C.npcList.map(n => n.id).sort());
    for (const n of C.npcList) {
      expect(islandIds.has(n.island), n.id).toBe(true);
      expect([...SPECIES, ...NPC_SPECIES], n.id).toContain(n.avatar.species);
      expect(n.voice.length, n.id).toBeGreaterThan(10);
      expect(n.loves.length, n.id).toBeGreaterThanOrEqual(2);
      for (const id of n.loves) expect(['gift', 'find'], `${n.id} loves ${id}`).toContain(itemDef(id)?.kind);
      for (const [slot, id] of Object.entries(n.outfit ?? {})) expect(itemDef(id!)?.outfit?.slot, `${n.id} ${id}`).toBe(slot);
    }
  });

  it('every friend has complete dialogue with short bubbles', () => {
    expect(Object.keys(C.dialogue).sort()).toEqual([...npcIds].sort());
    for (const n of C.npcList) {
      const d = C.dialogue[n.id]!;
      expect(d.first.length, n.id).toBeGreaterThanOrEqual(2);
      expect(d.first.length, n.id).toBeLessThanOrEqual(4);
      expect(d.daily.length, n.id).toBeGreaterThanOrEqual(10);
      for (const set of d.daily) expect(set.length, n.id).toBeGreaterThanOrEqual(1);
      for (const set of d.daily) expect(set.length, n.id).toBeLessThanOrEqual(3);
      expect(Object.keys(d.levels).map(Number).sort(), n.id).toEqual([1, 2, 3, 4, 5]);
      for (const lv of [1, 2, 3, 4, 5]) expect(d.levels[lv]!.length, `${n.id} L${lv}`).toBeGreaterThan(0);
      expect(d.giftLoved.length, n.id).toBeGreaterThanOrEqual(3);
      expect(d.giftLiked.length, n.id).toBeGreaterThanOrEqual(3);
      expect(d.thanks.length, n.id).toBeGreaterThanOrEqual(3);
      expect(d.cheerTodo.length, n.id).toBeGreaterThanOrEqual(4);
      expect(d.cheerDone.length, n.id).toBeGreaterThanOrEqual(4);
      expect(d.fiesta?.length ?? 0, n.id).toBeGreaterThanOrEqual(5);
    }
  });

  it('every bubble is non-empty, at most 90 characters, and never mentions study yet', () => {
    for (const [id, d] of Object.entries(C.dialogue)) {
      const bubbles = [
        ...d.first, ...d.daily.flat(), ...Object.values(d.levels).flat(), ...d.giftLoved, ...d.giftLiked,
        ...d.thanks, ...d.cheerTodo, ...d.cheerDone, ...(d.fiesta ?? []).flat(),
      ];
      for (const b of bubbles) {
        expect(b.trim().length, `${id}: ${b}`).toBeGreaterThan(0);
        expect([...b].length, `${id}: ${b}`).toBeLessThanOrEqual(90);
        expect(/(?<![a-zñáéíóú])(lecci[oó]n|sesi[oó]n|estudi|examen)/i.test(b), `${id}: ${b}`).toBe(false);
      }
    }
  });

  it('Miss Robin speaks some English in her daily chats', () => {
    const daily = C.dialogue.robin!.daily.flat().join(' ');
    for (const w of ['Hello', 'Good morning', 'Thank you']) expect(daily.includes(w) || C.dialogue.robin!.first.join(' ').includes(w), w).toBe(true);
  });
});

describe('islands', () => {
  it('match the design: ids, star prices, soon flags', () => {
    expect(C.islands.map(i => i.id)).toEqual(Object.keys(ISLAND_STARS));
    for (const i of C.islands) {
      expect(i.stars, i.id).toBe(ISLAND_STARS[i.id]);
      expect(!!i.soon, i.id).toBe(SOON.includes(i.id));
      expect(i.name.length, i.id).toBeGreaterThan(0);
      expect(i.tagline.length, i.id).toBeGreaterThan(0);
      expect(validSeason(i.season), i.id).toBe(true);
    }
  });
});

describe('island quest templates', () => {
  const Q = C.questTemplates;

  it('at least 34 with unique ids, short Spanish titles and known icons', () => {
    expect(Q.length).toBeGreaterThanOrEqual(34);
    expect(new Set(Q.map(q => q.id)).size).toBe(Q.length);
    for (const q of Q) {
      expect([...q.title].length, q.title).toBeLessThanOrEqual(34);
      if (q.subtitle) expect([...q.subtitle].length, q.id).toBeLessThanOrEqual(60);
      expect(ICONS.has(q.icon), `${q.id} icon ${q.icon}`).toBe(true);
      expect(validSeason(q.season), q.id).toBe(true);
      if (q.minLevel !== undefined) expect(q.minLevel, q.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('cover every goal type, mostly on shimu, some on coral and bosque, some seasonal', () => {
    const types = new Set(Q.map(q => q.goal.type));
    for (const t of ['collect', 'deliver', 'talk', 'water', 'shake', 'visit', 'emote', 'wear']) expect(types.has(t as never), t).toBe(true);
    const by = (isl: string) => Q.filter(q => q.island === isl).length;
    expect(by('shimu')).toBeGreaterThan(Q.length / 2);
    expect(by('coral')).toBeGreaterThanOrEqual(3);
    expect(by('bosque')).toBeGreaterThanOrEqual(3);
    expect(Q.filter(q => q.season).length).toBeGreaterThanOrEqual(3);
  });

  it('enough non-seasonal templates on shimu alone so a new profile never repeats yesterday', () => {
    const base = Q.filter(q => q.island === 'shimu' && !q.season && !q.minLevel);
    expect(base.length).toBeGreaterThanOrEqual(6);
  });

  it('reference existing islands, npcs, items, find tags and spots', () => {
    for (const q of Q) {
      expect(openIslands.has(q.island), `${q.id} island`).toBe(true);
      if (q.npc) {
        expect(npcIds.has(q.npc), `${q.id} npc`).toBe(true);
      }
      const g = q.goal;
      switch (g.type) {
        case 'collect': {
          expect(g.count, q.id).toBeGreaterThan(0);
          const here = finds.filter(f => f.find!.tag === g.tag && f.find!.islands.includes(q.island));
          expect(here.length, `${q.id}: ${g.tag} on ${q.island}`).toBeGreaterThan(0);
          break;
        }
        case 'deliver': {
          const item = itemDef(g.item);
          expect(item, `${q.id} item`).toBeDefined();
          expect(npcIds.has(g.npc), `${q.id} npc`).toBe(true);
          expect(C.npcs[g.npc]!.island === q.island || q.island === 'shimu', `${q.id} npc lives elsewhere`).toBe(true);
          // The item can be found on an unlocked island or bought at the Tiendita.
          const obtainable = C.tiendita.includes(g.item) || (item!.find?.islands ?? []).some(i => openIslands.has(i));
          expect(obtainable, `${q.id} item obtainable`).toBe(true);
          if (q.npc) expect(q.npc, q.id).toBe(g.npc);
          break;
        }
        case 'talk':
          expect(g.npcs.length, q.id).toBeGreaterThan(0);
          for (const n of g.npcs) {
            expect(npcIds.has(n), `${q.id} ${n}`).toBe(true);
            expect(C.npcs[n]!.island, `${q.id} ${n}`).toBe(q.island);
          }
          break;
        case 'emote':
          expect(npcIds.has(g.npc), q.id).toBe(true);
          expect(C.npcs[g.npc]!.island, q.id).toBe(q.island);
          if (q.npc) expect(q.npc, q.id).toBe(g.npc);
          break;
        case 'visit':
          expect(q.island, q.id).toBe('shimu');
          expect(SHIMU_SPOTS as readonly string[], q.id).toContain(g.spot);
          break;
        case 'water':
          expect(g.count, q.id).toBeGreaterThan(0);
          expect(g.count, q.id).toBeLessThanOrEqual(6); // six plots
          expect(q.island, q.id).toBe('shimu');
          break;
        case 'shake':
          expect(g.count, q.id).toBeGreaterThan(0);
          expect(g.count, q.id).toBeLessThanOrEqual(5); // five orchard trees
          break;
        case 'wear':
          if (g.slot) expect(OUTFIT_SLOTS, q.id).toContain(g.slot);
          break;
      }
    }
  });

  it('seasonal deliveries ask for items that are on sale in that same season', () => {
    for (const q of Q.filter(q => q.goal.type === 'deliver')) {
      const g = q.goal as { item: string };
      const item = itemDef(g.item)!;
      if (item.season) expect(q.season, `${q.id} needs a season for ${item.id}`).toEqual(item.season);
    }
  });
});

describe('parent defaults', () => {
  it('"Vacaciones" comes first and matches the design', () => {
    const v = C.routines[0]!;
    expect(v.name).toBe('Vacaciones');
    expect(v.tasks.map(t => [t.title, t.effort, t.timeOfDay])).toEqual([
      ['Tender la cama', 1, 'manana'],
      ['Lavarme los dientes', 1, 'manana'],
      ['Leer 20 minutos', 2, 'tarde'],
      ['Recoger mi cuarto', 2, 'tarde'],
      ['Ayudar a poner la mesa', 1, 'tarde'],
      ['Lavarme los dientes', 1, 'noche'],
    ]);
    for (const t of v.tasks) expect(t.schedule).toEqual({ kind: 'daily' });
  });

  it('at least five routines and 36 suggestions covering every category, with valid fields', () => {
    expect(C.routines.length).toBeGreaterThanOrEqual(5);
    expect(new Set(C.routines.map(r => r.id)).size).toBe(C.routines.length);
    expect(C.taskSuggestions.length).toBeGreaterThanOrEqual(36);
    const cats = new Set(C.taskSuggestions.map(t => t.category));
    for (const c of ['hogar', 'estudio', 'lectura', 'cuerpo', 'familia', 'creatividad', 'habito', 'otro']) {
      expect(cats.has(c as never), c).toBe(true);
    }
    for (const t of [...C.routines.flatMap(r => r.tasks), ...C.taskSuggestions]) {
      expect([1, 2, 3], t.title).toContain(t.effort);
      expect(ICONS.has(t.icon), `${t.title} icon ${t.icon}`).toBe(true);
      expect(t.title.length, t.title).toBeLessThanOrEqual(40);
      if (t.schedule.kind === 'weekly') {
        expect(t.schedule.weekdays.length, t.title).toBeGreaterThan(0);
        for (const d of t.schedule.weekdays) expect(d >= 0 && d <= 6, t.title).toBe(true);
      }
    }
  });

  it('suggested Premios match the design', () => {
    expect(C.coupons.map(c => [c.title, c.price, c.weeklyLimit])).toEqual([
      ['30 minutos de videojuego', 200, 2],
      ['Elegir la película', 150, 2],
      ['Postre especial', 120, 2],
      ['Dormir 30 minutos más tarde', 180, 2],
      ['Salida al parque', 250, 2],
      ['Elegir la cena', 200, 2],
    ]);
    for (const c of C.coupons) expect(ICONS.has(c.icon), c.title).toBe(true);
  });
});

describe('helpers', () => {
  it('look things up', () => {
    expect(rarityName(1)).toBe('Común');
    expect(rarityName(4)).toBe('Legendario');
    const piece = C.collections[0]!.pieces[0]!;
    expect(collectionOfItem(piece)?.id).toBe(C.collections[0]!.id);
    expect(collectionOfItem(C.starterOutfit[0]!)).toBeUndefined();
    expect(itemDef('nope')).toBeUndefined();
    const anyOutfit: ItemDef = outfits[0]!;
    expect(itemModel(anyOutfit.id)).toBe(anyOutfit.outfit!.model);
    expect(itemColors(anyOutfit.id)).toEqual(anyOutfit.outfit!.colors);
  });
});
