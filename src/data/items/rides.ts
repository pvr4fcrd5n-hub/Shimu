/**
 * Paseos (outfit slot `ride`): the things to ride about the islands. Ten are sold in the Boutique's
 * "Para pasear", all of them always there; never in the daily rotation nor in a gift box. One is won. All go
 * equally fast (CONFIG.ride.speed): what changes is how they look and move.
 *
 * Item ids are saved in profiles: never rename or reuse one.
 */
import type { Hex, ItemDef, Rarity } from '../../core/types';
import { RIDE_MODELS } from '../modelKit';

const ride = (id: string, name: string, model: string, rarity: Rarity, price: number, minLevel: number, desc: string, colors: Hex[]): ItemDef => {
  if (!RIDE_MODELS.some(m => m.id === model)) throw new Error(`ride ${id}: unknown model ${model}`);
  return { id, kind: 'outfit', name, desc, rarity, sources: ['shop'], price, minLevel, outfit: { slot: 'ride', model, colors } };
};

/** In the order of the shelf: the ones a new player can save for first. */
export const RIDES: ItemDef[] = [
  ride('o_ride_skate', 'Patineta Caramelo', 'ride_skate', 1, 220, 2, 'Rueda y rueda, con un empujoncito de vez en cuando.', ['#FF9CC0', '#FFF6E4', '#6FD3D8']),
  ride('o_ride_trike', 'Triciclo con Canasta', 'ride_trike', 1, 260, 3, 'Pedales, una campanita y flores en la canasta.', ['#FF9E8A', '#FFF6E4', '#D9B48A', '#7FD494']),
  ride('o_ride_scooter', 'Monopatín Veloz', 'ride_scooter', 1, 300, 4, 'Los listones del manubrio vuelan con el viento.', ['#6FD3D8', '#FFE27A', '#FF9E8A', '#C9B4F4']),
  ride('o_ride_donut', 'Dona Inflable', 'ride_donut', 2, 380, 5, 'Avanza a brinquitos. ¡Boing, boing!', ['#F6CF98', '#FF9CC0', '#FFFFFE']),
  ride('o_ride_leaf', 'Hoja Voladora', 'ride_leaf', 2, 430, 7, 'Planea bajito, con su gota de rocío.', ['#7FD494', '#D6F3A8', '#A8DDF5']),
  ride('o_ride_snail', 'Caracol Turbo', 'ride_snail', 2, 470, 8, 'El caracol más rápido del mundo. Su camino brilla.', ['#FFE0B0', '#C9B4F4', '#FF9CC0']),
  ride('o_ride_bee', 'Abejorro Peludo', 'ride_bee', 2, 520, 10, 'Gordito, suavecito y muy buen volador.', ['#FFD25E', '#7A5548', '#EAF6FF']),
  ride('o_ride_cloud', 'Nube de Paseo', 'ride_cloud', 3, 700, 11, 'Va dormida, pero nunca se pierde.', ['#FFFFFE', '#C6DBF8', '#FFB3CC']),
  ride('o_ride_carpet', 'Alfombra Voladora', 'ride_carpet', 3, 820, 13, 'Ondula en el aire y suelta chispitas doradas.', ['#9B84DC', '#FFD25E', '#FF9CC0']),
  ride('o_ride_moon', 'Luna Creciente', 'ride_moon', 3, 950, 15, 'Se mece como una cuna y deja estrellas.', ['#FFE27A', '#FFF6D2', '#C9B4F4']),
];

/** The last prize of the Pasaporte de inglés, with all its stamps: never sold. */
export const WON_RIDES: ItemDef[] = [
  { id: 'o_ride_suitcase', kind: 'outfit', name: 'Maleta Voladora', desc: 'Ya conoce toda la isla en inglés. Ahora quiere que la lleves a volar.', rarity: 4, sources: ['friend'], outfit: { slot: 'ride', model: 'ride_suitcase', colors: ['#FF8E7E', '#A8643F', '#FFFDF8', '#7C6BD6'] } },
];
