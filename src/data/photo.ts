/**
 * Modo foto (docs/GAME_DESIGN.md "Modo foto"): the frames, and what can be stuck on a photo.
 * How each frame is drawn: src/ui/screens/photo/frames.ts. The rules (which frames a player has): src/core/photo.ts.
 * Ids stay in the saves (a bought frame is remembered by its id): never rename or reuse one.
 */
import type { IslandId } from '../core/types';

/** How a frame is got: from the start, by opening an island, with pearls, by ending the story, or while the holidays last. */
export type FrameFrom = 'start' | { island: IslandId } | { pearls: number } | 'story' | 'fiesta';

export interface PhotoFrame { id: string; name: string; en: string; from: FrameFrom }

export const PHOTO_FRAMES: readonly PhotoFrame[] = [
  { id: 'postal', name: 'Postal', en: 'postcard', from: 'start' },
  { id: 'flores', name: 'Flores', en: 'flowers', from: 'start' },
  { id: 'arcoiris', name: 'Arcoíris', en: 'rainbow', from: 'start' },
  { id: 'estrellas', name: 'Estrellas', en: 'stars', from: 'start' },
  { id: 'navidad', name: 'Navidad', en: 'Christmas', from: 'fiesta' },
  { id: 'olas', name: 'Olas', en: 'waves', from: { island: 'coral' } },
  { id: 'bosque', name: 'Bosque', en: 'forest', from: { island: 'bosque' } },
  { id: 'nieve', name: 'Nieve', en: 'snow', from: { island: 'cumbre' } },
  { id: 'cristales', name: 'Cristales', en: 'crystals', from: { island: 'numeros' } },
  { id: 'pelicula', name: 'Película', en: 'film', from: { pearls: 60 } },
  { id: 'huellitas', name: 'Huellitas', en: 'paw prints', from: { pearls: 60 } },
  { id: 'corazones', name: 'Corazones', en: 'hearts', from: { pearls: 80 } },
  { id: 'dulces', name: 'Dulces', en: 'candy', from: { pearls: 80 } },
  { id: 'cumple', name: 'Cumpleaños', en: 'birthday', from: { pearls: 100 } },
  { id: 'oro', name: 'De oro', en: 'gold', from: { pearls: 250 } },
  { id: 'faro', name: 'El Faro', en: 'lighthouse', from: 'story' },
];

/** How everybody stands, in the order of the buttons (ids: `PhotoPose` in src/engine/api.ts). The English word is said when it is touched. */
export const PHOTO_POSES = [
  { id: 'smile', name: 'De pie', en: 'stand' },
  { id: 'wave', name: 'Saludar', en: 'wave' },
  { id: 'jump', name: 'Saltar', en: 'jump' },
  { id: 'hug', name: 'Abrazo', en: 'hug' },
  { id: 'heart', name: 'Corazón', en: 'heart' },
  { id: 'dance', name: 'Bailar', en: 'dance' },
  { id: 'star', name: 'Estrella', en: 'star' },
  { id: 'fly', name: 'Volar', en: 'fly' },
  { id: 'sit', name: 'Sentarse', en: 'sit down' },
  { id: 'lie', name: 'Acostarse', en: 'lie down' },
  { id: 'think', name: 'Pensar', en: 'think' },
  { id: 'shy', name: 'Con pena', en: 'shy' },
  { id: 'sleep', name: 'Dormir', en: 'sleep' },
  { id: 'view', name: 'De espaldas', en: 'turn around' },
] as const;

/** The faces (ids: `PhotoFace`); 'auto' = the one that goes with the pose. */
export const PHOTO_FACES = [
  { id: 'auto', name: 'De la pose', en: null },
  { id: 'smile', name: 'Sonrisa', en: 'smile' },
  { id: 'laugh', name: 'Risa', en: 'laugh' },
  { id: 'wink', name: 'Guiño', en: 'wink' },
  { id: 'silly', name: 'Chistosa', en: 'silly' },
  { id: 'love', name: 'Con amor', en: 'love' },
  { id: 'wow', name: '¡Guau!', en: 'amazed' },
  { id: 'surprise', name: 'Sorpresa', en: 'surprised' },
  { id: 'grumpy', name: 'Enojo', en: 'angry' },
  { id: 'sad', name: 'Tristeza', en: 'sad' },
  { id: 'sleepy', name: 'Sueño', en: 'sleepy' },
] as const;

/** The light: the hour that the photo's sky shows (null = the one there is). */
export const PHOTO_LIGHTS = [
  { id: 'now', name: 'Ahora', en: 'now', hour: null },
  { id: 'morning', name: 'Mañana', en: 'morning', hour: 7.4 },
  { id: 'noon', name: 'Mediodía', en: 'noon', hour: 12.5 },
  { id: 'sunset', name: 'Atardecer', en: 'sunset', hour: 17.9 },
  { id: 'evening', name: 'Anochecer', en: 'evening', hour: 20 },
  { id: 'night', name: 'Noche', en: 'night', hour: 21.5 },
] as const;

/** What is said while everybody gets ready. */
export const PHOTO_CHEESE = 'Say cheese!';

/** Words for a photo: a bubble each. The English ones say what they mean when they are touched. */
export interface PhotoWord { id: string; text: string; lang: 'en' | 'es'; es?: string; colors: [string, string]; shape: 'bubble' | 'banner' | 'burst' | 'cloud' }

export const PHOTO_WORDS: readonly PhotoWord[] = [
  { id: 'hello', text: 'Hello!', lang: 'en', es: '¡Hola!', colors: ['#FFFFFF', '#5B4B8A'], shape: 'bubble' },
  { id: 'friends', text: 'Best friends', lang: 'en', es: 'Mejores amigos', colors: ['#FF8FB8', '#FFFFFF'], shape: 'banner' },
  { id: 'wow', text: 'Wow!', lang: 'en', es: '¡Guau!', colors: ['#FFD45C', '#8A3E62'], shape: 'burst' },
  { id: 'love', text: 'I love you', lang: 'en', es: 'Te quiero', colors: ['#FFFFFF', '#E0447E'], shape: 'cloud' },
  { id: 'fun', text: 'So much fun!', lang: 'en', es: '¡Qué divertido!', colors: ['#8FD9C4', '#24555A'], shape: 'banner' },
  { id: 'cute', text: 'So cute!', lang: 'en', es: '¡Qué tierno!', colors: ['#C9B4FF', '#43307A'], shape: 'cloud' },
  { id: 'yay', text: 'Yay!', lang: 'en', es: '¡Bravo!', colors: ['#7CCBFF', '#FFFFFF'], shape: 'burst' },
  { id: 'yummy', text: 'Yummy!', lang: 'en', es: '¡Qué rico!', colors: ['#FFB27A', '#7A3B1E'], shape: 'bubble' },
  { id: 'night', text: 'Good night', lang: 'en', es: 'Buenas noches', colors: ['#4B4FA6', '#FFE58A'], shape: 'cloud' },
  { id: 'letsgo', text: "Let's go!", lang: 'en', es: '¡Vamos!', colors: ['#FF7F6B', '#FFFFFF'], shape: 'burst' },
  { id: 'thanks', text: 'Thank you!', lang: 'en', es: '¡Gracias!', colors: ['#FFFFFF', '#2E7D6B'], shape: 'bubble' },
  { id: 'vacation', text: 'Happy holidays!', lang: 'en', es: '¡Felices vacaciones!', colors: ['#FF9CC8', '#5B2A55'], shape: 'banner' },
  { id: 'birthday', text: 'Happy birthday!', lang: 'en', es: '¡Feliz cumpleaños!', colors: ['#FFE58A', '#8A3E62'], shape: 'banner' },
  { id: 'risa', text: '¡Qué risa!', lang: 'es', colors: ['#FFFFFF', '#C2552E'], shape: 'bubble' },
  { id: 'recuerdo', text: 'Un gran día', lang: 'es', colors: ['#A8E08A', '#2F5A2A'], shape: 'banner' },
];

/** Things for everybody, by their name in the lessons (src/data/lessonThings.ts; `star` is a model's id): the finds of the Álbum and the earned stickers come after them. */
export const PHOTO_THINGS: readonly string[] = [
  'heart', 'star', 'crown', 'ribbon', 'flower', 'rose', 'sunflower', 'balloon', 'rainbow', 'sun', 'moon', 'cloud', 'butterfly', 'ladybug', 'bee', 'snail',
  'frog', 'duck', 'rabbit', 'cat', 'dog', 'owl', 'dolphin', 'turtle', 'cake', 'cupcake', 'ice_cream', 'donut', 'lollipop', 'strawberry', 'cherries', 'pizza', 'popcorn', 'hot_chocolate',
  'gifts', 'teddy_bear', 'soccer_ball', 'kite', 'guitar', 'trophy', 'medal', 'shell', 'starfish', 'boat', 'gem', 'mushrooms', 'snowman', 'camera',
];

/** A name for the photo from the closest place on the island (`IslandSpot.name`), at most this far (m). */
export const PLACE_REACH = 7;
