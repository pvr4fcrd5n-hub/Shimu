/**
 * The title screen's pure part: which of its cases shows for the players of this save (tested in
 * tests/ui/title_model.test.ts).
 *
 *   players   someone plays here: their big cards, then the family's players on other devices
 *             as small cards ("juega en otro dispositivo")
 *   parents   linked and nobody plays here (a parents' device): the small cards, a clear
 *             "Zona de papás" and "Este es un dispositivo de papás."
 *   empty     no players at all: "¡Hola! ¿Quién va a jugar?"; "Ya tenemos familia" under
 *             "Crear mi personaje" when the site offers the family cloud and the device is not linked
 */
import type { ProfileCard } from '../../../core/selectors';

export type TitleCase = 'players' | 'parents' | 'empty';

export interface TitleModel {
  case: TitleCase;
  /** Played here (big cards), in roster order. */
  local: ProfileCard[];
  /** Played on another device (small cards), in roster order. */
  elsewhere: ProfileCard[];
  /** "Nuevo jugador" / "Crear mi personaje": the family has room. */
  room: boolean;
  /** "Ya tenemos familia". */
  offerJoin: boolean;
}

export function titleModel(players: ProfileCard[], o: { linked: boolean; offered: boolean; maxPlayers: number }): TitleModel {
  const local = players.filter(p => p.here);
  const elsewhere = players.filter(p => !p.here);
  const kind: TitleCase = local.length ? 'players' : o.linked && elsewhere.length ? 'parents' : 'empty';
  return {
    case: kind,
    local,
    elsewhere,
    room: players.length < o.maxPlayers,
    offerJoin: !o.linked && players.length === 0 && o.offered,
  };
}
