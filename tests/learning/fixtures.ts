/** Shared fixtures for the learning engine tests. */
import type { AvatarSpec, ContentPack, Profile, Question } from '../../src/core/types';
import { blankProfile } from '../../src/core/save/defaults';
import shippedIndexJson from '../../public/content/index.json';

export const AVATAR: AvatarSpec = { species: 'gatito', fur: '#f0c080', belly: '#fff4e0', accent: '#e07050', eyes: 'dot' };

export function makeProfile(opts: { stage?: 'peque' | 'grande'; packs?: Record<string, 'all' | string[]>; questions?: number } = {}): Profile {
  const p = blankProfile('p1', 'Ana', AVATAR, 1_700_000_000_000, 'shimu');
  p.stage = opts.stage ?? 'peque';
  p.study.packs = opts.packs ?? {};
  if (opts.questions !== undefined) p.study.questionsPerSession = opts.questions;
  return p;
}

export function mcq(id: string, extra: Partial<Question> = {}): Question {
  return { id, type: 'mcq', prompt: `Pregunta ${id}`, options: ['uno', 'dos', 'tres'], answer: 0, ...extra } as Question;
}

/** A small valid pack: two units; unit u1 has a plain skill, a generator skill and a passage skill. */
export function testPack(over: Partial<ContentPack> = {}): ContentPack {
  return {
    id: 'tp',
    version: 1,
    title: 'Pack de prueba',
    subject: 'mate',
    promptLang: 'es',
    targetLang: 'es',
    audience: 'all',
    passages: [{ id: 'story', title: 'Un cuento', text: 'Había una vez una tortuga que vivía en la isla.' }],
    units: [
      {
        id: 'u1', title: 'Unidad 1',
        skills: [
          {
            id: 's1', title: 'Habilidad uno',
            teach: [{ title: 'Mira', text: 'Así se hace.' }, { text: 'Y así también.' }],
            items: [mcq('a1'), mcq('a2'), mcq('a3'), mcq('a4'), mcq('a5'), mcq('a6'), mcq('a7')],
          },
          {
            id: 's2', title: 'La tabla del 3',
            teach: [{ text: 'El triple.' }],
            generators: [{ kind: 'times_table', id: 't3', tables: [3], max: 10 }],
          },
          {
            id: 's3', title: 'Lectura',
            items: [
              { id: 'r1', type: 'tf', prompt: '¿Vivía en la isla?', passage: 'story', answer: true },
              { id: 'r2', type: 'mcq', prompt: '¿Quién?', passage: 'story', options: ['tortuga', 'gato'], answer: 0 },
              { id: 'r3', type: 'number', prompt: '¿Cuántas tortugas?', passage: 'story', answer: 1 },
              { id: 'b1', type: 'tf', prompt: 'Suelta uno', answer: false },
              { id: 'b2', type: 'tf', prompt: 'Suelta dos', answer: true },
            ],
          },
        ],
      },
      {
        id: 'u2', title: 'Unidad 2',
        skills: [
          { id: 's4', title: 'Habilidad cuatro', items: [mcq('c1'), mcq('c2'), mcq('c3'), mcq('c4')] },
          { id: 's5', title: 'Habilidad cinco', items: [mcq('d1'), mcq('d2'), mcq('d3'), mcq('d4')] },
        ],
      },
    ],
    ...over,
  };
}

/** A second small pack of another subject. */
export function englishPack(over: Partial<ContentPack> = {}): ContentPack {
  return {
    id: 'en1', version: 1, title: 'Inglés de prueba', subject: 'ingles', promptLang: 'es', targetLang: 'en', audience: 'peque',
    units: [
      { id: 'colors', title: 'Colores', skills: [{ id: 'c', title: 'Los colores', items: [mcq('e1'), mcq('e2'), mcq('e3'), mcq('e4')] }] },
      { id: 'animals', title: 'Animales', skills: [{ id: 'a', title: 'Animales', items: [mcq('f1'), mcq('f2'), mcq('f3'), mcq('f4')] }] },
    ],
    ...over,
  };
}

// The shipped content, loaded through Vite (JSON import + glob) so no Node types are needed.
const PACK_FILES = import.meta.glob('../../public/content/packs/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

export function shippedIndex(): { packs: { id: string; file: string }[] } & Record<string, unknown> {
  return JSON.parse(JSON.stringify(shippedIndexJson));
}

export function shippedPacks(): ContentPack[] {
  return shippedIndex().packs.map(e => {
    const raw = PACK_FILES[`../../public/content/${e.file}`];
    if (!raw) throw new Error(`missing pack file ${e.file}`);
    return JSON.parse(JSON.stringify(raw)) as ContentPack;
  });
}

/**
 * The packs the game first shipped with: two for 'peque' (tables, starter English) and three for
 * 'grande'. For scenarios that need a player with exactly two packs (one pack leaves and nothing
 * can take its place); everything else uses the whole shipped set.
 */
export function starterPacks(): ContentPack[] {
  const ids = ['mate-tablas', 'ingles-inicio', 'mate-grande', 'lectura-grande', 'ingles-grande'];
  return shippedPacks().filter(p => ids.includes(p.id));
}

/** Every pack file in public/content/packs (listed or not), by file name. */
export function packFiles(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(PACK_FILES)) out[k.replace('../../public/content/', '')] = JSON.parse(JSON.stringify(v));
  return out;
}
