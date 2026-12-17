/** Island layouts by id. Islands listed in `islandMeta` without a layout here are "Próximamente". */
import type { IslandId } from '../../core/types';
import type { IslandDef } from '../islandDef';
import { SHIMU } from './shimu';

export const ISLAND_DEFS: Record<IslandId, IslandDef> = {
  shimu: SHIMU,
};

export const islandLayout = (id: IslandId): IslandDef | undefined => ISLAND_DEFS[id];
