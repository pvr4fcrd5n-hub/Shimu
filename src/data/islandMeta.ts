/**
 * Islands for the balloon map. Star prices are profile lifetime stars (docs/GAME_DESIGN.md §10).
 * Islands marked `soon` show as "Próximamente" and can never be unlocked yet.
 */
import type { IslandMeta } from '../core/types';
import { P } from './palette';

export const ISLANDS: IslandMeta[] = [
  { id: 'shimu', name: 'Isla Shimu', tagline: 'Tu casita, tus amigos y el Faro de Estrellas.', stars: 0, accent: P.rose },
  { id: 'coral', name: 'Cayo Coral', tagline: 'Pozas de marea, arena tibia y una caracola gigante.', stars: 12, accent: P.aqua },
  { id: 'bosque', name: 'Bosque Susurro', tagline: 'Hongos gigantes y árboles que cuentan cuentos.', stars: 40, accent: P.moss },
  { id: 'cumbre', name: 'Cumbre Estelar', tagline: 'Un monte para ver las estrellas muy de cerca.', stars: 130, accent: P.violet, soon: true },
  { id: 'numeros', name: 'Laguna Cristal', tagline: 'Una laguna de piedras que brillan.', stars: 280, accent: P.honey, soon: true },
];
