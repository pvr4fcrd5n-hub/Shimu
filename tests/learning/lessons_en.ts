/** A pack with every piece of the English lessons: 3D pictures, a week, yes / no, sheets with gaps, a chat, a note, stars. */
import type { ContentPack, Question } from '../../src/core/types';

const gapWords = [['am', 'is', 'are'], ['has', 'have', 'having'], ['a', 'an', 'some'], ['in', 'on', 'at'], ['likes', 'like', 'liking'], ['and', 'but', 'or']];
/** The right option of each gap of the sheet `park-day` (index in `options`). */
export const RIGHT = [0, 1, 0, 2, 1, 1];
/** Its right words, in order. */
export const WORDS = RIGHT.map((r, i) => gapWords[i]![r]!);

const gap = (n: number): Question => ({
  id: `sh-${n}`, type: 'mcq', prompt: 'Which word goes in the gap?', passage: 'park-day', gap: n, options: gapWords[n - 1]!, answer: RIGHT[n - 1]!, explain: 'Lee la frase completa.',
});
const say = (text: string) => ({ text, lang: 'en' as const });

export function lessonsPack(over: Partial<ContentPack> = {}): ContentPack {
  return {
    id: 'en-new', version: 1, title: 'Inglés de prueba', subject: 'ingles', promptLang: 'en', targetLang: 'en', audience: 'peque',
    passages: [
      { id: 'park-day', title: 'A day at the park', text: 'I {1} Ana. I {2} a dog.\nIt is {3} big dog. We are {4} the park.\nWe {5} the slide, {6} it is wet.', visual: { kind: 'picture', id: 'park' } },
      { id: 'chat', title: 'A plan', style: 'chat', text: 'Ana: Hi, Leo! Can you play?\nLeo: Yes, I {1}.\nMiss Robin: See you at 3:30!' },
      { id: 'note', style: 'note', text: 'Dear Mom,\nI am at the park.' },
    ],
    pictures: [
      {
        id: 'park', alt: 'Leo stands next to a bench. A cat sleeps on the bench.', place: 'park', time: 'sunset', sign: 'PARK', view: { zoom: 1.2, high: 20 },
        things: [
          { is: 'tree', x: -3, z: -1.4 }, { is: 'bench', x: 0, z: 0.4 }, { is: 'bench', x: 2, z: -1 }, { is: 'cat', x: 0, z: 0, on: 'bench', how: 'sleep' },
          { is: 'drum', x: 0, z: 0, on: 'bench#2', color: '#F2706B', label: '2' }, { is: 'blanket', x: 1.4, z: 0.6 }, { is: 'cloud', x: 1.4, z: 0.6, y: 3 },
        ],
        cast: [{ who: 'leo', x: 1.4, z: 0.6, does: 'wave', holds: 'balloon' }, { who: 'tula', x: -1.4, z: 1 }, { who: 'you', x: 3, z: 1, turn: -30, size: 1.1 }],
      },
      { id: 'home', alt: 'A clock on the wall over a bed.', place: 'bedroom', things: [{ is: 'bed', x: 0, z: -1 }, { is: 'clock', x: 0, z: -1, y: 0.2 }] },
    ],
    units: [{
      id: 'u', title: 'Unidad', skills: [
        {
          id: 'sounds', title: 'Los sonidos D y T',
          teach: [{ title: 'La D', text: 'Mira: *d*rum, the ball*s*, *kn*ife.', example: '*d*rum', lang: 'es', visual: { kind: 'thing', is: 'drum' } }],
          items: [
            { id: 's-1', type: 'mcq', prompt: 'Listen. What sound comes first?', say: say('drum'), autoSay: true, options: ['D', 'T'], answer: 0 },
            { id: 's-2', type: 'tf', words: 'yes', prompt: 'Is it right?\nThere is a cat on the bench.', visual: { kind: 'picture', id: 'park' }, answer: true },
            { id: 's-3', type: 'mcq', prompt: 'Look and choose.', visual: { kind: 'week', on: [1, 3, 5], is: 'soccer_ball' }, options: ['sometimes', 'never'], answer: 0 },
            { id: 's-4', type: 'mcq', prompt: 'Listen and choose.', say: say('bed'), options: [{ visual: { kind: 'thing', is: 'bed' } }, { visual: { kind: 'thing', is: 'drum' } }], answer: 0 },
            { id: 's-5', type: 'tf', prompt: 'The clock is on the wall.', visual: { kind: 'picture', id: 'home' }, answer: true },
          ],
        },
        // the gaps are not in order in the pack, and one more question asks about the whole text
        { id: 'sheet', title: 'Completa el texto', items: [{ id: 'sh-why', type: 'tf', prompt: 'The slide is dry.', passage: 'park-day', answer: false }, gap(2), gap(1), gap(3), gap(4), gap(5), gap(6)] },
        {
          id: 'chats', title: 'Mensajes', items: [
            { id: 'c-1', type: 'mcq', prompt: 'Which word goes in the gap?', passage: 'chat', gap: 1, options: ['can', 'cans'], answer: 0 },
            { id: 'c-2', type: 'tf', words: 'yes', prompt: 'Is Leo busy?', passage: 'chat', answer: false },
            { id: 'c-3', type: 'mcq', prompt: 'Who writes last?', passage: 'chat', options: ['Leo', 'Miss Robin'], answer: 1 },
            { id: 'n-1', type: 'mcq', prompt: 'Who is it for?', passage: 'note', options: ['Mom', 'Dad'], answer: 0 },
            { id: 'n-2', type: 'mcq', prompt: 'Where is the child?', passage: 'note', options: ['At the park', 'At home'], answer: 0 },
            { id: 'n-3', type: 'tf', prompt: 'It is a note.', passage: 'note', answer: true },
          ],
        },
      ],
    }],
    ...over,
  };
}
