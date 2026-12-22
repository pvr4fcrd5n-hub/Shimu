/** Puesto de Aguas Frescas, its words: every order, mistake and question reads as one says it, in both languages. */
import { describe, expect, it } from 'vitest';
import { FLAVORS, GLASSES, RECIPE_IDS, STAND, aguaLevel, aguaRound, emptyDrink, missing, pourInto, priceLines, type Drink, type Miss, type Order } from '../../src/core/aguas';
import type { NpcId, ProfileStage } from '../../src/core/types';
import { createRng } from '../../src/core/util/rng';
import { CATALOGS } from '../../src/data';
import * as W from '../../src/data/aguas';

const order = (o: Partial<Order>): Order => ({ ...emptyDrink(), parts: 4, pours: [{ flavor: 'mango', marks: 4 }], ...o });
const two: Order = order({ pours: [{ flavor: 'sandia', marks: 1 }, { flavor: 'limon', marks: 3 }], ice: 1, slices: 2, straw: true });
/** Nothing half made, no "1 hielos", nothing said about who plays. */
const BAD = /undefined|NaN|null|\[object|~|  | [,.?!]|\b(1|un|una) (hielos|rodajas|pesos|vasos)\b|(?<!-)\bone (ice cubes|fruit slices|pesos)\b|\b[02-9] (hielo|rodaja|peso)\b|\b(two|three|four|five) (ice cube|fruit slice)\b|\.\.|,,/;
const GENDER = /\b(listo|lista|amigo|amiga|amiguito|amiguita|campeón|campeona|niño|niña|solo|sola|bienvenido|bienvenida|experto|experta|maestro|maestra|contento contigo|orgulloso|orgullosa)\b/i;

describe('the words of the drinks stand', () => {
  it('there are words for every water, recipe, piece, glass and level', () => {
    for (const f of FLAVORS) { expect(W.AGUA_FLAVORS[f].es && W.AGUA_FLAVORS[f].en, f).toBeTruthy(); expect(W.AGUA_FLAVORS[f].color).toMatch(/^#[0-9A-F]{6}$/i); expect(W.AGUA_FLAVORS[f].light).toMatch(/^#[0-9A-F]{6}$/i); }
    for (const id of RECIPE_IDS) for (const t of Object.values(W.AGUA_RECIPES[id])) expect(t.length, id).toBeGreaterThan(3);
    for (const id of STAND) expect(W.AGUA_STAND[id].name && W.AGUA_STAND[id].line, id).toBeTruthy();
    for (const id of GLASSES) expect(W.AGUA_GLASSES[id], id).toBeTruthy();
    for (const s of ['peque', 'grande'] as const) expect(new Set(W.AGUA_LEVELS[s]).size).toBeGreaterThanOrEqual(9);
    // everybody who can stand in the line says thanks
    for (const n of Object.keys(CATALOGS.npcs) as NpcId[]) if (n !== W.AGUAS_HOST && n !== 'lumi' && n !== 'bruma') expect(W.AGUA_THANKS[n], n).toHaveLength(2);
  });

  it('an order, as the card shows it and as it is read', () => {
    expect(W.orderEs(two, 'fraction', true, 0)).toEqual({ text: '¡Hola! Quiero ¼ de sandía abajo y ¾ de limón arriba, con 1 hielo, 2 rodajas y popote, por favor.', say: '¡Hola! Quiero un cuarto de sandía abajo y tres cuartos de limón arriba, con 1 hielo, 2 rodajas y popote, por favor.' });
    expect(W.orderEs(order({ parts: 2, pours: [{ flavor: 'uva', marks: 1 }, { flavor: 'pina', marks: 1 }] }), 'words', true, 2).text).toBe('¿Me das mitad de uva abajo y mitad de piña arriba, sin hielo?');
    expect(W.orderEs(order({ parts: 2, pours: [{ flavor: 'mora', marks: 1 }] }), 'words', false, 1).text).toBe('Se me antoja medio vaso de mora azul.');
    expect(W.orderEs(order({}), 'words', false, 3).text).toBe('Hoy quiero un vaso lleno de mango.');
    expect(W.orderEs(two, 'decimal', false, 4)).toMatchObject({ text: 'Para mí, 0.25 de sandía abajo y 0.75 de limón arriba, con 1 hielo, 2 rodajas y popote, por favor.', say: expect.stringContaining('cero punto setenta y cinco de limón') });
    expect(W.orderEn(two, true, 0)).toBe('Hello! Can I have one quarter watermelon at the bottom and three quarters lime on top, with one ice cube, two fruit slices and a straw, please?');
    expect(W.orderEn(order({ parts: 2, pours: [{ flavor: 'coco', marks: 1 }], ice: 3 }), true, 1)).toBe('I would like half a glass of coconut water, with three ice cubes, please.');
  });

  it('a mistake is told with the word that was not understood', () => {
    const say = (d: Partial<Drink>, lang: 'es' | 'en', o = two): string => { const { ice, slices, straw, umbrella, pours } = o; return W.missText(missing(o, { pours, ice, slices, straw, umbrella, ...d })!, o, 'fraction', lang).text; };
    expect(say({ ice: 0 }, 'es')).toBe('Pedí 1 hielo. No trae hielo.');
    expect(say({ ice: 4 }, 'en')).toBe('«One ice cube» es 1 hielo. Aquí hay 4.');
    expect(say({ pours: [{ flavor: 'uva', marks: 4 }] }, 'en')).toBe('Aquí hay agua de uva, y yo no pedí esa.');
    expect(say({ pours: [{ flavor: 'limon', marks: 4 }] }, 'en')).toBe('Pedí «Watermelon»: es agua de sandía.');
    expect(say({ pours: [...two.pours].reverse() }, 'es')).toBe('Van en otro orden: sandía abajo y limón arriba.');
    expect(say({ pours: [...two.pours].reverse() }, 'en')).toBe('«At the bottom» es abajo y «On top» es arriba: sandía abajo y limón arriba.');
    expect(say({ pours: [{ flavor: 'sandia', marks: 2 }, { flavor: 'limon', marks: 2 }] }, 'es')).toBe('De sandía quiero ¼. Aquí hay ½.');
    expect(say({ straw: false }, 'en')).toBe('«A straw» es un popote. ¿Me pones uno?');
  });

  it('nothing half made in thousands of orders, mistakes and questions', () => {
    const seen = new Set<string>();
    const ok = (t: string, why: string): void => { if (seen.has(t)) return; seen.add(t); if (BAD.test(t) || GENDER.test(t) || !t.trim()) throw new Error(`${why}: "${t}"`); };
    for (const stage of ['peque', 'grande'] as ProfileStage[]) for (let level = 1; level <= 10; level++) for (let seed = 1; seed <= 60; seed++) {
      const L = aguaLevel(stage, level), r = aguaRound(stage, level, ['tula', 'robin', 'castor', 'luna'], createRng(seed * 13 + level)), ice = L.ice[1] > 0;
      r.tickets.forEach((t, i) => {
        const o = t.order, why = `${stage} ${level} #${seed}`, n = seed + i, es = W.orderEs(o, r.tell, ice, n), words = W.orderWords(o, r.tell, ice);
        for (const x of [es.text, es.say, W.orderEn(o, ice, n), ...words.flatMap(w => [w.en, w.es])]) ok(x, why);
        // each English piece is really a piece of what was heard
        for (const w of words) if (!W.orderEn(o, ice, n).includes(w.en)) throw new Error(`${why}: "${w.en}" is not in the order`);
        // all that can go wrong with this glass
        const full: Drink = { pours: o.pours, ice: o.ice, slices: o.slices, straw: o.straw, umbrella: o.umbrella }, first = o.pours[0]!.flavor, wrong: Drink[] = [
          emptyDrink(), { ...full, pours: [...o.pours].reverse() }, pourInto(full, r.jars.find(j => !o.pours.some(p => p.flavor === j))!), { ...full, pours: [{ flavor: first, marks: o.pours[0]!.marks === 1 ? 2 : 1 }, ...o.pours.slice(1)] },
          ...[0, 1, 2, 3, 4, 5].map(k => ({ ...full, ice: k })), ...[0, 1, 2, 3].map(k => ({ ...full, slices: k })), { ...full, straw: !o.straw }, { ...full, umbrella: !o.umbrella },
        ];
        for (const m of wrong.map(d => missing(o, d)).filter((x): x is Miss => !!x)) for (const lang of ['es', 'en'] as const) { const s = W.missText(m, o, r.tell, lang); ok(s.text, why); ok(s.say, why); }
        const b = t.bill, q = W.billAsk(b);
        for (const x of [q.text, q.say, ...b.options.map(k => W.optionText(b, k))]) ok(x, why);
        if (!['none', 'take'].includes(b.kind)) ok(W.billHow(b, priceLines(o, r.cost)), why);
        if (b.build) for (const has of [0, b.build.target + 1]) ok(W.buildMiss(b, has), why);
      });
    }
    expect(seen.size).toBeGreaterThan(3000);
  });

  it('money, shown and said', () => {
    expect([12, 12.5, 0.5].map(W.pesos)).toEqual(['$12', '$12.50', '$0.50']);
    expect([1, 12, 12.5, 1.5, 0.5].map(W.pesosSay)).toEqual(['1 peso', '12 pesos', '12 pesos con 50 centavos', '1 peso con 50 centavos', '50 centavos']);
  });

  it('what is said is short, warm, never about being a boy or a girl, and listed once to be recorded', () => {
    const all = W.AGUA_LINES.map(l => `${l.who}: ${l.text}`);
    expect(new Set(all).size).toBe(all.length);
    for (const l of W.AGUA_LINES) { expect(CATALOGS.npcs[l.who], l.who).toBeTruthy(); expect(l.text.length, l.text).toBeLessThanOrEqual(70); expect(`${l.text}`, l.text).not.toMatch(BAD); expect(l.text).not.toMatch(GENDER); }
    for (const t of [...Object.values(W.AGUA_RECIPES), ...Object.values(W.AGUA_STAND)].flatMap(x => Object.values(x)).concat(Object.values(W.AGUA_GLASSES), W.AGUA_THANKS_ANY)) { expect(t).not.toMatch(GENDER); expect(t.length, t).toBeLessThanOrEqual(60); }
  });
});
