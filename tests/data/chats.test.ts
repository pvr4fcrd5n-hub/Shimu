/** Pláticas en inglés (src/data/chats): what every chat must have so that it can be played, read and heard. docs/CHATS.md says why. */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChatDef, ChatLine, ChatTurn } from '../../src/data/schema';
import { CHATS } from '../../src/data/chats';
import { LESSON_THINGS } from '../../src/data/lessonThings';
import { NPCS } from '../../src/data/npcs';

/** `CHAT=robin-1` or `CHAT=-2` (all of a level): only those, while one is being written. */
const only = process.env.CHAT;
const list = CHATS.list.filter(c => !only || c.id === only || c.id.endsWith(only));

const MAX = { line: [60, 76, 92], option: [34, 42, 48], words: [10, 13, 15], tiles: [5, 6, 7] } as const;
const count = (s: string): number => (s.match(/[A-Za-z0-9'{}áéíóúñü]+/gi) ?? []).length;
const sentences = (s: string): string[] => s.split(/(?<=[.!?…])\s+/).filter(Boolean);
const lines = (c: ChatDef): [string, ChatLine][] => [
  ['hello', c.hello], ['bye', c.bye],
  ...c.turns.flatMap((t, i): [string, ChatLine][] => [[`${i + 1} ask`, t.ask], ...(t.kind === 'build' ? [[`${i + 1} back`, t.back] as [string, ChatLine]] : t.options.map((o, k): [string, ChatLine] => [`${i + 1} back ${k + 1}`, o.back]))]),
];
const goods = (t: ChatTurn): number => (t.kind === 'build' ? 1 : t.options.filter(o => o.ok).length);

describe('the chats in English', () => {
  it('have an id that says whose they are, and never the same one twice', () => {
    expect(new Set(CHATS.list.map(c => c.id)).size).toBe(CHATS.list.length);
    for (const c of CHATS.list) expect(c.id).toBe(`${c.npc}-${c.level}`);
    for (const c of CHATS.list) expect(NPCS[c.npc], c.id).toBeDefined();
    // the order in which they open: level by level
    expect(CHATS.list.map(c => c.level)).toEqual([...CHATS.list.map(c => c.level)].sort());
  });

  it('wait for lessons that exist', () => {
    const refs = new Set<string>();
    for (const id of ['ingles-inicio', 'ingles2-repaso', 'ingles2-nuevo']) {
      const file = `public/content/packs/${id}.json`;
      if (!existsSync(file)) throw new Error(file);
      const pack = JSON.parse(readFileSync(file, 'utf8')) as { units: { id: string; skills: { id: string; teach?: unknown[] }[] }[] };
      for (const u of pack.units) for (const k of u.skills) if (k.teach?.length) refs.add(`${id}/${u.id}/${k.id}`);
    }
    for (const c of CHATS.list) for (const n of c.needs) expect(refs.has(n), `${c.id}: ${n}`).toBe(true);
    const pack = { 1: 'ingles-inicio/', 2: 'ingles2-repaso/', 3: 'ingles2-nuevo/' } as const;
    for (const c of CHATS.list) if (c.id !== 'robin-1') expect(c.needs.some(n => n.startsWith(pack[c.level])), `${c.id} needs a lesson of its own level`).toBe(true);
  });

  for (const c of list) {
    it(`${c.id}: can be played`, () => {
      expect(c.title.length, c.title).toBeLessThanOrEqual(30);
      expect(c.turns).toHaveLength(5);
      const kinds = c.turns.map(t => t.kind);
      expect(new Set(kinds).size, 'three kinds of answer at least').toBeGreaterThanOrEqual(3);
      expect(kinds.filter(k => k === 'give' || k === 'do').length, 'something moves in 3D in two turns at least').toBeGreaterThanOrEqual(2);
      kinds.forEach((k, i) => { if (i > 1) expect(k === kinds[i - 1] && k === kinds[i - 2], 'never three of a kind in a row').toBe(false); });
      expect(c.turns.filter(t => t.kind !== 'build' && goods(t) === t.options.length).length, 'one turn at most where anything goes').toBeLessThanOrEqual(1);
      const where = new Set<number>();
      for (const [i, t] of c.turns.entries()) {
        const at = `${c.id} turn ${i + 1}`;
        if (t.kind === 'build') {
          expect(t.words.length, at).toBeGreaterThanOrEqual(3);
          expect(t.words.length, at).toBeLessThanOrEqual(MAX.tiles[c.level - 1]!);
          for (const w of t.words) expect(w, at).toMatch(/^(\{you\}|[A-Za-z0-9' ,]+)$/);
          for (const o of t.also ?? []) { expect([...o].sort(), at).toEqual([...t.words].sort()); expect(o, at).not.toEqual(t.words); }
          continue;
        }
        expect(t.options.length, at).toBeGreaterThanOrEqual(2);
        expect(t.options.length, at).toBeLessThanOrEqual(3);
        expect(goods(t), at).toBeGreaterThanOrEqual(1);
        const same = t.options.map(o => ('en' in o ? o.en.toLowerCase() : 'thing' in o ? JSON.stringify([o.thing.is, o.thing.n ?? 1, o.thing.color ?? '']) : o.act));
        expect(new Set(same).size, `${at}: two answers are the same`).toBe(same.length);
        if (goods(t) === 1) where.add(t.options.findIndex(o => o.ok));
        if (t.kind === 'give') for (const o of t.options) {
          const def = LESSON_THINGS[o.thing.is];
          expect(def, `${at}: there is no "${o.thing.is}"`).toBeDefined();
          expect(def!.body || def!.doing || def!.group, `${at}: "${o.thing.is}" can not go from hand to hand`).toBeFalsy();
        }
      }
      if (c.turns.filter(t => goods(t) === 1 && t.kind !== 'build').length > 2) expect(where.size, 'the good answer is not always in the same place').toBeGreaterThan(1);
    });

    it(`${c.id}: can be read and heard`, () => {
      const k = c.level - 1;
      const check = (at: string, en: string, es: string, max: number): void => {
        expect(en.length, `${at} is long (${en.length}): ${en}`).toBeLessThanOrEqual(max);
        for (const s of sentences(en)) expect(count(s), `${at}: a long sentence: ${s}`).toBeLessThanOrEqual(MAX.words[k]!);
        expect(en, `${at} (no digits, no signs of Spanish, no long dash)`).toMatch(/^[A-Za-z' ,.!?…":;{}-]+$/);
        expect(en, `${at} must end`).toMatch(/[.!?…]"?$/);
        expect(en.replace(/\{you\}/g, ''), at).not.toMatch(/[{}]/);
        expect(es.replace(/\{you\}/g, ''), at).not.toMatch(/[{}]/);
        expect(es.length, `${at}: the Spanish is long: ${es}`).toBeLessThanOrEqual(120);
        expect(es, `${at} must end: ${es}`).toMatch(/[.!?…]»?\.?$/);
        for (const [open, close] of [['¿', '?'], ['¡', '!'], ['«', '»']] as const) expect(es.split(open).length, `${at}: ${open}${close} in ${es}`).toBe(es.split(close).length);
        expect(en.includes('{you}') === es.includes('{you}') || !en.includes('{you}'), `${at}: the name is missing in ${es}`).toBe(true);
      };
      for (const [at, l] of lines(c)) check(`${c.id} ${at}`, l.en, l.es, MAX.line[k]!);
      for (const [i, t] of c.turns.entries()) {
        if (t.kind === 'say') for (const [n, o] of t.options.entries()) check(`${c.id} ${i + 1} option ${n + 1}`, o.en, o.es, MAX.option[k]!);
        if (t.kind === 'build') check(`${c.id} ${i + 1} words`, t.words.join(' ') + t.end, t.es, MAX.line[k]!);
      }
      // (a friend who does the same thing all the time is a puppet)
      const feels = lines(c).map(([, l]) => l.feel ?? 'talk');
      expect(new Set(feels).size, `${c.id}: four gestures at least`).toBeGreaterThanOrEqual(4);
    });
  }
});
