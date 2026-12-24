/**
 * Regalos (docs/GAME_DESIGN.md "Regalos"): the papers, ribbons and bows of the wrapping table, what
 * the card and the thank-you can say, and the English word of a present. The rules: src/core/gifts.ts.
 *
 * Ids travel to the other devices and stay in the saves: never rename or reuse one. New papers, ribbons
 * and phrases go at the end (a device that does not know one yet shows the first; the card's words travel written out).
 */
import type { ItemId } from '../core/types';
import type { GiftBow, GiftCatalog, GiftGiver, GiftPaper, GiftRibbon } from './schema';
import { P, X } from './palette';

export const GIFT_PAPERS: GiftPaper[] = [
  { id: 'fresa', name: 'Rayas de Fresa', en: 'pink stripes', pattern: 'rayas', colors: [X.bubblegum, P.cream] },
  { id: 'cielo', name: 'Lunares de Cielo', en: 'blue dots', pattern: 'lunares', colors: [P.sky, P.cloud] },
  { id: 'noche', name: 'Noche de Estrellas', en: 'purple stars', pattern: 'estrellas', colors: [P.violet, P.lemon, P.lilac] },
  { id: 'corazones', name: 'Corazones', en: 'red hearts', pattern: 'corazones', colors: [P.cream, X.cherry, P.rose] },
  { id: 'jardin', name: 'Florecitas', en: 'green flowers', pattern: 'flores', colors: [P.mint, P.cloud, P.honey] },
  { id: 'mar', name: 'Olitas de Mar', en: 'blue waves', pattern: 'olas', colors: [P.aqua, P.cream, P.teal] },
  { id: 'picnic', name: 'Cuadros de Picnic', en: 'orange squares', pattern: 'cuadros', colors: [P.vanilla, X.tangerine] },
  { id: 'fiesta', name: 'Papel Picado', en: 'party paper', pattern: 'papel_picado', colors: [X.rosaMexicano, P.lemon, P.aqua] },
  // the two that only a parent has: whoever finds them at the door knows that it was not a sibling
  { id: 'copos', name: 'Copos de Navidad', en: 'red snowflakes', pattern: 'copos', colors: ['#E4505F', P.cloud, X.gold], parents: true },
  { id: 'coronas', name: 'Noche de Reyes', en: 'golden crowns', pattern: 'coronas', colors: ['#4B4FA6', X.gold, P.cloud], parents: true },
];

/** Regalo sorpresa: who a parent's present can come from. */
export const GIFT_GIVERS: GiftGiver[] = [
  { id: 'papas', name: 'Papás', of: 'tus papás', icon: 'heart', left: 'dejaron', paper: 'corazones', ribbon: 'oro', bow: 'mono', note: 'Te queremos muchísimo.', card: 3, thanked: '¡Mimi les lleva tus gracias a tus papás!' },
  { id: 'santa', name: 'Santa', of: 'Santa', icon: 'santa', left: 'dejó', paper: 'copos', ribbon: 'oro', bow: 'mono', note: '¡Jo, jo, jo! Lo hicimos en el taller, pensando en ti.', card: 2, thanked: '¡Mimi lleva tus gracias hasta el Polo Norte!', day: '12-25' },
  { id: 'reyes', name: 'Los Reyes Magos', of: 'los Reyes Magos', icon: 'crown', left: 'dejaron', paper: 'coronas', ribbon: 'oro', bow: 'rosa', note: 'Venimos de muy lejos para traerte esto. Melchor, Gaspar y Baltasar.', card: 2, thanked: '¡Mimi sigue la estrella para darles las gracias!', day: '01-06' },
  { id: 'abuelos', name: 'Tus abuelos', of: 'tus abuelos', icon: 'hug', left: 'dejaron', paper: 'jardin', ribbon: 'cereza', bow: 'mono', note: 'Un abrazo muy, muy grande.', card: 7, thanked: '¡Mimi les lleva tus gracias a tus abuelos!' },
  { id: 'otro', name: '', of: '', icon: 'gift', left: 'dejó', paper: 'fiesta', ribbon: 'oro', bow: 'mono', note: '¡Sorpresa! Es para ti.', card: 1, thanked: '¡Mimi ya lleva tus gracias!' },
];

export const GIFT_RIBBONS: GiftRibbon[] = [
  { id: 'rosa', name: 'Rosa Mexicano', en: 'hot pink', color: X.rosaMexicano },
  { id: 'oro', name: 'Oro', en: 'gold', color: X.gold },
  { id: 'cereza', name: 'Cereza', en: 'red', color: X.cherry },
  { id: 'menta', name: 'Menta', en: 'light green', color: P.mint },
  { id: 'laguna', name: 'Azul Laguna', en: 'turquoise', color: P.teal },
  { id: 'uva', name: 'Uva', en: 'purple', color: P.violet },
];

export const GIFT_BOWS: GiftBow[] = [
  { id: 'mono', name: 'Moño', en: 'bow' },
  { id: 'rosa', name: 'Rosa', en: 'rose' },
  { id: 'rizos', name: 'Rizos', en: 'curls' },
];

export const GIFTS: GiftCatalog = {
  papers: GIFT_PAPERS,
  givers: GIFT_GIVERS,
  ribbons: GIFT_RIBBONS,
  bows: GIFT_BOWS,
  cards: [
    'Lo vi y pensé en ti.',
    'Para que lo estrenes hoy.',
    '¡Sorpresa! Es para ti.',
    'Porque te quiero mucho.',
    '¡Feliz cumpleaños!',
    'Gracias por jugar conmigo.',
    'Junté mis perlas para ti.',
    'Un abrazo envuelto en papel.',
  ],
  thanks: [
    '¡Me encantó! Muchas gracias.',
    '¡Gracias! Ya es de mis cosas favoritas: {cosa}.',
    '¡Qué sorpresa tan bonita! Te mando un abrazo.',
    '¡Gracias por pensar en mí!',
  ],
};

// ───────────── lookups (the wrapping table, the door, the screens): always something to draw ─────────────

export const giftPaper = (id: string): GiftPaper => GIFT_PAPERS.find(p => p.id === id) ?? GIFT_PAPERS[0]!;
export const giftRibbon = (id: string): GiftRibbon => GIFT_RIBBONS.find(r => r.id === id) ?? GIFT_RIBBONS[0]!;
export const giftBow = (id: string): GiftBow => GIFT_BOWS.find(b => b.id === id) ?? GIFT_BOWS[0]!;

/** The little drawing of each card (same order as `GIFTS.cards`): the screens show it as an icon, the wrapping table on the card itself. */
export const GIFT_EMBLEMS = ['flower', 'sun', 'star', 'heart', 'cake', 'ball', 'pearl', 'hug'] as const;
export type GiftEmblem = (typeof GIFT_EMBLEMS)[number];
export const giftEmblem = (card: number): GiftEmblem => GIFT_EMBLEMS[card] ?? 'flower';

/** The English word of a piece of clothing, by its model. */
const CLOTHES_EN: Record<string, string> = {
  backpack: 'backpack', cape: 'cape', cape_hero: 'cape', guitar: 'guitar', tail_dino: 'tail', wings_bee: 'wings', wings_butterfly: 'wings', wings_fairy: 'wings',
  apron: 'apron', coat_fluffy: 'coat', dress: 'dress', dress_bubble: 'dress', dress_folk: 'dress', gown: 'gown', jacket: 'jacket', onesie: 'pajamas',
  overalls: 'overalls', poncho: 'poncho', raincoat: 'raincoat', shirt: 'T-shirt', spacesuit: 'diving suit', suit_hero: 'hero suit', sweater: 'sweater', tutu: 'tutu',
  vest: 'vest', vest_fringe: 'vest',
  glasses_heart: 'glasses', glasses_round: 'glasses', glasses_star: 'glasses', goggles: 'goggles', mask_hero: 'mask', mustache: 'mustache', shades: 'sunglasses',
  boots: 'boots', boots_cowboy: 'cowboy boots', boots_hero: 'boots', flippers: 'flippers', ice_skates: 'ice skates', sandals: 'sandals', shoes_dance: 'dance shoes',
  shoes_glass: 'glass slippers', slippers: 'slippers', slippers_claw: 'slippers', sneakers: 'sneakers', sneakers_high: 'ankle boots', socks: 'socks',
  balloon: 'balloon', book: 'book', camera_toy: 'camera', cocoa_mug: 'mug', fan: 'fan', flower: 'flower', flower_bunch: 'flowers', guitar_star: 'electric guitar',
  honey_pot: 'honey pot', ice_cream: 'ice cream', kite: 'kite', lantern: 'lantern', lollipop: 'lollipop', maraca: 'maraca', pinwheel: 'pinwheel', surfboard: 'surfboard',
  umbrella: 'umbrella', watering_can: 'watering can',
  earmuffs: 'earmuffs', hair_ribbons: 'braids', hat_antennae: 'antennae', hat_astro: 'helmet', hat_beanie: 'beanie', hat_beret: 'beret', hat_bow: 'bow', hat_cap: 'cap',
  hat_chef: 'baker\'s hat', hat_cowboy: 'cowboy hat', hat_explorer: 'explorer hat', hat_flower_crown: 'flower crown', hat_headphones: 'headphones', hat_moon: 'headband',
  hat_midnight: 'top hat', hat_mushroom: 'mushroom hat', hat_party: 'party hat', hat_sombrero: 'sombrero', hat_sprout: 'sprout', hat_straw: 'straw hat', hat_tiara: 'tiara', hat_winter: 'winter hat',
  hat_wizard: 'wizard hat', hood_dino: 'hood', hood_shark: 'shark hood',
  bowtie: 'bow tie', medal: 'medal', necklace: 'necklace', paliacate: 'bandana', rebozo: 'shawl', scarf: 'scarf', tie: 'tie',
  // Abecé's prizes
  wand_honey: 'honey stick', pack_honeypot: 'honey pot', crown_comb: 'crown',
  // the prizes of the Pasaporte de inglés
  tag_luggage: 'luggage tag', hat_aviator: 'pilot hat', pack_suitcase: 'suitcase', ride_suitcase: 'flying suitcase',
  // the rides (only a parent gives them)
  ride_skate: 'skateboard', ride_trike: 'tricycle', ride_scooter: 'scooter', ride_donut: 'inflatable donut', ride_leaf: 'flying leaf', ride_snail: 'turbo snail',
  ride_bee: 'bumblebee', ride_cloud: 'cloud', ride_carpet: 'flying carpet', ride_moon: 'moon',
};
/** Pieces that are not what their model is called. */
const PIECE_EN: Record<ItemId, string> = { o_nightcap: 'nightcap', o_pajama_stripes: 'pajamas' };

/** The English word of a piece of clothing the shops sell (use `itemEnglish` of src/data: it knows every item). */
export const clothesEnglish = (id: ItemId, model: string): string | undefined => PIECE_EN[id] ?? CLOTHES_EN[model];
