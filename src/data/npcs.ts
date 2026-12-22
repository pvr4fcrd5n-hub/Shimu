/**
 * The friends. Eight live on Isla Shimu (docs/GAME_DESIGN.md §7); Olita lives on Cayo Coral and
 * Pino in Bosque Susurro (both use player species, so no new 3D work is needed); Estela, a lamb
 * (friend species `borreguito`), lives on Cumbre Estelar. Mora, a little skunk witch (friend species
 * `zorrillo`), brews potions in the woods of Isla Shimu.
 * Each friend wears their own first friendship piece, so the kid can match them at heart level 3.
 */
import type { NpcDef, NpcId } from '../core/types';
import { FRIEND_PIECES } from './items/outfits';
import { P, X } from './palette';

const wear = (npc: string) => {
  const p = FRIEND_PIECES[npc]!.piece1;
  return { [p.outfit!.slot]: p.id };
};

export const NPC_LIST: NpcDef[] = [
  {
    id: 'tula', name: 'Tula', role: 'Bibliotecaria', subject: 'espanol', island: 'shimu', service: 'library',
    avatar: { species: 'tortuga', fur: P.leaf, belly: P.vanilla, accent: P.moss, eyes: 'oval' },
    outfit: wear('tula'),
    loves: ['t_tea', 'f_strawberry', 'f_feather'],
    voice: 'Tortuga sabia y tranquila. Habla despacito, ama los cuentos y los refranes suaves. "Mmm…"',
  },
  {
    id: 'robin', name: 'Miss Robin', role: 'Maestra del Nido', subject: 'ingles', island: 'shimu',
    avatar: { species: 'petirrojo', fur: X.chestnut, belly: P.coral, accent: P.honey, eyes: 'sparkle' },
    outfit: wear('robin'),
    loves: ['t_cookie', 'f_apple', 'f_cherry'],
    voice: 'Alegre y cantarina. Mezcla palabras sencillas en inglés con su apoyo en español.',
  },
  {
    id: 'castor', name: 'Castor', role: 'Constructor', subject: 'mate', island: 'shimu',
    avatar: { species: 'castor', fur: P.cocoa, belly: P.vanilla, accent: P.peach, eyes: 'dot' },
    outfit: wear('castor'),
    loves: ['f_acorn', 'f_pinecone', 't_concha'],
    voice: 'Entusiasta y práctico. Todo lo cuenta y lo construye "paso a pasito". "¡Manos a la obra!"',
  },
  {
    id: 'luna', name: 'Doctora Luna', role: 'Científica', subject: 'ciencias', island: 'shimu',
    avatar: { species: 'ajolote', fur: P.rose, belly: P.cream, accent: P.berry, eyes: 'sparkle' },
    outfit: wear('luna'),
    loves: ['f_crystal', 'f_fossil', 'f_gem_blue'],
    voice: 'Curiosa y risueña. Comparte datos curiosos verdaderos. "¡Dato curioso!"',
  },
  {
    id: 'coco', name: 'Nana Coco', role: 'Dueña del café', island: 'shimu', service: 'cafe',
    avatar: { species: 'capibara', fur: X.tan, belly: P.vanilla, accent: P.cocoa, eyes: 'sleepy' },
    outfit: wear('coco'),
    loves: ['t_hot_chocolate', 'f_orange', 't_bouquet'],
    voice: 'Abuelita apapachadora y calmada. Celebra cada tarea de la vida real. "Mi cielo", "corazón".',
  },
  {
    id: 'tito', name: 'Tito', role: 'Tendero de la Tiendita', island: 'shimu', service: 'shop',
    avatar: { species: 'mapache', fur: '#B7A9C9', belly: P.cream, accent: P.ink, eyes: 'oval', marking: 'mask' },
    outfit: wear('tito'),
    loves: ['f_coin', 'f_key', 'f_bottle'],
    voice: 'Platicador y chistoso, coleccionista de cosas brillantes. Honesto: nunca presiona a comprar.',
  },
  {
    id: 'brisa', name: 'Capitán Brisa', role: 'Piloto del globo', island: 'shimu', service: 'balloon',
    avatar: { species: 'pelicano', fur: P.cloud, belly: P.cream, accent: P.honey, eyes: 'dot' },
    outfit: wear('brisa'),
    loves: ['f_shell_cone', 'f_feather_blue', 'f_coconut'],
    voice: 'Capitán aventurero. Habla de vientos, nubes y viajes. "¡Viento a favor!"',
  },
  {
    id: 'mimi', name: 'Mimi', role: 'Cartera de la isla', island: 'shimu', service: 'mail',
    avatar: { species: 'colibri', fur: P.aqua, belly: P.mint, accent: P.berry, eyes: 'sparkle' },
    outfit: wear('mimi'),
    loves: ['f_tulip', 'f_rose', 't_bouquet'],
    voice: 'Rapidísima y emocionada, habla en ráfagas. Ama las cartas y las flores. "¡Zum, zum!"',
  },
  {
    id: 'olita', name: 'Olita', role: 'Cuida las pozas de marea', island: 'coral',
    avatar: { species: 'perrito', fur: P.sand, belly: P.cream, accent: P.coral, eyes: 'sparkle', marking: 'patch' },
    outfit: wear('olita'),
    loves: ['f_mango', 'f_sand_dollar', 'f_shell_spiral_pink'],
    voice: 'Energía de playa, salta y ríe. Conoce cada poza del cayo. "¡Qué ola!"',
  },
  {
    id: 'pino', name: 'Pino', role: 'Cuentacuentos del bosque', island: 'bosque',
    avatar: { species: 'osito', fur: X.chestnut, belly: P.vanilla, accent: P.moss, eyes: 'sleepy' },
    outfit: wear('pino'),
    loves: ['t_honey', 'f_pinecone', 'f_mushroom_blue'],
    voice: 'Osito dormilón de voz bajita. Todo lo vuelve cuento. "Shhh… ¿oyes? El bosque susurra."',
  },
  {
    id: 'estela', name: 'Estela', role: 'Cuenta estrellas en la cumbre', island: 'cumbre',
    // fur = wool, belly = face and legs (the species adds pink inner ears and plum hooves)
    avatar: { species: 'borreguito', fur: '#FFF7EC', belly: '#FFE1CF', accent: '#B9A4F0', eyes: 'sparkle' },
    outfit: wear('estela'),
    loves: ['f_ice_crystal', 'f_blueberry', 't_hot_chocolate'],
    voice: 'Borreguita curiosa que cuenta todo: estrellas, escalones, copos. Habla con asombro. "¡Una, dos, tres… mil estrellas!"',
  },
  {
    id: 'cuarzo', name: 'Cuarzo', role: 'Buscador de geodas', island: 'numeros', service: 'geodes',
    // fur = face and belly side, accent = his shell
    avatar: { species: 'armadillo', fur: '#F3CFB2', belly: '#FFF3E2', accent: '#8E9BE4', eyes: 'sparkle' },
    outfit: wear('cuarzo'),
    loves: ['f_crystal_point', 'f_mini_geode', 't_cookie'],
    voice: 'Armadillo tímido y cariñoso. Se hace bolita cuando le da pena, y luego se asoma. Cree que cada piedra guarda una sorpresa. "¿Qué habrá adentro?"',
  },
  {
    id: 'mora', name: 'Mora', role: 'Brujita de las pociones', island: 'shimu', service: 'potions',
    // fur = plum coat, belly = cream belly, stripe and tail tip, accent = berry (nose, paw pads)
    avatar: { species: 'zorrillo', fur: '#6B589C', belly: '#FFF3E4', accent: '#E8709A', eyes: 'sparkle' },
    outfit: { ...wear('mora'), neck: 'o_friend_mora_shawl' },
    loves: ['f_feather', 'f_mushroom', 't_honey'],
    voice: 'Zorrillita brujita, traviesa y muy amable. Presume que sus pociones huelen riquísimo. Nunca cocina animalitos: son sus amigos. "¡Blup, blup, magia!"',
  },
];

export const NPCS: Record<NpcId, NpcDef> = Object.fromEntries(NPC_LIST.map(n => [n.id, n]));
