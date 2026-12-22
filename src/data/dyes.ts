/**
 * The paint pots of the Taller de color, six to a row, from pinks to browns.
 *
 * `n` is what a save remembers: never change the number of a colour and never give it to another one.
 * A new colour takes the next free number and may go anywhere in the list.
 */
import type { DyeDef } from './schema';
import { P, X } from './palette';

export const DYES: DyeDef[] = [
  { n: 1, name: 'Algodón de Azúcar', en: 'light pink', hex: X.bubblegum },
  { n: 2, name: 'Rosa Chicle', en: 'pink', hex: P.rose },
  { n: 3, name: 'Rosa Mexicano', en: 'hot pink', hex: X.rosaMexicano },
  { n: 4, name: 'Cereza', en: 'red', hex: X.cherry },
  { n: 5, name: 'Coral', en: 'coral', hex: P.coral },
  { n: 6, name: 'Durazno', en: 'peach', hex: P.peach },

  { n: 7, name: 'Mandarina', en: 'orange', hex: X.tangerine },
  { n: 8, name: 'Oro', en: 'gold', hex: X.gold },
  { n: 9, name: 'Limón', en: 'yellow', hex: P.lemon },
  { n: 10, name: 'Menta', en: 'light green', hex: P.mint },
  { n: 11, name: 'Trébol', en: 'green', hex: P.leaf },
  { n: 12, name: 'Bosque', en: 'dark green', hex: P.moss },

  { n: 13, name: 'Azul Laguna', en: 'turquoise', hex: P.aqua },
  { n: 14, name: 'Mar Profundo', en: 'teal', hex: P.teal },
  { n: 15, name: 'Cielo', en: 'light blue', hex: P.sky },
  { n: 16, name: 'Mezclilla', en: 'blue', hex: X.denim },
  { n: 17, name: 'Noche', en: 'dark blue', hex: X.night },
  { n: 18, name: 'Mora', en: 'dark purple', hex: X.plum },

  { n: 19, name: 'Uva', en: 'purple', hex: P.violet },
  { n: 20, name: 'Lavanda', en: 'light purple', hex: P.lilac },
  { n: 21, name: 'Nube', en: 'white', hex: P.cloud },
  { n: 22, name: 'Malvavisco', en: 'cream', hex: P.cream },
  { n: 23, name: 'Cajeta', en: 'light brown', hex: X.tan },
  { n: 24, name: 'Chocolate', en: 'brown', hex: P.cocoa },
];
