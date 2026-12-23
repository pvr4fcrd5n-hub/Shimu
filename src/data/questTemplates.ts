/**
 * Island quests ("Aventuras"). The daily picker chooses a few (seeded by day + profile), only on
 * islands the profile has unlocked, never yesterday's. They pay pearls and XP, never stars.
 * Collect goals use find tags (concha, bicho, fruta, flor, tesoro, pez). Visit goals use the spot ids
 * the lead creates on Isla Shimu (see SHIMU_SPOTS). Fish (tag 'pez') only come from fishing
 * (src/core/fishing.ts): a fishing spot holds `CONFIG.fishing.perSpot` catches a day, so a 'pez'
 * Aventura never asks for more than the fishing spots of the islands it needs can hold.
 */
import type { IslandGoal } from '../core/types';
import type { IslandQuestTemplate } from './schema';
import { FIESTA_SEASON } from './items/outfits';

/** Spot ids that exist on Isla Shimu and may be used by 'visit' goals. */
export const SHIMU_SPOTS = [
  'lighthouse', 'fountain', 'pier', 'quest_board', 'orchard', 'garden', 'balloon_deck', 'cafe',
  'library', 'workshop', 'observatory', 'nest_school', 'boutique', 'tiendita', 'sh_games', 'sh_hide', 'sh_maps', 'sh_bee',
] as const;

/**
 * Spot ids of Cumbre Estelar that 'visit' goals may use (fixed: quests and saves use them). Never
 * Cumbre's 'balloon_deck': visit events carry no island, so Isla Shimu's balloon would count too.
 */
export const CUMBRE_SPOTS = [
  'cu_cabin', 'cu_hotspring', 'cu_lookout', 'cu_campfire', 'cu_snowman', 'cu_crystals', 'cu_telescope',
] as const;

/** Spot ids of Laguna Cristal for 'visit' goals. Its three games count when the kid opens them, like the telescope. */
export const LAGUNA_SPOTS = ['la_cave', 'la_islet', 'la_bench', 'la_chimes', 'la_lane'] as const;

/** Spot id of Cayo Coral for 'visit' goals: the drinks stand, counted when the kid opens it. (Never its 'pier' or 'balloon_deck': Isla Shimu has them too.) */
export const CORAL_SPOTS = ['co_aguas'] as const;

/**
 * Mi casita goals (core/quests.ts `RoomGoal`): 'decorate' = put any piece of furniture in your room;
 * 'visit_home' = visit a sibling's casita (only offered when there is a sibling).
 */
const roomGoal = (type: 'decorate' | 'visit_home'): IslandGoal => ({ type });

const FIESTA = FIESTA_SEASON;
const REYES = { from: '01-01', to: '01-06' };

export const QUEST_TEMPLATES: IslandQuestTemplate[] = [
  // ───────── Isla Shimu: collect ─────────
  { id: 'q_shells3', title: 'Junta 3 conchas', subtitle: 'Busca en la playa, cerca del muelle.', icon: 'shell', island: 'shimu',
    goal: { type: 'collect', tag: 'concha', count: 3 } },
  { id: 'q_shells5', title: 'Tesoros de la playa', subtitle: 'Encuentra 5 conchas o estrellas de mar.', icon: 'shell', island: 'shimu',
    goal: { type: 'collect', tag: 'concha', count: 5 }, minLevel: 4 },
  { id: 'q_bugs2', title: 'Encuentra 2 bichitos', subtitle: 'Mira entre las flores del jardín.', icon: 'bug', island: 'shimu',
    goal: { type: 'collect', tag: 'bicho', count: 2 } },
  { id: 'q_bugs4', title: 'Safari de bichitos', subtitle: 'Encuentra 4 bichitos por la isla.', icon: 'bug', island: 'shimu',
    goal: { type: 'collect', tag: 'bicho', count: 4 }, minLevel: 3 },
  { id: 'q_flowers3', title: 'Junta 3 flores', subtitle: 'Un ramito para alguien especial.', icon: 'flower', island: 'shimu',
    goal: { type: 'collect', tag: 'flor', count: 3 } },
  { id: 'q_fruit4', title: 'Junta 4 frutas', subtitle: 'El huerto está lleno hoy.', icon: 'fruit', island: 'shimu',
    goal: { type: 'collect', tag: 'fruta', count: 4 } },
  { id: 'q_treasure1', title: 'Encuentra un tesoro', subtitle: 'Algo brilla por ahí…', icon: 'search', island: 'shimu',
    goal: { type: 'collect', tag: 'tesoro', count: 1 } },

  // ───────── Isla Shimu: garden and orchard ─────────
  { id: 'q_water2', title: 'Riega 2 plantitas', subtitle: 'Tu jardín tiene sed.', icon: 'water', island: 'shimu',
    goal: { type: 'water', count: 2 } },
  { id: 'q_water4', title: 'Jardín feliz: riega 4', subtitle: 'Cada gotita las hace crecer.', icon: 'water', island: 'shimu',
    goal: { type: 'water', count: 4 }, minLevel: 3 },
  { id: 'q_shake3', title: 'Sacude 3 árboles', subtitle: '¿Qué caerá? ¡A ver!', icon: 'tree', island: 'shimu',
    goal: { type: 'shake', count: 3 } },
  { id: 'q_shake5', title: 'Gran cosecha del huerto', subtitle: 'Sacude los 5 árboles del huerto.', icon: 'tree', island: 'shimu',
    goal: { type: 'shake', count: 5 }, minLevel: 5 },

  // ───────── Isla Shimu: visit ─────────
  { id: 'q_visit_lighthouse', title: 'Visita el Faro de Estrellas', subtitle: 'Mira cuánto brilla hoy.', icon: 'lighthouse', island: 'shimu',
    goal: { type: 'visit', spot: 'lighthouse' } },
  { id: 'q_visit_pier', title: 'Saluda al mar desde el muelle', icon: 'pin', island: 'shimu',
    goal: { type: 'visit', spot: 'pier' } },
  { id: 'q_visit_fountain', title: 'Pide un deseo en la fuente', subtitle: 'La fuente de estrella está en la plaza.', icon: 'sparkle', island: 'shimu',
    goal: { type: 'visit', spot: 'fountain' } },
  { id: 'q_visit_library', title: 'Pasa por la biblioteca', subtitle: 'Tula tiene un libro nuevo.', icon: 'book', island: 'shimu',
    goal: { type: 'visit', spot: 'library' }, npc: 'tula' },
  { id: 'q_visit_workshop', title: 'Visita el taller de Castor', subtitle: '¿Qué estará construyendo?', icon: 'hand', island: 'shimu',
    goal: { type: 'visit', spot: 'workshop' }, npc: 'castor' },
  { id: 'q_visit_observatory', title: 'Asómate al observatorio', subtitle: 'La Doctora Luna quiere enseñarte algo.', icon: 'moon', island: 'shimu',
    goal: { type: 'visit', spot: 'observatory' }, npc: 'luna' },
  { id: 'q_visit_nest', title: 'Sube al Nido de Miss Robin', subtitle: 'Hello! Te está esperando.', icon: 'bell', island: 'shimu',
    goal: { type: 'visit', spot: 'nest_school' }, npc: 'robin' },
  { id: 'q_visit_cafe', title: 'Un ratito en el café', subtitle: 'Nana Coco tiene chocolate calientito.', icon: 'heart', island: 'shimu',
    goal: { type: 'visit', spot: 'cafe' }, npc: 'coco' },
  { id: 'q_visit_balloon', title: 'Mira el globo de cerca', subtitle: 'El Capitán Brisa lo está revisando.', icon: 'balloon', island: 'shimu',
    goal: { type: 'visit', spot: 'balloon_deck' }, npc: 'brisa' },
  { id: 'q_visit_boutique', title: 'Curiosea en la boutique', subtitle: 'Hoy hay ropa nueva.', icon: 'shirt', island: 'shimu',
    goal: { type: 'visit', spot: 'boutique' } },
  { id: 'q_visit_tiendita', title: 'Pasa a la Tiendita de Tito', subtitle: 'Tito tiene una historia nueva.', icon: 'shop', island: 'shimu',
    goal: { type: 'visit', spot: 'tiendita' }, npc: 'tito' },
  { id: 'q_visit_garden', title: 'Dale una vuelta a tu jardín', icon: 'seed', island: 'shimu',
    goal: { type: 'visit', spot: 'garden' } },
  { id: 'q_visit_board', title: 'Revisa el tablón de misiones', icon: 'quests', island: 'shimu',
    goal: { type: 'visit', spot: 'quest_board' } },
  { id: 'q_visit_orchard', title: 'Pasea por el huerto', subtitle: 'Huele a naranjas y manzanas.', icon: 'apple', island: 'shimu',
    goal: { type: 'visit', spot: 'orchard' } },
  { id: 'q_visit_games', title: 'Juega en la mesa de juegos', subtitle: 'La Doctora Luna tiene juegos nuevos. ¡Ve a jugar!', icon: 'puzzle', island: 'shimu',
    goal: { type: 'visit', spot: 'sh_games' }, npc: 'luna' },
  { id: 'q_visit_games_think', title: 'Un rato de juegos de pensar', subtitle: 'Parejas, luces y patrones. ¡A pensar con la Doctora Luna!', icon: 'puzzle', island: 'shimu',
    goal: { type: 'visit', spot: 'sh_games' }, npc: 'luna', minLevel: 3 },
  { id: 'q_visit_hide', title: 'Juega a las escondidas', subtitle: 'Miss Robin te espera en la base, junto al Nido.', icon: 'search', island: 'shimu',
    goal: { type: 'visit', spot: 'sh_hide' }, npc: 'robin' },
  { id: 'q_visit_hide_count', title: '¿Dónde se escondieron?', subtitle: 'Cuenta hasta diez en inglés con Miss Robin.', icon: 'eye', island: 'shimu',
    goal: { type: 'visit', spot: 'sh_hide' }, npc: 'robin', minLevel: 3 },
  { id: 'q_visit_maps', title: 'Busca un tesoro', subtitle: 'El Capitán Brisa tiene un mapa junto a su globo.', icon: 'pin', island: 'shimu',
    goal: { type: 'visit', spot: 'sh_maps' }, npc: 'brisa' },
  { id: 'q_visit_maps_steps', title: 'Cuenta tus pasos', subtitle: 'Norte, sur, este, oeste… ¡y a cavar con el Capitán Brisa!', icon: 'search', island: 'shimu',
    goal: { type: 'visit', spot: 'sh_maps' }, npc: 'brisa', minLevel: 3 },
  { id: 'q_visit_bee', title: 'Deletrea con Abecé', subtitle: 'Una abejita te espera junto al estanque.', icon: 'flower', island: 'shimu',
    goal: { type: 'visit', spot: 'sh_bee' }, npc: 'robin' },

  // ───────── Isla Shimu: talk ─────────
  { id: 'q_talk_plaza', title: 'Saluda a 3 amigos', subtitle: 'Nana Coco, Tito y Mimi.', icon: 'heart', island: 'shimu',
    goal: { type: 'talk', npcs: ['coco', 'tito', 'mimi'] } },
  { id: 'q_talk_north', title: 'Ronda de saludos', subtitle: 'Tula, Miss Robin, Castor y Luna.', icon: 'hand', island: 'shimu',
    goal: { type: 'talk', npcs: ['tula', 'robin', 'castor', 'luna'] }, minLevel: 2 },
  { id: 'q_talk_sky', title: 'Noticias del cielo', subtitle: 'Platica con el Capitán Brisa y Mimi.', icon: 'cloud', island: 'shimu',
    goal: { type: 'talk', npcs: ['brisa', 'mimi'] } },

  // ───────── Isla Shimu: deliver ─────────
  { id: 'q_give_tea_tula', title: 'Lleva un tecito a Tula', subtitle: 'Lo venden en la Tiendita.', icon: 'gift', island: 'shimu',
    goal: { type: 'deliver', item: 't_tea', npc: 'tula' }, npc: 'tula' },
  { id: 'q_give_apple_robin', title: 'Una manzana para Miss Robin', subtitle: 'An apple! Búscala en el huerto.', icon: 'apple', island: 'shimu',
    goal: { type: 'deliver', item: 'f_apple', npc: 'robin' }, npc: 'robin' },
  { id: 'q_give_acorn_castor', title: 'Una bellota para Castor', subtitle: 'A veces caen de los árboles.', icon: 'gift', island: 'shimu',
    goal: { type: 'deliver', item: 'f_acorn', npc: 'castor' }, npc: 'castor', minLevel: 3 },
  { id: 'q_give_dollar_luna', title: 'Galleta de mar para Luna', subtitle: 'Búscala en la arena.', icon: 'shell', island: 'shimu',
    goal: { type: 'deliver', item: 'f_sand_dollar', npc: 'luna' }, npc: 'luna', minLevel: 2 },
  { id: 'q_give_orange_coco', title: 'Naranja para Nana Coco', subtitle: 'Para su jugo de la mañana.', icon: 'fruit', island: 'shimu',
    goal: { type: 'deliver', item: 'f_orange', npc: 'coco' }, npc: 'coco' },
  { id: 'q_give_coin_tito', title: 'Tito busca una moneda', subtitle: 'Una moneda antigua para su colección.', icon: 'search', island: 'shimu',
    goal: { type: 'deliver', item: 'f_coin', npc: 'tito' }, npc: 'tito', minLevel: 3 },
  { id: 'q_give_tulip_mimi', title: 'Un tulipán para Mimi', subtitle: 'Crece en los jardines.', icon: 'flower', island: 'shimu',
    goal: { type: 'deliver', item: 'f_tulip', npc: 'mimi' }, npc: 'mimi', minLevel: 2 },
  { id: 'q_give_cupcake_brisa', title: 'Pastelito para el Capitán', subtitle: 'Para el viaje en globo.', icon: 'gift', island: 'shimu',
    goal: { type: 'deliver', item: 't_cupcake', npc: 'brisa' }, npc: 'brisa' },

  // ───────── Isla Shimu: emote and wear ─────────
  { id: 'q_emote_coco', title: 'Baila con Nana Coco', subtitle: 'Un bailecito la pone feliz.', icon: 'music', island: 'shimu',
    goal: { type: 'emote', npc: 'coco' }, npc: 'coco' },
  { id: 'q_emote_tito', title: 'Hazle una porra a Tito', icon: 'sparkle', island: 'shimu',
    goal: { type: 'emote', npc: 'tito' }, npc: 'tito' },
  { id: 'q_emote_mimi', title: 'Saluda a Mimi con alegría', icon: 'hand', island: 'shimu',
    goal: { type: 'emote', npc: 'mimi' }, npc: 'mimi' },
  { id: 'q_emote_castor', title: 'Echa porras a Castor', subtitle: 'Está construyendo algo grande.', icon: 'trophy', island: 'shimu',
    goal: { type: 'emote', npc: 'castor' }, npc: 'castor' },
  { id: 'q_wear_new', title: 'Estrena algo nuevo', subtitle: 'Ponte una prenda que no hayas usado.', icon: 'shirt', island: 'shimu',
    goal: { type: 'wear' } },
  { id: 'q_wear_head', title: 'Ponte un gorro nuevo', icon: 'hat', island: 'shimu',
    goal: { type: 'wear', slot: 'head' } },
  { id: 'q_wear_feet', title: 'Zapatos nuevos, ¡a pasear!', icon: 'outfits', island: 'shimu',
    goal: { type: 'wear', slot: 'feet' }, minLevel: 2 },

  // ───────── Isla Shimu: bigger Aventuras for higher levels ─────────
  { id: 'q_bugs6', title: 'Gran safari de bichitos', subtitle: 'Encuentra 6 bichitos: en flores, pasto y árboles.', icon: 'bug', island: 'shimu',
    goal: { type: 'collect', tag: 'bicho', count: 6 }, minLevel: 6 },
  { id: 'q_give_bouquet_mimi', title: 'Un ramito para Mimi', subtitle: 'Tito vende ramitos de flores. ¡A Mimi le encantan!', icon: 'flower', island: 'shimu',
    goal: { type: 'deliver', item: 't_bouquet', npc: 'mimi' }, npc: 'mimi', minLevel: 6 },
  { id: 'q_shells7', title: 'La playa entera', subtitle: 'Junta 7 conchas, de punta a punta de la playa.', icon: 'shell', island: 'shimu',
    goal: { type: 'collect', tag: 'concha', count: 7 }, minLevel: 8 },
  { id: 'q_give_strawberry_tula', title: 'Fresas para Tula', subtitle: 'Búscalas en la isla o siémbralas en tu huerto.', icon: 'fruit', island: 'shimu',
    goal: { type: 'deliver', item: 'f_strawberry', npc: 'tula' }, npc: 'tula', minLevel: 8 },
  { id: 'q_talk_all', title: 'Saluda a toda la isla', subtitle: 'Platica con los ocho amigos de Isla Shimu.', icon: 'heart', island: 'shimu',
    goal: { type: 'talk', npcs: ['mimi', 'tula', 'castor', 'luna', 'robin', 'brisa', 'tito', 'coco'] }, minLevel: 10 },
  { id: 'q_give_chocolate_coco', title: 'Chocolate para Nana Coco', subtitle: 'Hoy le toca a ella algo calientito.', icon: 'gift', island: 'shimu',
    goal: { type: 'deliver', item: 't_hot_chocolate', npc: 'coco' }, npc: 'coco', minLevel: 12 },
  { id: 'q_water5', title: 'Gran día de huerto', subtitle: 'Riega 5 plantitas. ¡Siembra primero si hace falta!', icon: 'water', island: 'shimu',
    goal: { type: 'water', count: 5 }, minLevel: 15 },
  { id: 'q_fruit8', title: 'Canasta llena de fruta', subtitle: 'Junta 8 frutas: sacude árboles y busca en el huerto.', icon: 'fruit', island: 'shimu',
    goal: { type: 'collect', tag: 'fruta', count: 8 }, minLevel: 15 },

  // ───────── Cayo Coral ─────────
  { id: 'q_coral_shells4', title: 'Conchas del Cayo Coral', subtitle: 'Las pozas de marea esconden muchas.', icon: 'shell', island: 'coral',
    goal: { type: 'collect', tag: 'concha', count: 4 } },
  { id: 'q_coral_fruit3', title: 'Cocos y plátanos', subtitle: 'Junta 3 frutas del cayo.', icon: 'fruit', island: 'coral',
    goal: { type: 'collect', tag: 'fruta', count: 3 } },
  { id: 'q_coral_treasure', title: 'Un tesoro en la marea', subtitle: 'La marea trae sorpresas.', icon: 'search', island: 'coral',
    goal: { type: 'collect', tag: 'tesoro', count: 1 } },
  { id: 'q_coral_talk', title: 'Visita a Olita', subtitle: 'Está en las pozas de marea.', icon: 'heart', island: 'coral',
    goal: { type: 'talk', npcs: ['olita'] }, npc: 'olita' },
  { id: 'q_coral_mango', title: 'Un mango para Olita', icon: 'fruit', island: 'coral',
    goal: { type: 'deliver', item: 'f_mango', npc: 'olita' }, npc: 'olita' },
  { id: 'q_coral_dance', title: 'Baila en la arena con Olita', icon: 'music', island: 'coral',
    goal: { type: 'emote', npc: 'olita' }, npc: 'olita' },
  { id: 'q_coral_shake4', title: 'Sacude los árboles del cayo', subtitle: 'Cocos, mangos y plátanos te esperan arriba.', icon: 'tree', island: 'coral',
    goal: { type: 'shake', count: 4 } },
  { id: 'q_coral_shells6', title: 'Pozas llenas de conchas', subtitle: 'Junta 6 conchas o estrellas de mar.', icon: 'shell', island: 'coral',
    goal: { type: 'collect', tag: 'concha', count: 6 } },
  { id: 'q_coral_fruit5', title: 'Cosecha tropical', subtitle: 'Junta 5 frutas: cocos, mangos o plátanos.', icon: 'fruit', island: 'coral',
    goal: { type: 'collect', tag: 'fruta', count: 5 } },
  { id: 'q_coral_treasure2', title: 'Tesoros del cayo', subtitle: 'Busca 2 tesoros en las esquinas de la playa.', icon: 'search', island: 'coral',
    goal: { type: 'collect', tag: 'tesoro', count: 2 } },
  { id: 'q_coral_dollar_olita', title: 'Galleta de mar para Olita', subtitle: 'Búscala en la arena del cayo.', icon: 'shell', island: 'coral',
    goal: { type: 'deliver', item: 'f_sand_dollar', npc: 'olita' }, npc: 'olita' },
  { id: 'q_coral_coconut_olita', title: 'Un coco para Olita', subtitle: 'Sacude una palmera. ¡Olita lo rueda por la arena!', icon: 'fruit', island: 'coral',
    goal: { type: 'deliver', item: 'f_coconut', npc: 'olita' }, npc: 'olita' },
  { id: 'q_coral_aguas', title: 'Aguas frescas con Nana Coco', subtitle: 'Atiende su puesto en la playa del cayo.', icon: 'glass', island: 'coral',
    goal: { type: 'visit', spot: 'co_aguas' } },

  // ───────── Bosque Susurro ─────────
  { id: 'q_bosque_bugs3', title: 'Bichitos del bosque', subtitle: 'Busca 3 entre los hongos.', icon: 'bug', island: 'bosque',
    goal: { type: 'collect', tag: 'bicho', count: 3 } },
  { id: 'q_bosque_flowers3', title: 'Flores del bosque', subtitle: 'Las campanitas crecen en la sombra.', icon: 'flower', island: 'bosque',
    goal: { type: 'collect', tag: 'flor', count: 3 } },
  { id: 'q_bosque_treasure2', title: 'Tesoros entre hongos', subtitle: 'Encuentra 2 tesoros del bosque.', icon: 'key', island: 'bosque',
    goal: { type: 'collect', tag: 'tesoro', count: 2 } },
  { id: 'q_bosque_talk', title: 'Un cuento con Pino', subtitle: 'Shhh… está por empezar.', icon: 'book', island: 'bosque',
    goal: { type: 'talk', npcs: ['pino'] }, npc: 'pino' },
  { id: 'q_bosque_honey', title: 'Miel para Pino', subtitle: 'Tito vende frascos de miel.', icon: 'gift', island: 'bosque',
    goal: { type: 'deliver', item: 't_honey', npc: 'pino' }, npc: 'pino' },
  { id: 'q_bosque_dance', title: 'Despierta a Pino con un baile', icon: 'music', island: 'bosque',
    goal: { type: 'emote', npc: 'pino' }, npc: 'pino' },
  { id: 'q_bosque_shake4', title: 'Sacude los árboles del bosque', subtitle: 'Sacude 4 árboles frutales. ¡A ver qué cae!', icon: 'tree', island: 'bosque',
    goal: { type: 'shake', count: 4 } },
  { id: 'q_bosque_bugs5', title: 'Alas y lucecitas', subtitle: 'Busca 5 bichitos. Hay luciérnagas en el anillo de hadas.', icon: 'bug', island: 'bosque',
    goal: { type: 'collect', tag: 'bicho', count: 5 } },
  { id: 'q_bosque_flowers5', title: 'Ramo de campanitas', subtitle: 'Junta 5 flores del prado y de la sombra.', icon: 'flower', island: 'bosque',
    goal: { type: 'collect', tag: 'flor', count: 5 } },
  { id: 'q_bosque_fruit4', title: 'Frutas del bosque', subtitle: 'Junta 4 frutas: sacude los árboles frutales.', icon: 'fruit', island: 'bosque',
    goal: { type: 'collect', tag: 'fruta', count: 4 } },
  { id: 'q_bosque_pinecone', title: 'Una piña de pino para Pino', subtitle: 'Caen entre los árboles del bosque.', icon: 'gift', island: 'bosque',
    goal: { type: 'deliver', item: 'f_pinecone', npc: 'pino' }, npc: 'pino' },
  { id: 'q_bosque_cherry_pino', title: 'Cerezas para Pino', subtitle: 'Sacude un cerezo del bosque.', icon: 'fruit', island: 'bosque',
    goal: { type: 'deliver', item: 'f_cherry', npc: 'pino' }, npc: 'pino' },

  // ───────── Pociones de Mora ───────── (brew: the cauldron is on Isla Shimu, in the woods)
  { id: 'q_mora_brew', title: 'Prepara una poción', subtitle: 'Mora te presta su caldero. ¡Blup, blup!', icon: 'sparkle', island: 'shimu',
    goal: { type: 'brew', count: 1 }, npc: 'mora' },
  { id: 'q_mora_brew2', title: 'Prepara 2 pociones', subtitle: 'Junta cositas y llévalas al caldero de Mora.', icon: 'sparkle', island: 'shimu',
    goal: { type: 'brew', count: 2 }, npc: 'mora', minLevel: 4 },
  { id: 'q_mora_flowers3', title: 'Junta 3 flores para Mora', subtitle: 'Para el caldero de Mora. Huelen a gloria.', icon: 'flower', island: 'shimu',
    goal: { type: 'collect', tag: 'flor', count: 3 }, npc: 'mora' },
  { id: 'q_mora_feather', title: 'Lleva una pluma a Mora', subtitle: 'Caen de los árboles. A Mora le encantan.', icon: 'gift', island: 'shimu',
    goal: { type: 'deliver', item: 'f_feather', npc: 'mora' }, npc: 'mora' },

  // ───────── Biblioteca Mágica ───────── (stories are read at the library; runaway books fly over Isla Shimu)
  { id: 'q_tula_story', title: 'Un cuento con Tula', subtitle: 'Lee un cuento en la Biblioteca Mágica.', icon: 'book', island: 'shimu',
    goal: { type: 'story', count: 1 }, npc: 'tula' },
  { id: 'q_tula_story2', title: 'Tarde de cuentos', subtitle: 'Lee 2 cuentos en la Biblioteca Mágica.', icon: 'book', island: 'shimu',
    goal: { type: 'story', count: 2 }, npc: 'tula', minLevel: 4 },
  { id: 'q_mimi_book', title: '¡Se escapó un libro!', subtitle: 'Un libro salió volando. Búscalo y atrápalo.', icon: 'book', island: 'shimu',
    goal: { type: 'book', count: 1 }, npc: 'mimi' },

  // ───────── Cine Luciérnaga ───────── (only offered when that many films can be watched that day; Lumi is no island friend, so no `npc`)
  { id: 'q_cine_film', title: 'Noche de cine', subtitle: 'Ve una película en el Cine Luciérnaga.', icon: 'tv', island: 'shimu',
    goal: { type: 'film', count: 1 } },
  { id: 'q_cine_film2', title: 'Función doble', subtitle: 'Ve 2 películas en el Cine Luciérnaga.', icon: 'tv', island: 'shimu',
    goal: { type: 'film', count: 2 }, minLevel: 5 },

  // ───────── Carrera de Planetitas ─────────
  { id: 'q_race', title: 'Corre una carrera', subtitle: 'Los carritos de Castor están junto a su taller.', icon: 'cart', island: 'shimu',
    goal: { type: 'race', right: 0 }, npc: 'castor' },
  { id: 'q_race_5', title: 'Atrapa 5 burbujas', subtitle: 'Contesta bien 5 burbujas en una carrera.', icon: 'cart', island: 'shimu',
    goal: { type: 'race', right: 5 }, npc: 'castor', minLevel: 3 },

  // ───────── Pesca ───────── (fish only come from the fishing spots: 3 a day at each)
  { id: 'q_fish2', title: 'Pesca 2 peces', subtitle: 'Lanza el anzuelo en el muelle de la isla.', icon: 'fish', island: 'shimu',
    goal: { type: 'collect', tag: 'pez', count: 2 } },
  { id: 'q_coral_fish2', title: 'Peces del arrecife', subtitle: 'Pesca 2 peces en el muelle del cayo.', icon: 'fish', island: 'coral',
    goal: { type: 'collect', tag: 'pez', count: 2 } },
  { id: 'q_coral_fish3', title: 'Pesca 3 peces', subtitle: 'En el muelle de la isla o en el del cayo.', icon: 'fish', island: 'coral',
    goal: { type: 'collect', tag: 'pez', count: 3 } },
  { id: 'q_bosque_fish2', title: 'Peces del estanque', subtitle: 'Pesca 2 en el estanque. ¡Hay renacuajos!', icon: 'fish', island: 'bosque',
    goal: { type: 'collect', tag: 'pez', count: 2 } },
  { id: 'q_bosque_fish4', title: 'Gran día de pesca', subtitle: 'Pesca 4 peces en los muelles o en el estanque.', icon: 'fish', island: 'bosque',
    goal: { type: 'collect', tag: 'pez', count: 4 } },

  // ───────── Cumbre Estelar ───────── (visit goals use the island's own spot ids: CUMBRE_SPOTS)
  { id: 'q_cumbre_flowers3', title: 'Flores de la montaña', subtitle: 'Busca en el prado y entre la nieve.', icon: 'flower', island: 'cumbre',
    goal: { type: 'collect', tag: 'flor', count: 3 } },
  { id: 'q_cumbre_bugs3', title: 'Bichitos de la cumbre', subtitle: 'Luciérnagas y mariposas vuelan en el prado.', icon: 'bug', island: 'cumbre',
    goal: { type: 'collect', tag: 'bicho', count: 3 } },
  { id: 'q_cumbre_fruit3', title: 'Ciruelas y arándanos', subtitle: 'Sacude los árboles del prado, abajo.', icon: 'fruit', island: 'cumbre',
    goal: { type: 'collect', tag: 'fruta', count: 3 } },
  { id: 'q_cumbre_treasure2', title: 'Cosas que brillan', subtitle: 'Sube a las terrazas con nieve y busca bien.', icon: 'sparkle', island: 'cumbre',
    goal: { type: 'collect', tag: 'tesoro', count: 2 } },
  { id: 'q_cumbre_talk', title: 'Saluda a Estela', subtitle: 'Está junto al telescopio, en la cima.', icon: 'heart', island: 'cumbre',
    goal: { type: 'talk', npcs: ['estela'] }, npc: 'estela' },
  { id: 'q_cumbre_ice', title: 'Un cristal para Estela', subtitle: 'Los cristales de hielo están en la nieve.', icon: 'gift', island: 'cumbre',
    goal: { type: 'deliver', item: 'f_ice_crystal', npc: 'estela' }, npc: 'estela' },
  { id: 'q_cumbre_dance', title: 'Baila con Estela', subtitle: 'Háblale en la cima y toca Saludar.', icon: 'music', island: 'cumbre',
    goal: { type: 'emote', npc: 'estela' }, npc: 'estela' },
  { id: 'q_cumbre_telescope', title: 'Mira por el Gran Telescopio', subtitle: 'Sube por el camino de piedra hasta la cima.', icon: 'star', island: 'cumbre',
    goal: { type: 'visit', spot: 'cu_telescope' } },
  { id: 'q_cumbre_hotspring', title: 'Visita la poza tibia', subtitle: 'Está en el prado, a la izquierda. ¡Sale vapor!', icon: 'water', island: 'cumbre',
    goal: { type: 'visit', spot: 'cu_hotspring' } },
  { id: 'q_cumbre_snowman', title: 'Saluda al muñeco de nieve', subtitle: 'Está en la primera terraza, a la derecha.', icon: 'snow', island: 'cumbre',
    goal: { type: 'visit', spot: 'cu_snowman' } },

  // ───────── Laguna Cristal ───────── (visit goals: LAGUNA_SPOTS)
  { id: 'q_laguna_flowers3', title: 'Flores de la laguna', subtitle: 'Busca en la orilla del agua y entre el pasto.', icon: 'flower', island: 'numeros',
    goal: { type: 'collect', tag: 'flor', count: 3 } },
  { id: 'q_laguna_bugs3', title: 'Bichitos que brillan', subtitle: 'Las libélulas vuelan junto al agua.', icon: 'bug', island: 'numeros',
    goal: { type: 'collect', tag: 'bicho', count: 3 } },
  { id: 'q_laguna_fruit3', title: 'Pitayas y tunas', subtitle: 'Sacude los árboles que tienen fruta.', icon: 'fruit', island: 'numeros',
    goal: { type: 'collect', tag: 'fruta', count: 3 } },
  { id: 'q_laguna_treasure2', title: 'Piedras con secreto', subtitle: 'Busca en la arena y cerca de la cueva.', icon: 'sparkle', island: 'numeros',
    goal: { type: 'collect', tag: 'tesoro', count: 2 } },
  { id: 'q_laguna_fish2', title: 'Peces de la laguna', subtitle: 'Pesca 2 en el muelle chiquito.', icon: 'fish', island: 'numeros',
    goal: { type: 'collect', tag: 'pez', count: 2 } },
  { id: 'q_laguna_talk', title: 'Saluda a Cuarzo', subtitle: 'Está junto a su mesa, cerca de su casa.', icon: 'heart', island: 'numeros',
    goal: { type: 'talk', npcs: ['cuarzo'] }, npc: 'cuarzo' },
  { id: 'q_laguna_crystal', title: 'Un cristal para Cuarzo', subtitle: 'Hay puntas de cristal junto a la cueva.', icon: 'gift', island: 'numeros',
    goal: { type: 'deliver', item: 'f_crystal_point', npc: 'cuarzo' }, npc: 'cuarzo' },
  { id: 'q_laguna_dance', title: 'Baila con Cuarzo', subtitle: 'Háblale y toca Saludar. ¡Que no le dé pena!', icon: 'music', island: 'numeros',
    goal: { type: 'emote', npc: 'cuarzo' }, npc: 'cuarzo' },
  { id: 'q_laguna_islet', title: 'Visita el Gran Cristal', subtitle: 'Cruza un puente hasta la islita del centro.', icon: 'star', island: 'numeros',
    goal: { type: 'visit', spot: 'la_islet' } },
  { id: 'q_laguna_cave', title: 'Asómate a la cueva', subtitle: 'Sigue el camino hasta donde brilla la montaña.', icon: 'moon', island: 'numeros',
    goal: { type: 'visit', spot: 'la_cave' } },
  { id: 'q_laguna_geodes', title: '¿Qué habrá adentro?', subtitle: 'Abre geodas en la mesa de Cuarzo.', icon: 'sparkle', island: 'numeros',
    goal: { type: 'visit', spot: 'la_bench' } },
  { id: 'q_laguna_chimes', title: 'Haz cantar los cristales', subtitle: 'Toca una canción. Están del otro lado del agua.', icon: 'note', island: 'numeros',
    goal: { type: 'visit', spot: 'la_chimes' } },
  { id: 'q_laguna_bowling', title: 'Boliche con Cuarzo', subtitle: 'Juega una partida en su pista brillante.', icon: 'ball', island: 'numeros',
    goal: { type: 'visit', spot: 'la_lane' } },

  // ───────── Mi casita ─────────
  { id: 'q_home_decorate', title: 'Estrena un mueble en tu casita', subtitle: 'Entra a tu casita y pon un mueble.', icon: 'sofa', island: 'shimu',
    goal: roomGoal('decorate') },
  { id: 'q_home_visit', title: 'Visita una casita de tu familia', subtitle: 'Mira cómo quedó su cuarto.', icon: 'home', island: 'shimu',
    goal: roomGoal('visit_home') },

  // ───────── Modo foto ───────── (counted when the photo is kept in the Álbum; each only offered when it can be taken)
  { id: 'q_photo', title: 'Toma una foto', subtitle: 'Elige una pose, sonríe y guárdala en tu Álbum.', icon: 'camera', island: 'shimu',
    goal: { type: 'photo' } },
  { id: 'q_photo_friend', title: 'Una foto con un amigo', subtitle: 'Invita a alguien de la isla. Say cheese!', icon: 'camera', island: 'shimu',
    goal: { type: 'photo', with: 'friend' } },
  { id: 'q_photo_group', title: '¡Foto de grupo!', subtitle: 'Invita a tres: amigos, familia, mascota o Lumi.', icon: 'camera', island: 'shimu',
    goal: { type: 'photo', with: 'group' } },
  { id: 'q_photo_pet', title: 'Un retrato con tu mascota', subtitle: 'Busquen juntos la pose más tierna.', icon: 'pet', island: 'shimu',
    goal: { type: 'photo', with: 'pet' } },
  { id: 'q_photo_sibling', title: 'Una foto en familia', subtitle: 'Invita a alguien de tu familia a la foto.', icon: 'hug', island: 'shimu',
    goal: { type: 'photo', with: 'sibling' } },
  { id: 'q_photo_night', title: 'Una foto de noche', subtitle: 'En la cámara, elige la luz de la noche.', icon: 'moon', island: 'shimu',
    goal: { type: 'photo', night: true } },
  { id: 'q_coral_photo', title: 'Postal de Cayo Coral', subtitle: 'Toma una foto con el mar atrás.', icon: 'camera', island: 'coral',
    goal: { type: 'photo', island: 'coral' } },
  { id: 'q_bosque_photo', title: 'Postal del Bosque Susurro', subtitle: 'Toma una foto entre los árboles.', icon: 'camera', island: 'bosque',
    goal: { type: 'photo', island: 'bosque' } },
  { id: 'q_cumbre_photo', title: 'Postal de Cumbre Estelar', subtitle: 'Toma una foto en la nieve. ¡Brrr!', icon: 'camera', island: 'cumbre',
    goal: { type: 'photo', island: 'cumbre' } },
  { id: 'q_laguna_photo', title: 'Postal de Laguna Cristal', subtitle: 'Toma una foto donde todo brilla.', icon: 'camera', island: 'numeros',
    goal: { type: 'photo', island: 'numeros' } },

  // ───────── Fiesta season (Dec 16 – Jan 6) ─────────
  { id: 'q_fiesta_invite', title: 'Invita a todos a la posada', subtitle: 'Nana Coco, Tito, Mimi y el Capitán.', icon: 'mail', island: 'shimu',
    goal: { type: 'talk', npcs: ['coco', 'tito', 'mimi', 'brisa'] }, season: FIESTA },
  { id: 'q_fiesta_ponche', title: 'Ponche para Nana Coco', subtitle: 'El ponche calientito está en la Tiendita.', icon: 'gift', island: 'shimu',
    goal: { type: 'deliver', item: 't_ponche', npc: 'coco' }, npc: 'coco', season: FIESTA },
  { id: 'q_fiesta_tamal', title: 'Un tamal para Castor', subtitle: 'Trabajó mucho decorando la plaza.', icon: 'gift', island: 'shimu',
    goal: { type: 'deliver', item: 't_tamal', npc: 'castor' }, npc: 'castor', season: FIESTA },
  { id: 'q_fiesta_dance', title: 'Baile de posada con Mimi', icon: 'music', island: 'shimu',
    goal: { type: 'emote', npc: 'mimi' }, npc: 'mimi', season: FIESTA },
  { id: 'q_fiesta_tree', title: 'Mira el árbol de la plaza', subtitle: 'Está junto a la fuente, lleno de luces.', icon: 'tree', island: 'shimu',
    goal: { type: 'visit', spot: 'fountain' }, season: FIESTA },
  { id: 'q_fiesta_wear', title: 'Estrena algo para la fiesta', icon: 'sparkle', island: 'shimu',
    goal: { type: 'wear' }, season: FIESTA },
  { id: 'q_fiesta_lights', title: 'Mira el faro de fiesta', subtitle: 'Hoy tiene lucecitas de colores.', icon: 'lighthouse', island: 'shimu',
    goal: { type: 'visit', spot: 'lighthouse' }, season: FIESTA },
  { id: 'q_reyes_rosca', title: 'Rosca para Tula', subtitle: 'Para compartir en Día de Reyes.', icon: 'crown', island: 'shimu',
    goal: { type: 'deliver', item: 't_rosca', npc: 'tula' }, npc: 'tula', season: REYES },
];
