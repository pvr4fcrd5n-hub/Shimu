/**
 * The twelve gems of Laguna Cristal: their names in both languages, a true little fact, and their colours
 * (deep, clear, the colour of their light: the same as the stones of the world, src/engine/kit/cut.ts).
 * Which ones a player has is in core (src/core/geodes.ts).
 */
import type { GemId } from '../core/geodes';

export interface GemWords { es: string; en: string; fact: string; look: readonly [string, string, string] }

export const GEM_WORDS: Record<GemId, GemWords> = {
  ruby: { es: 'Rubí', en: 'ruby', fact: 'El rubí y el zafiro son la misma piedra, en otro color.', look: ['#B80E45', '#FF3F78', '#FF5C8D'] },
  emerald: { es: 'Esmeralda', en: 'emerald', fact: 'Las esmeraldas más famosas del mundo vienen de Colombia.', look: ['#057A50', '#2FDB95', '#3FE0A0'] },
  sapphire: { es: 'Zafiro', en: 'sapphire', fact: 'No todos los zafiros son azules: también hay rosas y amarillos.', look: ['#1B3FBE', '#4C8CFF', '#5B93FF'] },
  amethyst: { es: 'Amatista', en: 'amethyst', fact: 'Es un cuarzo morado, y le gusta crecer dentro de las geodas.', look: ['#6A2BC6', '#C58BFF', '#B27BFF'] },
  topaz: { es: 'Topacio', en: 'topaz', fact: 'En México también hay topacios: en San Luis Potosí.', look: ['#E07F06', '#FFC53A', '#FFC84A'] },
  diamond: { es: 'Diamante', en: 'diamond', fact: 'Es tan duro que solo otro diamante lo puede rayar.', look: ['#9CD6F4', '#F4FCFF', '#D8F4FF'] },
  amber: { es: 'Ámbar', en: 'amber', fact: 'Es resina de árboles de hace millones de años. ¡En Chiapas hay mucho!', look: ['#D86A0C', '#FFCB6B', '#FFA640'] },
  turquoise: { es: 'Turquesa', en: 'turquoise', fact: 'Los mexicas hacían máscaras con pedacitos de turquesa.', look: ['#1FA9A6', '#7CEBE2', '#4FD9D2'] },
  jade: { es: 'Jade', en: 'jade', fact: 'En el México antiguo, el jade valía más que el oro.', look: ['#3FA76B', '#B9F0C6', '#7FDFA0'] },
  opal: { es: 'Ópalo', en: 'opal', fact: 'Guarda todos los colores. En Querétaro hay ópalos de fuego, anaranjados.', look: ['#E9DDF6', '#FFFFFF', '#FFD9F2'] },
  rose_quartz: { es: 'Cuarzo rosa', en: 'rose quartz', fact: 'El cuarzo está por todas partes: ¡hasta en la arena de la playa!', look: ['#EC6FA3', '#FFB9D3', '#FFA9CB'] },
  moonstone: { es: 'Piedra de luna', en: 'moonstone', fact: 'Si la mueves, su luz azul parece flotar por dentro.', look: ['#BFD0FF', '#FFFFFF', '#CFE0FF'] },
};
