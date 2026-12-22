/** What each kind of character is called, in Spanish and in English: said when it is tapped in a story. */
import type { AnySpeciesId } from '../../core/types';

export const SPECIES_WORDS: Readonly<Record<AnySpeciesId, readonly [string, string]>> = {
  gatito: ['gatito', 'kitten'], conejito: ['conejito', 'bunny'], osito: ['osito', 'bear'], zorrito: ['zorrito', 'fox'],
  ajolote: ['ajolote', 'axolotl'], perrito: ['perrito', 'puppy'], panda: ['panda', 'panda'], unicornio: ['unicornio', 'unicorn'],
  tortuga: ['tortuga', 'turtle'], castor: ['castor', 'beaver'], petirrojo: ['petirrojo', 'robin'], capibara: ['capibara', 'capybara'],
  mapache: ['mapache', 'raccoon'], pelicano: ['pelícano', 'pelican'], colibri: ['colibrí', 'hummingbird'], borreguito: ['borreguita', 'lamb'],
  zorrillo: ['zorrillita', 'skunk'], armadillo: ['armadillo', 'armadillo'],
  pollito: ['pollito', 'chick'], dragoncito: ['dragoncito', 'dragon'], pinguinito: ['pingüinito', 'penguin'], ranita: ['ranita', 'frog'],
};
