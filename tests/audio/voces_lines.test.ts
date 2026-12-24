/**
 * The list of lines to record (tools/voces/lines.ts) against what the screens really say: the id of a
 * recording is made from the exact text, so one letter of difference would leave the line without voice.
 */
import { describe, expect, it } from 'vitest';
import index from '../../public/content/index.json';
import { clipId } from '../../src/audio/clipId';
import { createLearning, speakOf } from '../../src/core/learning';
import type { ContentPack, SubjectId } from '../../src/core/types';
import { CATALOGS } from '../../src/data';
import { loadStory } from '../../src/data/stories';
import { BOOK_NAMES, familyCast, familyNames } from '../../src/data/stories/family';
import { plainText, storyText, textSegs, unnamedText } from '../../src/data/stories/read';
import { filmToday, welcomeLines } from '../../src/ui/spoken';
import recordings from '../../public/voces/index.json';
import { CHATS } from '../../src/data/chats';
import { rightOrders, sentence, unnamed } from '../../src/ui/screens/chat/deal';
import { asSaid, edgesByPauses } from '../../tools/voces/lib.mjs';
import { collectLines } from '../../tools/voces/lines';
import { allClues, clueText } from '../../src/data/maps';
import { RACE_LINES } from '../../src/data/race';
import { GEM_WORDS } from '../../src/data/gems';
import { GEODES_LINES } from '../../src/data/geodes';
import { englishNumber } from '../../src/core/geodes';
import { AGUA_FLAVORS, AGUA_LINES } from '../../src/data/aguas';
import { BEE_HOST, BEE_LEVELS, BEE_ROBIN, LETTER_SAY } from '../../src/data/beeWords';
import { GRAPE_MONTHS, GRAPES_HOST, GRAPES_SAY, SKY_NAMES, WISHES } from '../../src/data/grapes';
import { ROSCA_LINES } from '../../src/data/rosca';

const packs = Object.entries(import.meta.glob<ContentPack>('../../public/content/packs/*.json', { eager: true, import: 'default' }))
  .filter(([f]) => index.packs.some(p => f.endsWith(p.file))).map(([, p]) => p);
const { lines, named } = collectLines(packs);
const byId = new Map([...lines].reverse().map(l => [l.id, l])); // (the first with an id is the one)
const has = (lang: 'es' | 'en', text: string, who?: string) => byId.get(clipId(lang, text, who));
const recorded: Record<string, unknown> = recordings.clips;
// what a screen has in hand: this player and their family
const hero = { id: null, name: '', avatar: null, outfit: {} };
const names = familyNames(familyCast({ a: hero, b: hero, c: hero, bro: '', pa: '', ma: '', fox: '', boy: '' }), 'Zutana');

describe('the lines to record', () => {
  it('cuentos: a page and a question, as the library says them', async () => {
    const st = (await loadStory('farolito'))!;
    expect(has('es', plainText(st.pages[2].text, names))).toMatchObject({ group: 'cuentos', from: 'farolito:3', who: null });
    expect(has('es', storyText(st.quiz[0].ask, names))?.group).toBe('cuentos');
    expect(has('es', storyText(st.title, names))?.group).toBe('cuentos');
  });

  it('cine: a scene, and what the lobby says', async () => {
    const st = (await loadStory('film_gota'))!;
    expect(has('es', plainText(st.pages[0].text, names))).toMatchObject({ group: 'cine', from: 'film_gota:1' });
    expect(has('es', filmToday(st.title))?.group).toBe('cine');
  });

  it('palabras: a marked word and every find', async () => {
    const en = textSegs((await loadStory('farolito'))!.pages[0].text, names).find(s => s.en)!.en!;
    expect(has('en', en)?.group).toBe('palabras');
    for (const i of CATALOGS.itemList) if (i.find?.english) expect(has('en', i.find.english), i.id).toBeTruthy();
  });

  it('lecciones: one voice reads them all', () => {
    const heard = new Set<string>();
    for (const p of createLearning(packs).lib.packs()) for (const k of p.units.flatMap(u => u.skills)) for (const q of k.items ?? []) for (const s of speakOf({ prompt: q }, p)) {
      expect(has(s.lang, s.text), s.text).toMatchObject({ who: null });
      heard.add(`${p.subject} ${s.lang}`);
    }
    for (const subject of new Set(packs.map(p => p.subject))) expect(heard).toContain(`${subject} es`);
    expect(heard).toContain('ingles en');
  }, 20_000);

  it('amigos: with their own voice', () => {
    expect(has('es', CATALOGS.dialogue.tula.first[0], 'tula')).toMatchObject({ group: 'amigos', who: 'tula' });
    expect(has('es', CATALOGS.dialogue.tula.first[0])).toBeUndefined();
  });

  it('pláticas: what is asked, every answer, and the names left out as the chat leaves them out', () => {
    for (const c of CHATS.list) for (const t of [c.hello, c.bye, ...c.turns.map(t => t.ask)].map(l => l.en)) {
      const text = t.includes('{you}') ? unnamed(t) : t;
      expect(text && has('en', text, c.npc), t).toMatchObject({ who: c.npc, from: `platica:${c.id}` });
    }
    const mine = CHATS.list.flatMap(c => c.turns).flatMap(t => (t.kind === 'say' ? t.options.map(o => o.en) : t.kind === 'build' ? rightOrders(t).map(w => sentence(w, t.end)) : [])).filter(t => !t.includes('{you}'));
    for (const t of mine) expect(has('en', t, 'you'), t).toBeTruthy();
    for (const l of lines.filter(l => l.from.startsWith('platica'))) expect(recorded, l.text).toHaveProperty(l.id);
    // (only a name that is what the sentence says is left to the device)
    expect(named.filter(n => n.from.startsWith('platica') && !n.plain).map(n => n.text)).toEqual(['My name is {you}.']);
  });

  it('geodas: what Cuarzo says, the numbers in English and the gems', () => {
    for (const t of GEODES_LINES) expect(has('es', t, 'cuarzo'), t).toMatchObject({ group: 'amigos' });
    for (const n of [13, 47, 100]) expect(has('en', englishNumber(n)), `${n}`).toBeTruthy();
    for (const g of Object.values(GEM_WORDS)) { expect(has('en', g.en), g.en).toBeTruthy(); expect(has('es', g.es), g.es).toBeTruthy(); }
  });

  it('las doce uvas: Miss Robin asks and answers, the months in English are the narrator\'s', () => {
    const robin = { group: 'amigos', who: GRAPES_HOST };
    for (const m of GRAPE_MONTHS) {
      for (const t of [m.es, ...m.clues]) expect(has('es', t, GRAPES_HOST), t).toMatchObject(robin);
      for (const t of [m.en, m.clueEn]) expect(has('en', t), t).toBeTruthy();
    }
    for (const w of WISHES) expect(has('es', w.text, GRAPES_HOST), w.text).toMatchObject(robin);
    expect(has('es', GRAPES_SAY.howClues, GRAPES_HOST)).toMatchObject(robin);
    expect(has('en', GRAPES_SAY.midnightEn, GRAPES_HOST)).toMatchObject(robin);
    for (const n of Object.values(SKY_NAMES)) expect(has('en', n.en), n.en).toBeTruthy();
  });

  it('la Rosca de Reyes: Nana Coco and the friends in their own voices, toppings and parts in English', () => {
    for (const l of ROSCA_LINES) expect(has(l.lang, l.text, l.who ?? undefined), l.text).toBeTruthy();
  });

  it('aguas: Nana Coco and the friends in their own voices, the waters in English', () => {
    for (const l of AGUA_LINES) expect(has('es', l.text, l.who), l.text).toMatchObject({ group: 'amigos', who: l.who });
    for (const f of Object.values(AGUA_FLAVORS)) expect(has('en', f.en), f.en).toBeTruthy();
  });

  it('la abejita: the words of the ten jars, the letters and Abecé are the narrator\'s, Miss Robin cheers in her own voice', () => {
    const narrator = { group: 'palabras', who: null };
    for (const l of BEE_LEVELS) for (const w of l.words) expect(has('en', w.w), w.w).toMatchObject(narrator);
    expect(Object.keys(LETTER_SAY).join('')).toBe('abcdefghijklmnopqrstuvwxyz');
    for (const t of [...Object.values(LETTER_SAY), 'A, B, C… A bee, see?', 'Buzz! You did it!']) expect(has('en', t), t).toMatchObject(narrator);
    for (const t of Object.values(BEE_ROBIN)) expect(has('en', t, BEE_HOST), t).toMatchObject({ group: 'amigos', who: 'robin' });
  });

  it('never a name: only the line without it, when it can be said', async () => {
    const hello = welcomeLines('Zutana')[0];
    expect(has('es', hello.text, 'lumi')).toBeUndefined();
    expect(has('es', hello.plain!, 'lumi')?.group).toBe('amigos');
    const eres = (await loadStory('carta'))!.pages[7].text;
    expect(unnamedText(eres)).toMatch(/¡Eres tú!$/);
    expect(has('es', unnamedText(eres)!)).toBeTruthy();
    expect(unnamedText('Una noche, {nombre} miró arriba. {nombre} saludó. —Ya sé —dijo {nombre}—. ¡Es la linterna de {nombre}!')).toBe('Una noche, miró arriba. Saludó. —Ya sé —dijo—. ¡Es la linterna!');
    expect(unnamedText('{nombre} y Tula miraron arriba.')).toBeUndefined();
    expect(unnamedText('Hola, {nombre}. {a} te espera.')).toBeUndefined();
    expect(named.length).toBeGreaterThan(50);
    // (a lesson has people of its own, and two of them are called like somebody in the books)
    const lesson = (l: { group: string; from: string }): boolean => l.group === 'lecciones' || l.from.startsWith('ingles');
    for (const l of lines) { expect(l.text).not.toMatch(/[{}]/); if (!lesson(l)) expect(l.text).not.toMatch(new RegExp(`(^|[^\\p{L}])(${[BOOK_NAMES.a, BOOK_NAMES.b, BOOK_NAMES.bro].join('|')})([^\\p{L}]|$)`, 'u')); }
  });

  it('hide-and-seek: Miss Robin counts and says the places, and whoever is found answers', () => {
    expect(has('en', 'one', 'robin')?.group).toBe('amigos');
    expect(has('en', 'Ready or not, here I come!', 'robin')?.group).toBe('amigos');
  });
  it('treasure maps: the captain reads the clues, the narrator says the English ones', () => {
    expect(has('es', 'Cava junto al faro.', 'brisa')?.group).toBe('amigos');
    expect(has('es', '¡Un calcetín!', 'brisa')?.group).toBe('amigos');
    for (const c of allClues()) { const t = clueText(c); expect(t.en ? has('en', t.en) : has('es', t.es, 'brisa'), t.es).toBeTruthy(); }
    for (const w of ['Cold', 'Warm', 'Hot', 'a sock', 'the lighthouse', 'giant coin']) expect(has('en', w)?.group, w).toBe('palabras');
  });
  it('the races: everything Castor says is on the list', () => {
    for (const t of RACE_LINES) expect(has('es', t, 'castor')?.group, t).toBe('amigos');
  });
  it('El secreto del Faro: whoever speaks in a scene, in an answer, on the way and when it is over', () => {
    const { chapters, after, sparks } = CATALOGS.campaign!;
    const step = chapters[0].steps[0], ask = step.scene.find(b => 'ask' in b)!;
    expect(has('es', (chapters[0].opening[0] as { say: string }).say, 'lumi')).toMatchObject({ group: 'amigos', from: 'faro:1:0' });
    if ('ask' in ask) for (const o of ask.options) for (const r of o.reply) if ('say' in r) expect(has('es', r.say, r.who), r.say).toBeTruthy();
    for (const c of chapters) for (const s of c.steps) for (const t of s.meanwhile ?? []) expect(has('es', t, 'lumi'), t).toBeTruthy();
    for (const t of after) expect(has('es', t, 'bruma')).toBeTruthy();
    for (const s of sparks) expect(has('en', s.english)).toBeTruthy();
  });
  it('every id once', () => expect(new Set(lines.map(l => l.id)).size).toBe(lines.length));
});

describe('cutting a recording into its lines', () => {
  it('puts together the words the recogniser took apart, and takes apart the ones it put together', () => {
    const at = (w: string, s: number, e: number) => ({ w, s, e });
    expect(asSaid(['sailfish'], [at('sail', 1, 1.3), at('fish', 1.3, 1.8)])).toEqual([at('sailfish', 1, 1.8)]);
    expect(asSaid(['que', 'trajo', 'tito'], [at('que', 0, 0.2), at('trajotito', 0.2, 1.1)]).map(x => x.w)).toEqual(['que', 'trajo', 'tito']);
    expect(asSaid(['flying', 'fish'], [at('flying', 0, 1), at('fish', 1, 2)])).toHaveLength(2);
  });

  it('finds the lines by their pauses when the words are of no use', () => {
    // three lines (10, 40 and 20 letters) at 10 letters a second; the second one stops twice to breathe
    const pauses: [number, number][] = [[100, 150], [250, 262], [400, 412], [574, 640]];
    expect(edgesByPauses([10, 40, 20], pauses, 0, 860)).toEqual([0, 3]);
    expect(edgesByPauses([10], pauses, 0, 860)).toEqual([]);
    expect(edgesByPauses([5, 5, 5], [[10, 20]], 0, 100)).toBeNull();
  });
});
