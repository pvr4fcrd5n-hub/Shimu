/**
 * Every line the game can say, taken from the game's own data with the game's own functions, so the id
 * of a line here is the id the game asks for (src/audio/clipId.ts). Used by collect.mjs and by
 * tests/audio/voces_lines.test.ts. A new thing that speaks needs its lines here (docs/VOICES.md).
 */
import { clipId } from '../../src/audio/clipId';
import { createLearning, generatorFacts, makeFactQuestion, genContextOf, speakOf, spokenChoices } from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { PLACE_WORDS } from '../../src/core/hide';
import type { ContentPack, Question } from '../../src/core/types';
import { CATALOGS, itemEnglish } from '../../src/data';
import type { Beat } from '../../src/data/schema';
import { HIDE_HOST, HIDE_LINES, HIDE_PLACES } from '../../src/data/hide';
import { allClues, clueHelp, clueText, HEAT_WORDS, MAP_PLACES, MAPS_HELLO, MAPS_HOST, MAPS_SAY, SILLY_FINDS } from '../../src/data/maps';
import { DYES } from '../../src/data/dyes';
import { RACE_HOST, RACE_LINES } from '../../src/data/race';
import { GEM_WORDS } from '../../src/data/gems';
import { GEODES_HOST, GEODES_LINES } from '../../src/data/geodes';
import { englishNumber } from '../../src/core/geodes';
import { CHIMES_HOST, CHIMES_LINES } from '../../src/data/chimes';
import { BOWL_HOST, BOWL_LINES } from '../../src/data/bowling';
import { AGUA_FLAVORS, AGUA_LINES } from '../../src/data/aguas';
import { ABECE_SAYS, BEE_HOST, BEE_LEVELS, BEE_ROBIN, BEE_TALK, LETTER_SAY } from '../../src/data/beeWords';
import { CHATS } from '../../src/data/chats';
import { GRAPE_MONTHS, GRAPES_HOST, GRAPES_SAY, SKY_NAMES, WISHES } from '../../src/data/grapes';
import { PHOTO_CHEESE, PHOTO_FACES, PHOTO_FRAMES, PHOTO_LIGHTS, PHOTO_POSES, PHOTO_WORDS } from '../../src/data/photo';
import { ROSCA_LINES } from '../../src/data/rosca';
import { DUCKS, SAY, SECRETS, SPEAKERS, type SpeakerId } from '../../src/data/secrets';
import { TOWN_PROJECTS } from '../../src/data/town';
import { ISLAND_DEFS } from '../../src/data/islands';
import { BODIES } from '../../src/data/stories/all';
import type { FamilyNames } from '../../src/data/stories/family';
import { SHELVES, STORIES } from '../../src/data/stories/meta';
import { PROPS } from '../../src/data/stories/props';
import { plainText, storyText, textSegs, unnamedText } from '../../src/data/stories/read';
import type { StoryBody, StoryMeta } from '../../src/data/stories/types';
import { SPECIES_WORDS } from '../../src/data/stories/words';
import { rightOrders, sentence, unnamed } from '../../src/ui/screens/chat/deal';
import { INVITE_LINES } from '../../src/ui/screens/lesson/text';
import { PHOTO_FILTERS } from '../../src/ui/screens/photo/filters';
import * as spoken from '../../src/ui/spoken';

export type Group = 'cuentos' | 'cine' | 'palabras' | 'lecciones' | 'amigos';
export interface VoiceLine {
  id: string; lang: 'es' | 'en';
  /** A friend with a voice of their own (in a lesson, the one who teaches the subject); null = the narrator. */
  who: string | null;
  group: Group;
  /** Where it comes from ("farolito:3", "tula:daily"): for picking with --only and --skip. */
  from: string;
  text: string;
}
/** A line that is never recorded. `plain`: what is recorded in its place, when it can be said without the name. */
export interface NamedLine { group: Group; from: string; text: string; reason: string; plain?: string }

const NO_NAMES: FamilyNames = {};
const NAME = /\{(\w+)\}/;

export function collectLines(packs: ContentPack[]): { lines: VoiceLine[]; named: NamedLine[] } {
  const lines = new Map<string, VoiceLine>(), named: NamedLine[] = [];
  const add = (group: Group, from: string, lang: 'es' | 'en', text: string | undefined, who: string | null = null, plain?: string): void => {
    if (!text || !/[\p{L}\p{N}]/u.test(text)) return;
    const name = NAME.exec(text);
    if (name) {
      named.push({ group, from, text, reason: name[1] === 'nombre' ? 'lleva el nombre de quien juega' : 'lleva un nombre de la familia', ...(plain ? { plain } : {}) });
      if (plain) add(group, from, lang, plain, who);
      return;
    }
    const id = clipId(lang, text, who ?? undefined), old = lines.get(id);
    if (!old) lines.set(id, { id, lang, who, group, from, text });
    else if (old.text.replace(/\s+/g, ' ').trim() !== text.replace(/\s+/g, ' ').trim()) throw new Error(`two lines with the id ${id}: "${old.text}" / "${text}"`);
  };

  // ── stories and films ──
  const films = new Set(SHELVES.filter(s => s.film).map(s => s.id));
  const word = (from: string, en: string | undefined): void => add('palabras', from, 'en', en);
  add('cuentos', 'ajustes', 'es', spoken.VOICE_TRY);
  const story = (m: StoryMeta, b: StoryBody): void => {
    const group: Group = films.has(m.shelf) ? 'cine' : 'cuentos';
    if (m.lang === 'en') {
      // a book in English: the narrator of the English words tells it (its Spanish is said by the device: nobody asks for it often)
      add(group, `${m.id}:titulo`, 'en', m.title);
      b.pages.forEach((p, i) => {
        add(group, `${m.id}:${i + 1}`, 'en', plainText(p.text, NO_NAMES));
        for (const s of textSegs(p.text, NO_NAMES)) if (s.en) word(`${m.id}:${i + 1}`, s.text);
        for (const x of p.scene.props ?? []) word(`${m.id}:${i + 1}`, PROPS[x.is].en);
      });
      b.quiz.forEach((q, i) => add(group, `${m.id}:pregunta${i + 1}`, 'en', q.ask));
      for (const c of Object.values(b.cast ?? {})) if (c.en) word(`${m.id}:quien`, c.en);
      return;
    }
    add(group, `${m.id}:titulo`, 'es', group === 'cine' ? spoken.filmToday(m.title) : storyText(m.title, NO_NAMES));
    b.pages.forEach((p, i) => {
      add(group, `${m.id}:${i + 1}`, 'es', plainText(p.text, NO_NAMES), null, unnamedText(p.text));
      for (const s of textSegs(p.text, NO_NAMES)) word(`${m.id}:${i + 1}`, s.en);
      for (const x of p.scene.props ?? []) word(`${m.id}:${i + 1}`, PROPS[x.is].en);
    });
    b.quiz.forEach((q, i) => add(group, `${m.id}:pregunta${i + 1}`, 'es', storyText(q.ask, NO_NAMES)));
    for (const c of Object.values(b.cast ?? {})) if (c.en) word(`${m.id}:quien`, c.en);
    if (group !== 'cine') word(`${m.id}:titulo`, m.english);
  };
  for (const m of STORIES) story(m, BODIES[m.id]!);

  // ── English words ──
  for (const [k, w] of Object.entries(SPECIES_WORDS)) word(`especie:${k}`, w[1]);
  // (the family and Lumi on a story's page: src/engine/library/actors.ts)
  for (const w of ['girl', 'cousin', 'brother', 'dad', 'mom', 'grandmother', 'little star', 'you', 'pet']) word('cuentos:quien', w);
  for (const i of CATALOGS.itemList) word(`cosa:${i.id}`, itemEnglish(i.id));
  for (const c of CATALOGS.constellations ?? []) word(`cielo:${c.id}`, c.english);
  for (const [id, isl] of Object.entries(ISLAND_DEFS)) for (const p of isl.props) word(`isla:${id}`, p.label?.en);
  for (let n = 1; n <= 6; n++) word('numero', spoken.numberEn(n));
  const brew = CATALOGS.potions;
  for (const r of brew?.recipes ?? []) {
    const parts = r.parts.map(q => ({ ...brew!.parts.find(x => x.id === q.part)!, need: q.n })), from = `pocion:${r.item}`;
    word(from, CATALOGS.items[r.item]?.potion?.english);
    for (const w of [r.word, ...r.word.others]) word(from, w.en);
    for (const p of parts) for (let n = 1; n <= p.need; n++) word(from, spoken.brewCount(n, p.english));
    for (const t of [spoken.brewAddEn(parts), spoken.brewStirEn(r.stir), spoken.brewOtherWay(r.stir)]) word(from, t);
    for (const t of [spoken.brewAddEs(parts), spoken.brewStirEs(r.stir), spoken.brewWordEs(r.word.es)]) add('amigos', from, 'es', t, 'mora');
  }

  // ── the friends, each with their own voice ──
  for (const w of spoken.welcomeLines('{nombre}')) add('amigos', 'lumi:hola', 'es', w.text, 'lumi', w.plain);
  for (const [who, def] of Object.entries(CATALOGS.npcs)) {
    const d = CATALOGS.dialogue[who as keyof typeof CATALOGS.dialogue];
    const say = (kind: string, t: string[]): void => t.forEach(x => add('amigos', `${who}:${kind}`, 'es', x, who));
    add('amigos', `${who}:nombre`, 'es', def.name);
    say('first', d.first); say('daily', d.daily.flat()); say('fiesta', (d.fiesta ?? []).flat());
    for (const [n, t] of Object.entries(d.levels)) say(`amistad${n}`, t);
    say('regalo', [...d.giftLoved, ...d.giftLiked]); say('animo', [...d.cheerTodo, ...d.cheerDone]);
    say('comun', [spoken.talkIntro(def.name), spoken.TALK_HELLO, ...spoken.WAVE_BACK, ...Object.values(spoken.GIFT_DEFAULT), spoken.GIFT_ALREADY, spoken.GIFT_EMPTY]);
    say('invita', INVITE_LINES);
  }

  // Pláticas en inglés: what the friend says, and what the player's character answers. Made with the natural voice's friends
  // (natural_voice.py), so `from` starts with "platica": leave them out of what is recorded in a studio (--skip platica)
  for (const c of CHATS.list) {
    const say = (text: string, who: string): void => add('amigos', `platica:${c.id}`, 'en', text, who, unnamed(text));
    for (const l of [c.hello, c.bye]) say(l.en, c.npc);
    for (const t of c.turns) {
      say(t.ask.en, c.npc);
      if (t.kind === 'build') { say(t.back.en, c.npc); for (const w of rightOrders(t)) say(sentence(w, t.end), 'you'); }
      else for (const o of t.options) say(o.back.en, c.npc);
      if (t.kind === 'say') for (const o of t.options) say(o.en, 'you');
    }
  }

  // Escondidas: Miss Robin counts and gives the hints in English; each friend has a word on being found
  for (const w of [...spoken.HIDE_COUNT, spoken.HIDE_CALL, ...PLACE_WORDS, ...HIDE_PLACES.map(p => p.en)]) add('amigos', `${HIDE_HOST}:escondidas`, 'en', w, HIDE_HOST);
  for (const [who, t] of Object.entries(HIDE_LINES)) for (const x of t) add('amigos', `${who}:escondidas`, 'es', x, who);

  // Mapas del tesoro: Capitán Brisa reads the clues; the English of the map is the narrator's
  const brisa = (t: string): void => add('amigos', `${MAPS_HOST}:mapas`, 'es', t, MAPS_HOST);
  for (const c of allClues()) { const t = clueText(c); if (t.en) word('mapas', t.en); else brisa(t.es); brisa(clueHelp(c)); }
  for (const t of [MAPS_HELLO.first, ...MAPS_HELLO.next, MAPS_HELLO.done, ...Object.values(MAPS_SAY), ...SILLY_FINDS.map(f => f.es)]) brisa(t);
  for (const w of [...MAP_PLACES, ...SILLY_FINDS, ...Object.values(HEAT_WORDS)]) word('mapas', w.en);

  // Carrera de Planetitas: Castor at his start table and after a race
  for (const t of RACE_LINES) add('amigos', `${RACE_HOST}:carreras`, 'es', t, RACE_HOST);

  // Geodas: Cuarzo at his workbench, the numbers asked in English and the twelve gems
  for (const t of GEODES_LINES) add('amigos', `${GEODES_HOST}:geodas`, 'es', t, GEODES_HOST);
  for (const g of Object.values(GEM_WORDS)) { word('geodas', g.en); add('amigos', 'geodas', 'es', g.es); }
  for (let n = 13; n <= 100; n++) word('geodas', englishNumber(n));
  // Laguna Cristal: Cuarzo beside his crystals and at his alley
  for (const t of CHIMES_LINES) add('amigos', `${CHIMES_HOST}:cristales`, 'es', t, CHIMES_HOST);
  for (const t of BOWL_LINES) add('amigos', `${BOWL_HOST}:boliche`, 'es', t, BOWL_HOST);
  // Puesto de Aguas Frescas: Nana Coco, the thanks of each friend and the waters in English
  for (const l of AGUA_LINES) add('amigos', `${l.who}:aguas`, 'es', l.text, l.who);
  for (const f of Object.values(AGUA_FLAVORS)) word('aguas', f.en);
  // Las doce uvas: Miss Robin asks for the months and gives the clues; the months in English are the narrator's
  const { midnightEn, ...grapes } = GRAPES_SAY;
  for (const t of [...GRAPE_MONTHS.flatMap(m => [m.es, ...m.clues]), ...Object.values(grapes).flat(), ...WISHES.map(w => w.text)]) add('amigos', `${GRAPES_HOST}:uvas`, 'es', t, GRAPES_HOST);
  add('amigos', `${GRAPES_HOST}:uvas`, 'en', midnightEn, GRAPES_HOST);
  for (const m of GRAPE_MONTHS) { word('uvas', m.en); word('uvas', m.clueEn); }
  for (const n of Object.values(SKY_NAMES)) word('uvas', n.en);
  // La Rosca de Reyes: Nana Coco at her table, what each friend says after a bite, and the toppings and the parts in English
  for (const l of ROSCA_LINES) if (l.who) add('amigos', `${l.who}:rosca`, l.lang, l.text, l.who); else word('rosca', l.text);
  // La abejita que deletrea: its words and the names of the letters are the narrator's; Miss Robin cheers in English
  for (const l of BEE_LEVELS) for (const w of l.words) word('abeja', w.w);
  for (const t of Object.values(LETTER_SAY)) word('abeja:letra', t);
  for (const t of Object.values(ABECE_SAYS)) word('abeja:abece', t); // Abecé herself
  for (const t of Object.values(BEE_ROBIN)) add('amigos', `${BEE_HOST}:abeja`, 'en', t, BEE_HOST);
  for (const t of [BEE_TALK.first, ...BEE_TALK.hello, ...BEE_TALK.all, ...Object.values(BEE_TALK.end), BEE_TALK.won]) add('amigos', `${BEE_HOST}:abeja`, 'es', t, BEE_HOST);
  // the camera of the Modo foto: poses, faces, lights, frames, colours and the bubbles in English
  for (const x of [...PHOTO_POSES, ...PHOTO_FACES, ...PHOTO_LIGHTS, ...PHOTO_FRAMES, ...PHOTO_FILTERS]) word('foto', x.en ?? undefined);
  for (const w of PHOTO_WORDS) if (w.lang === 'en') word('foto', w.text);
  word('foto', PHOTO_CHEESE);

  // the town's projects, in Castor's words, and the paint pots of the Taller de color
  for (const t of Object.values(TOWN_PROJECTS)) for (const s of t.stages) add('amigos', `${t.builder}:rueda`, 'es', s.cheer, t.builder);
  for (const d of DYES) word(`color:${d.n}`, d.en);

  // Secretos: whoever speaks in one borrows the voice of a friend; the sheep count in English
  const secret = (who: SpeakerId, ...said: string[]): void => said.forEach(t => add('amigos', `secreto:${who}`, 'es', t.replace(/[«»]/g, ''), (SPEAKERS[who] as { voice?: string }).voice ?? null));
  secret('tentaculo', SAY.bootAsk, SAY.bootLater, ...SAY.bootThanks);
  secret('pulpo', SAY.octopusBow, SAY.octopusHi);
  secret('puerta', SAY.noFit); secret('raton', SAY.mouse, SAY.mouseGift, SAY.mouseAgain);
  secret('casita', ...SAY.knock); secret('cangrejo', SAY.crab); secret('luna', SAY.moon);
  secret('pez', SAY.fish); secret('fuente', SAY.burp); secret('estrellas', SAY.star);
  secret('concha', SAY.shell, SAY.shellAll, ...SECRETS.filter(s => s.id !== 'concha').map(s => s.riddle), ...DUCKS.map(d => d.riddle));
  for (const n of SAY.sheep) word('secreto:borrego', n);
  for (const t of ['¡Achís!', 'Perdón.']) add('amigos', 'secreto:lumi', 'es', t, 'lumi');

  // El secreto del Faro: every scene with its answers, what is said on the way, and Bruma once it is over
  const camp = CATALOGS.campaign;
  for (const s of camp?.sparks ?? []) word(`faro:${s.id}`, s.english);
  camp?.chapters.forEach((c, i) => {
    const beats = (from: string, list: readonly Beat[]): void => list.forEach(b => {
      if ('ask' in b) { add('amigos', from, 'es', b.ask, b.who); b.options.forEach(o => beats(from, o.reply)); }
      else if ('say' in b) add('amigos', from, 'es', b.say, b.who);
    });
    beats(`faro:${i + 1}:0`, c.opening);
    c.steps.forEach((s, k) => {
      for (const t of s.meanwhile ?? []) add('amigos', `faro:${i + 1}:${k + 1}`, 'es', t, 'lumi');
      beats(`faro:${i + 1}:${k + 1}`, s.scene);
    });
  });
  for (const t of camp?.after ?? []) add('amigos', 'faro:despues', 'es', t, 'bruma');

  // ── lessons ──
  const engine = createLearning(packs);
  for (const pack of engine.lib.packs()) {
    const langs = { promptLang: pack.promptLang, targetLang: pack.targetLang };
    const said = (from: string, l: { text: string; lang: 'es' | 'en' }[]): void => l.forEach(s => add('lecciones', from, s.lang, s.text));
    const ask = (from: string, q: Question): void => {
      // the English a lesson makes them listen to is a word of the narrator's: how "knee" sounds is the lesson itself
      // (not what the game makes up, "twenty to six": it is endless, and the device says it well)
      if (!from.includes(':calc:')) for (const w of [q.say, ...spokenChoices(q).flatMap(option => speakOf({ option }, langs))]) if (w?.lang === 'en') word(from, w.text);
      said(from, speakOf({ prompt: q }, langs));
      if (q.say) said(from, [q.say]);
      for (const option of spokenChoices(q)) said(from, speakOf({ option }, langs));
      if (q.explain) said(from, [{ text: q.explain, lang: langs.promptLang }]);
    };
    for (const passage of pack.passages ?? []) said(`${pack.id}:${passage.id}`, speakOf({ passage }, langs));
    for (const u of pack.units) for (const k of u.skills) {
      for (const teach of k.teach ?? []) {
        const from = `${pack.id}:${k.id}`, parts = speakOf({ teach }, langs);
        for (const w of parts) if (w.lang === 'en' && !/[.!?]/.test(w.text)) word(from, w.text); // "nest, nuts, sun": words to listen to
        said(from, parts);
      }
      for (const q of k.items ?? []) ask(`${pack.id}:${q.id}`, q);
      // exercises made up by the game: a finite list too, "calc" sets them apart (there are many)
      for (const g of k.generators ?? []) for (const f of generatorFacts(g)) ask(`${pack.id}:calc:${g.id}`, makeFactQuestion(g, f.id, createRng(1), genContextOf(pack)));
    }
  }
  return { lines: [...lines.values()], named };
}
