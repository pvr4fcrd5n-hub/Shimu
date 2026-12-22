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
import { byTeacher, filmToday, teacherOf, welcomeLines } from '../../src/ui/spoken';
import { collectLines } from '../../tools/voces/lines';

const packs = Object.entries(import.meta.glob<ContentPack>('../../public/content/packs/*.json', { eager: true, import: 'default' }))
  .filter(([f]) => index.packs.some(p => f.endsWith(p.file))).map(([, p]) => p);
const { lines, named } = collectLines(packs);
const has = (lang: 'es' | 'en', text: string, who?: string) => lines.find(l => l.id === clipId(lang, text, who));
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

  it('lecciones: Spanish by the friend who teaches the subject, English by the narrator', () => {
    const teacher = { espanol: 'tula', ingles: 'robin', mate: 'castor', ciencias: 'luna' } as Record<string, string>;
    for (const [subject, id] of Object.entries(teacher)) expect(teacherOf(CATALOGS.npcList, subject as SubjectId)).toBe(id);
    const heard = new Set<string>();
    for (const p of createLearning(packs).lib.packs()) for (const k of p.units.flatMap(u => u.skills)) for (const q of k.items ?? []) for (const s of speakOf({ prompt: q }, p)) {
      const who = byTeacher(s, teacherOf(CATALOGS.npcList, p.subject)).who; // as the lesson screen asks
      expect(who).toBe(s.lang === 'es' ? teacher[p.subject] : undefined);
      expect(has(s.lang, s.text, who), s.text).toMatchObject({ who: who ?? null });
      heard.add(`${p.subject} ${s.lang}`);
    }
    for (const subject of new Set(packs.map(p => p.subject))) expect(heard).toContain(`${subject} es`);
    expect(heard).toContain('ingles en');
  });

  it('amigos: with their own voice', () => {
    expect(has('es', CATALOGS.dialogue.tula.first[0], 'tula')).toMatchObject({ group: 'amigos', who: 'tula' });
    expect(has('es', CATALOGS.dialogue.tula.first[0])).toBeUndefined();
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
    for (const l of lines) { expect(l.text).not.toMatch(/[{}]/); if (l.group !== 'lecciones') expect(l.text).not.toMatch(new RegExp(`(^|[^\\p{L}])(${[BOOK_NAMES.a, BOOK_NAMES.b, BOOK_NAMES.bro].join('|')})([^\\p{L}]|$)`, 'u')); }
  });

  it('every id once', () => expect(new Set(lines.map(l => l.id)).size).toBe(lines.length));
});
