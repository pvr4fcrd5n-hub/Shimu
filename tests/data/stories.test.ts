/**
 * Every story of the Biblioteca Mágica can be read and drawn: its marks, characters, things, places
 * and questions are right (docs/STORIES.md). `STORY=<id>` checks only that one.
 */
import { describe, expect, it } from 'vitest';
import type { NpcId } from '../../src/core/types';
import { CATALOGS as DATA, npcDef } from '../../src/data';
import { SHELVES, STORIES } from '../../src/data/stories';
import { BODIES } from '../../src/data/stories/all';
import { PROPS } from '../../src/data/stories/props';
import { SPECIES_WORDS } from '../../src/data/stories/words';
import type { SetId, StoryBody, StoryMeta } from '../../src/data/stories/types';
import { PERCHES, perchOf } from '../../src/data/stories/perches';
import { BOOK_LOOKS, ROLES, familyNames } from '../../src/data/stories/family';
import { joinSigns, paragraphs, plainText, splitWords, storyText, textSegs } from '../../src/data/stories/read';

const ONLY = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.STORY;
const LEVEL = { 1: { pages: [7, 9], words: [7, 26], sentence: 13, quiz: [2, 3] }, 2: { pages: [8, 10], words: [12, 38], sentence: 17, quiz: [3, 3] }, 3: { pages: [10, 12], words: [20, 50], sentence: 20, quiz: [3, 3] }, 4: { pages: [24, 48], words: [5, 56], sentence: 64, quiz: [5, 12] } } as const;
/** A film is told aloud: more pictures, fewer words in each. */
const FILM = { pages: [11, 15], words: [8, 26], sentence: 18, quiz: [2, 3] } as const;
const who = (k: 'a' | 'b' | 'c', name: string) => ({ name, avatar: BOOK_LOOKS[k], outfit: {} });
const NAMES = familyNames({ a: who('a', 'Sol'), b: who('b', 'Mar'), c: who('c', 'Nube'), bro: 'Rio', pa: '', ma: '', fox: '', boy: '' }, 'Luna');
const MARK = /\[([^[\]|]+)\|([^[\]|]+)\]/g;
const plain = (t: string): string => storyText(t, NAMES).replace(MARK, '$1').replace(/\*/g, '');
const words = (t: string): string[] => plain(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const norm = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Every place, with what can be seen in it besides the characters and things of the page: a marked word may name that. */
const SETS: Record<SetId, string> = {
  meadow: '', forest: '', beach: '', sea: '', underwater: '', mountain: '', clouds: '', room: '', town: '', cave: '',
  attic: 'attic window moon door', lunaria: 'moon sky star river sign tree', lunaria_gray: 'moon sky river tree', lunaria_snow: 'snow moon winter river ice branches frames cloud',
  whispers: 'forest trees', mist: 'bridge mist moon tower', tower: 'tower jars stars lights window sky', loom: 'cave dark moonlight', dining: 'kitchen stairs window house',
  bedroom: 'window door moon night sky dawn', silence: 'moon valley', lookout: 'moon hill dawn night',
  cosmos: 'space stars', pueblo: 'village street houses sky', altiplano: 'field sky hills', riverland: 'river field sky hills',
  bloom: 'garden field flowers', hive: 'hive wax', patio: 'garden house', prairie: 'field sky', oyamel: 'forest trees', cacaotal: 'trees shade', ancient: 'pyramid temple', cocina: 'kitchen stove', insides: 'body blood', vessel: 'blood', reciclaje: 'machines',
  cretaceous: 'valley sky lake ferns plants', dig: 'desert sky hills',
  gamelab: 'workshop screens window toys', pixeland: 'game clouds rainbow sun hills',
};
const ROLE_WORDS: Record<string, string[]> = { a: ['twins', 'girl'], b: ['twins', 'girl'], c: ['cousins', 'girl'], bro: ['brother'], papa: ['dad'], mama: ['mom'], abuela: ['grandmother'], fox: ['fox', 'tail', 'whiskers'], boy: ['boy', 'coat', 'scarf'] };

/** What is wrong with a story, in words (empty = nothing). */
function check(meta: StoryMeta, s: StoryBody): string[] {
  const film = !!SHELVES.find(q => q.id === meta.shelf)?.film;
  const out: string[] = [], L = film ? FILM : LEVEL[meta.level], bad = (m: string): void => { out.push(m); };
  const between = (n: number, [a, b]: readonly [number, number]): boolean => n >= a && n <= b;
  if (!between(s.pages.length, L.pages)) bad(`${s.pages.length} pages, ${film ? 'a film' : `level ${meta.level}`} takes ${L.pages.join('–')}`);
  if (!between(s.quiz.length, L.quiz)) bad(`${s.quiz.length} questions, takes ${L.quiz.join('–')}`);
  const long = meta.level === 4, C = s.chapters ?? [];
  if ((long || film) !== !!s.theatre || long !== C.length > 0 || C.length !== (meta.parts ?? 0)) bad(`${C.length} chapters, the shelf says ${meta.parts ?? 0}`);
  C.forEach((c, i) => {
    const to = C[i + 1]?.from ?? s.pages.length + 1;
    if (i === 0 && c.from !== 1) bad('the first chapter starts on page 1');
    if (to - c.from < 3) bad(`chapter "${c.title}" has ${to - c.from} pages`);
    if (!c.title || c.title.length > 36) bad(`chapter title: ${c.title}`);
    if (!s.quiz.some(q => q.page >= c.from && q.page < to)) bad(`no question about chapter "${c.title}" (pages ${c.from}–${to - 1})`);
  });
  if (long && s.quiz.some((q, i) => i > 0 && C.filter(c => c.from <= q.page).length < C.filter(c => c.from <= s.quiz[i - 1]!.page).length)) bad('the questions go in the order of the chapters');
  let shown = 0, marks = 0, before = '';
  s.pages.forEach((p, i) => {
    const at = `page ${i + 1}: `, n = words(p.text).length, sc = p.scene, cast = sc.cast ?? [], props = sc.props ?? [];
    if (!between(n, L.words)) bad(`${at}${n} words, takes ${L.words.join('–')}`);
    for (const q of plain(p.text).split(/(?<=[.!?…])\s+|:\s/)) if (words(q).length > L.sentence) bad(`${at}long sentence (${words(q).length} words): ${q}`);
    if (/[[\]|]/.test(p.text.replace(MARK, ''))) bad(`${at}broken [palabra|word] mark`);
    if (/\{/.test(storyText(p.text, long ? NAMES : { nombre: 'Luna' }))) bad(`${at}only ${long ? 'the names of the family go' : '{nombre} goes'} in braces`);
    if ((p.text.match(/\*/g)?.length ?? 0) % 2 || p.text.split('\n').some(q => (q.match(/\*/g)?.length ?? 0) % 2)) bad(`${at}a whisper *…* that does not close in its paragraph`);
    if (/ - |--|\.\.\.| {2}/.test(p.text)) bad(`${at}use — for dialogue, … for dots, single spaces`);
    const found = [...p.text.matchAll(MARK)];
    if (found.length < 1 || found.length > 2) bad(`${at}${found.length} English words, takes 1 or 2`);
    if (!(sc.set in SETS)) bad(`${at}no such set: ${sc.set}`);
    if (p.shot && !film) bad(`${at}only films move the camera`);
    if (p.shot && (Math.abs(p.shot.x ?? 0) > 1 || Math.abs((p.shot.y ?? 0.5) - 0.5) > 0.5 || (p.shot.zoom ?? 1) < 1 || (p.shot.zoom ?? 1) > 1.8)) bad(`${at}the camera leaves the stage`);
    if (cast.length > (long ? 9 : 4)) bad(`${at}${cast.length} characters`);
    if (props.length > (long ? 9 : film ? 7 : 5)) bad(`${at}${props.length} things`);
    if (!cast.length && !props.length) bad(`${at}an empty scene`);
    const here = new Set<string>((SETS[sc.set] ?? '').split(' ').filter(Boolean));
    for (const c of cast) {
      const own = s.cast?.[c.who];
      const friend = own ? undefined : npcDef(c.who as NpcId);
      if (!own && !friend && !['lumi', 'you', 'pet', ...(long ? ROLES : [])].includes(c.who)) bad(`${at}who is "${c.who}"?`);
      if (own) here.add(own.en.toLowerCase());
      if (friend) here.add(SPECIES_WORDS[friend.avatar.species][1]);
      if (c.who === 'lumi') here.add('star');
      if (long) for (const w of ROLE_WORDS[c.who] ?? []) here.add(w);
    }
    for (const q of props) { if (!(q.is in PROPS)) bad(`${at}no such thing: ${q.is}`); else here.add(PROPS[q.is].en.toLowerCase()); }
    for (const q of [...cast, ...props]) if (Math.abs(q.x) > 1 || Math.abs(q.z) > 1 || (q.y ?? 0) < (sc.set === 'mist' ? -0.4 : 0) || (q.y ?? 0) > 2 || (q.size ?? 1) < 0.4 || (q.size ?? 1) > 1.8) bad(`${at}"${'who' in q ? q.who : q.is}" is off the page`);
    cast.forEach((a, j) => cast.slice(j + 1).forEach(b => { if (Math.abs(a.x - b.x) < (s.theatre ? 0.26 : 0.4) - 1e-6 && Math.abs(a.z - b.z) < (s.theatre ? 0.4 : 0.6) - 1e-6 && Math.abs((a.y ?? 0) - (b.y ?? 0)) < 0.7) bad(`${at}${a.who} and ${b.who} are on top of each other`); }));
    marks += found.length;
    for (const f of found) if ([...here].some(h => h === f[2].toLowerCase() || h.includes(f[2].toLowerCase()) || f[2].toLowerCase().includes(h))) shown++;
    const key = JSON.stringify(sc);
    if (key === before) bad(`${at}the same scene as the page before`);
    before = key;
  });
  if (shown / marks < (long ? 0.2 : 0.3)) bad(`only ${shown} of ${marks} English words name something on their page (${long ? 'a fifth' : 'a third'} at least)`);
  for (const [k, c] of Object.entries(s.cast ?? {})) if (!c.es || !c.en) bad(`cast ${k} needs its word in both languages`);
  s.quiz.forEach((q, i) => {
    const at = `question ${i + 1}: `, all = [q.right, ...q.wrong], page = s.pages[q.page - 1];
    if (!page) { bad(`${at}there is no page ${q.page}`); return; }
    if (/\{/.test([q.ask, ...all].map(t => storyText(t, long ? NAMES : {})).join())) bad(`${at}braces`);
    if (!/^¿.+\?$/.test(q.ask) || q.ask.length > 76) bad(`${at}the question must be ¿…?, up to 76 letters`);
    if (new Set(all.map(norm)).size !== 3) bad(`${at}repeated answers`);
    for (const a of all) if (a.length > 44) bad(`${at}long answer: ${a}`);
    const text = norm(plain(page.text));
    if (!words(plain(q.right)).some(w => (w.length > 2 || /\d/.test(w)) && text.includes(norm(w).slice(0, 5)))) bad(`${at}page ${q.page} does not say "${q.right}"`);
  });
  return out;
}

describe('the stories of the library', () => {
  for (const meta of STORIES.filter(m => !ONLY || m.id === ONLY)) {
    it(meta.title, () => {
      const body = BODIES[meta.id];
      expect(body, `src/data/stories/text/${meta.id}.ts is missing`).toBeTruthy();
      expect(check(meta, body)).toEqual([]);
    });
  }

  it.skipIf(!!ONLY)('the shelves: ids once, prizes that exist, something to read on the first day', () => {
    expect(new Set(STORIES.map(s => s.id)).size).toBe(STORIES.length);
    expect(Object.keys(BODIES).sort()).toEqual(STORIES.map(s => s.id).sort());
    for (const s of STORIES) { expect(SHELVES.some(q => q.id === s.shelf), s.id).toBe(true); expect(s.title.length, s.title).toBeLessThanOrEqual(42); }
    for (const q of SHELVES) {
      expect(DATA.items[q.prize], q.prize).toBeTruthy();
      expect(STORIES.filter(s => s.shelf === q.id && !s.wild).length, q.id).toBeGreaterThanOrEqual(3);
    }
  });
});

describe.skipIf(!!ONLY)('a page as it is shown and said', () => {
  it('marks, the player\'s name and the words the voice counts', () => {
    const t = '{nombre} vio la [luna|moon]. —¡Qué [grande|big]! —dijo.', Sol = { nombre: 'Sol' };
    expect(textSegs(t, Sol)).toEqual([{ text: 'Sol vio la ' }, { text: 'luna', en: 'moon' }, { text: '. —¡Qué ' }, { text: 'grande', en: 'big' }, { text: '! —dijo.' }]);
    expect(joinSigns(textSegs('¡[Sol|sun], [luna|moon]—[mar|sea]! Ay.', Sol))).toEqual([
      { text: 'Sol', en: 'sun', pre: '¡', post: ',' }, { text: ' ' }, { text: 'luna', en: 'moon', post: '—' }, { text: 'mar', en: 'sea', post: '!' }, { text: ' Ay.' },
    ]);
    expect(plainText(t, Sol)).toBe('Sol vio la luna. —¡Qué grande! —dijo.');
    expect(splitWords('—¡Qué día 25, eh!').filter(w => w.word).map(w => w.t)).toEqual(['Qué', 'día', '25', 'eh']);
    expect(splitWords('—¡Qué día 25, eh!').map(w => w.t).join('')).toBe('—¡Qué día 25, eh!');
  });

  it('the family\'s names, paragraphs and whispers', () => {
    const t = '{a} y {b} con {papa}. {Mama} rio.\n*Eco. [Luna|moon].* ¡{FOX}!';
    expect(plainText(t, NAMES)).toBe('Sol y Mar con papá. Mamá rio.\nEco. Luna. ¡BETO!');
    expect(paragraphs(t, NAMES)).toEqual([
      [{ text: 'Sol y Mar con papá. Mamá rio.' }],
      [{ text: 'Eco. ', soft: true }, { text: 'Luna', en: 'moon', soft: true }, { text: '.', soft: true }, { text: ' ¡BETO!' }],
    ]);
    expect(storyText('{quien}', NAMES)).toBe('{quien}');
  });
});

describe.skipIf(!!ONLY)('where a runaway book hides', () => {
  it('three spots a few steps apart in every place, the same place all day, all the places in turn', () => {
    for (const p of PERCHES) {
      expect(p.at.length, p.near).toBe(3);
      for (let i = 1; i < 3; i++) { const a = p.at[i - 1]!, b = p.at[i]!, d = Math.hypot(a.x - b.x, a.z - b.z); expect(d, `${p.near} ${i}`).toBeGreaterThan(2.4); expect(d, `${p.near} ${i}`).toBeLessThan(9); }
    }
    expect(perchOf('pulpo', '2026-12-22')).toBe(perchOf('pulpo', '2026-12-22'));
    const days = Array.from({ length: 28 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    expect(new Set(days.map(d => perchOf('pulpo', d).near)).size).toBeGreaterThanOrEqual(5);
  });
});
