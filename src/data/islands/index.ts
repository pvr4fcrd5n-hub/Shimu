/** Island layouts by id. Islands listed in `islandMeta` without a layout here are "Próximamente". */
import type { IslandId } from '../../core/types';
import type { IslandDef } from '../islandDef';
import { BOSQUE } from './bosque';
import { CORAL } from './coral';
import { SHIMU } from './shimu';

export const ISLAND_DEFS: Record<IslandId, IslandDef> = {
  shimu: SHIMU,
  coral: CORAL,
  bosque: BOSQUE,
};

export const islandLayout = (id: IslandId): IslandDef | undefined => ISLAND_DEFS[id];
