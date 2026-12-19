/**
 * The Gran Telescopio's constellations (Cumbre Estelar, "Constelación del día"): 12 real
 * constellations, simplified, in discovery order (easy to harder). docs/GAME_DESIGN.md "Gran Telescopio".
 *
 * Drawing rules (tests/data/constellations.test.ts checks them):
 *  - stars are [x, y] in a 0–1 box, y DOWN, as the sky looks to someone facing it (east on the left);
 *  - the order of `stars` is the order the child joins them: one chain 1 → 2 → … → n;
 *  - `lines` close the shape once the chain is complete (pairs of 0-based star indexes);
 *  - every star stays inside 0.1–0.9 and any two stars are at least 0.2 apart (big fingers);
 *    tight groups (Orion's belt, the Hyades) are stretched a little to keep that.
 *  - shapes follow the real sky (north up); the 0.2 rule bends the tightest ones a little
 *    (best similarity fit: RMS error at most about 0.35 of the figure's radius).
 *  - El Cisne's chain draws its cross with lines that run over Sadr (the middle star): the wing
 *    1 → 2 passes over star 3, then 2 → 3 runs back along it, and 4 → 5 runs over 3 again.
 *
 * Each constellation's Álbum entry is a find item (tag 'constelacion', island cumbre). These
 * items never spawn, never enter the Mochila and cannot be sold or gifted. `find.model` points at
 * an existing model only because the type needs one: nothing draws a constellation in 3D (the
 * Álbum and the telescope draw them as SVG).
 *
 * Ids and item ids are saved in profiles: never rename or reuse one.
 */
import type { ItemDef } from '../core/types';
import type { ConstellationDef } from './schema';

export const CONSTELLATIONS: ConstellationDef[] = [
  {
    id: 'osa_mayor', item: 'f_con_osa_mayor', name: 'La Osa Mayor', english: 'The Great Bear',
    // handle Alkaid → Mizar → Alioth, the bowl Megrez → Phecda → Merak → Dubhe; Dubhe–Megrez closes it
    stars: [[0.1, 0.73], [0.2, 0.52], [0.41, 0.52], [0.6, 0.43], [0.75, 0.58], [0.9, 0.39], [0.85, 0.18]],
    lines: [[6, 3]],
    fact: 'Siete de sus estrellas forman un cucharón gigante.',
  },
  {
    id: 'casiopea', item: 'f_con_casiopea', name: 'La Reina', proper: 'Casiopea', english: 'The Queen',
    // Segin → Ruchbah → Navi → Schedar → Caph: the W
    stars: [[0.1, 0.32], [0.3, 0.64], [0.5, 0.4], [0.7, 0.68], [0.9, 0.38]],
    fact: 'Tiene forma de W. Si la miras de cabeza, parece una M.',
  },
  {
    id: 'cruz_del_sur', item: 'f_con_cruz_del_sur', name: 'La Cruz del Sur', english: 'The Southern Cross',
    // Gacrux → Acrux (the long bar), Acrux → the small Epsilon → Delta, then the crossbar Delta → Mimosa
    stars: [[0.48, 0.1], [0.52, 0.9], [0.72, 0.64], [0.86, 0.36], [0.14, 0.42]],
    fact: 'Es la constelación más pequeña de todas y señala hacia el sur.',
  },
  {
    id: 'orion', item: 'f_con_orion', name: 'El Cazador', proper: 'Orión', english: 'The Hunter',
    // shoulders Bellatrix → Betelgeuse, the belt Alnitak → Alnilam → Mintaka, feet Rigel → Saiph.
    // Shoulders and feet stand wide and the belt is short and in the middle, so the figure reads as
    // the hunter's hourglass (the belt had to stretch to keep its stars 0.2 apart)
    stars: [[0.84, 0.2], [0.14, 0.12], [0.31, 0.59], [0.5, 0.5], [0.69, 0.41], [0.88, 0.88], [0.2, 0.9]],
    lines: [[0, 4], [6, 2]],
    fact: 'Sus tres estrellas en fila son el cinturón del cazador.',
  },
  {
    id: 'lira', item: 'f_con_lira', name: 'El Arpa', proper: 'Lira', english: 'The Harp',
    // Vega, then the little parallelogram Zeta → Sheliak → Sulafat → Delta (closed back to Zeta)
    stars: [[0.8, 0.12], [0.6, 0.3], [0.52, 0.72], [0.22, 0.8], [0.3, 0.38]],
    lines: [[4, 1]],
    fact: 'Vega, su estrella más brillante, es de las que más brillan en el cielo.',
  },
  {
    id: 'cisne', item: 'f_con_cisne', name: 'El Cisne', english: 'The Swan',
    // wing Delta → Gienah (over Sadr) → Sadr → Deneb (tail) → Eta (over Sadr) → Albireo (beak)
    stars: [[0.807, 0.214], [0.113, 0.474], [0.47, 0.34], [0.38, 0.1], [0.56, 0.58], [0.68, 0.9]],
    fact: 'También la llaman la Cruz del Norte por su forma.',
  },
  {
    id: 'leo', item: 'f_con_leo', name: 'El León', proper: 'Leo', english: 'The Lion',
    // the sickle, a backward question mark: Epsilon → Rasalas → Adhafera → Algieba → Regulus (the
    // dot; Eta, between the last two, is left out), then the belly to the hind triangle Chertan →
    // Denebola → Zosma, closed back to Chertan
    stars: [[0.88, 0.36], [0.8, 0.14], [0.6, 0.24], [0.55, 0.46], [0.62, 0.8], [0.32, 0.66], [0.1, 0.64], [0.3, 0.42]],
    lines: [[7, 5]],
    fact: 'Su cabeza parece un signo de interrogación al revés.',
  },
  {
    id: 'tauro', item: 'f_con_tauro', name: 'El Toro', proper: 'Tauro', english: 'The Bull',
    // horn tip Elnath → the V (Epsilon → Delta → Gamma → Theta → Aldebaran) → horn tip Zeta
    stars: [[0.22, 0.12], [0.5, 0.4], [0.7, 0.5], [0.9, 0.68], [0.7, 0.72], [0.5, 0.68], [0.1, 0.52]],
    fact: 'Su ojo es Aldebarán, una estrella grande y anaranjada.',
  },
  {
    id: 'geminis', item: 'f_con_geminis', name: 'Los Gemelos', proper: 'Géminis', english: 'The Twins',
    // Castor's line from his feet (Propus → Tejat → Mebsuta → Castor), then Pollux and down his line
    stars: [[0.89, 0.63], [0.68, 0.63], [0.57, 0.45], [0.19, 0.13], [0.1, 0.32], [0.23, 0.57], [0.41, 0.68], [0.61, 0.85]],
    fact: 'Sus estrellas más brillantes son Cástor y Pólux, los gemelos.',
  },
  {
    id: 'can_mayor', item: 'f_con_can_mayor', name: 'El Perro Grande', proper: 'Can Mayor', english: 'The Great Dog',
    // head → Sirius → front paw Mirzam → Furud → back paw Adhara → Wezen → tail Aludra; Sirius–Wezen is the back
    stars: [[0.46, 0.12], [0.6, 0.32], [0.86, 0.38], [0.84, 0.84], [0.52, 0.88], [0.3, 0.66], [0.1, 0.8]],
    lines: [[1, 5]],
    fact: 'Ahí está Sirio, la estrella más brillante del cielo de noche.',
  },
  {
    id: 'escorpion', item: 'f_con_escorpion', name: 'El Escorpión', english: 'The Scorpion',
    // head Graffias → Dschubba → Antares (the heart) → Tau → Epsilon → Zeta → Sargas → Kappa → stinger Shaula
    stars: [[0.78, 0.1], [0.9, 0.27], [0.68, 0.3], [0.51, 0.42], [0.5, 0.63], [0.45, 0.84], [0.2, 0.9], [0.1, 0.72], [0.29, 0.64]],
    fact: 'Su corazón es Antares, una estrella roja enorme.',
  },
  {
    id: 'pegaso', item: 'f_con_pegaso', name: 'El Caballo con Alas', proper: 'Pegaso', english: 'The Winged Horse',
    // nose Enif → Biham → Homam → the Great Square (Markab → Algenib → Alpheratz → Scheat) → the leg Matar
    stars: [[0.9, 0.62], [0.76, 0.78], [0.58, 0.66], [0.4, 0.56], [0.1, 0.58], [0.1, 0.16], [0.4, 0.18], [0.62, 0.12]],
    lines: [[3, 6]],
    fact: 'Cuatro estrellas forman un gran cuadrado: el cuerpo del caballo.',
  },
];

/** The constellations' Álbum entries (kind 'find', tag 'constelacion'). Rarity 2 for the first six, 3 after. */
export const CONSTELLATION_ITEMS: ItemDef[] = CONSTELLATIONS.map((c, i) => ({
  id: c.item,
  kind: 'find',
  name: c.name,
  desc: c.fact,
  rarity: i < 6 ? 2 : 3,
  sources: ['find'],
  // never drawn in 3D: the model is only there because the type needs one
  find: { tag: 'constelacion', model: 'gem', islands: ['cumbre'], english: c.english },
}));
