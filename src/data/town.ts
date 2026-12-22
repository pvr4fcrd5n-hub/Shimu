/**
 * The town's projects: names and words (Spanish, Mexico). What each stage costs is in CONFIG.town
 * (src/core/config.ts); the rules are in src/core/town.ts. Another project = one more entry here, its
 * costs there, a model with a `stage` and a spot on an island.
 */
import type { TownId } from '../core/town';

export interface TownStage {
  name: string;
  /** What its pearls are for. */
  about: string;
  /** What is said when it is finished, and Castor's words. */
  done: string;
  cheer: string;
}
export interface TownProject { id: TownId; island: 'shimu'; spot: string; prop: string; name: string; builder: 'castor'; stages: TownStage[] }

export const TOWN_PROJECTS: Record<TownId, TownProject> = {
  wheel: {
    id: 'wheel', island: 'shimu', spot: 'sh_wheel', prop: 'town_wheel', builder: 'castor',
    name: 'La Rueda de la Fortuna',
    stages: [
      { name: 'Los cimientos', about: 'Para que no se mueva ni tantito.', done: '¡Ya están los cimientos!', cheer: '¡Quedaron fuertes, fuertes!' },
      { name: 'El armazón', about: 'La rueda grande y sus patas.', done: '¡Ya está el armazón!', cheer: '¡Miren qué alta!' },
      { name: 'Las cabinas', about: 'Ocho, y ninguna se parece a otra.', done: '¡Ya están las cabinas!', cheer: '¡Ocho cabinas! ¿Cuál te gusta más?' },
      { name: 'Las luces', about: 'Muchas luces, para que baile de noche.', done: '¡Lista la Rueda!', cheer: '¡Ya gira! ¡La hicimos en familia!' },
    ],
  },
};
