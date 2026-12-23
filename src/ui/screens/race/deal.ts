/**
 * The next race: its questions, who runs, and what the world has to show. What the last races asked and
 * who ran them is kept here while the app is open, so they do not come back at once.
 */
import { CONFIG } from '../../../core/config';
import { raceCart, raceGates, racePlanets, raceRivals, type RaceGate, type RacePlanetId } from '../../../core/race';
import { pet as petOf } from '../../../core/selectors';
import type { NpcId } from '../../../core/types';
import { createRng } from '../../../core/util/rng';
import { RACE_FAVOURITES, RACE_HOST, RACE_NEIGHBOURS, RACE_WORDS } from '../../../data/race';
import type { RaceShow } from '../../../engine/api';
import type { App } from '../../app/context';
import { prefersReducedMotion } from '../../kit';
import { petLookOf } from '../pet/model';

export interface Dealt { planet: RacePlanetId; gates: RaceGate[]; show: RaceShow }

/** How many questions are remembered (three races). */
const KEEP = CONFIG.race.questions * 3;
let asked: string[] = [], ran: NpcId[] = [];

type Needs = Pick<App, 'game' | 'learning'>;

/** Where the player would race now: the last planet that is open and not full yet. */
export function nextPlanet({ game }: Needs): RacePlanetId {
  const s = game.store.get(), p = s.activeProfile ? s.profiles[s.activeProfile] : undefined;
  const open = p ? racePlanets(p).filter(d => d.open) : [];
  return (open.filter(d => d.stars < 3).pop() ?? open[open.length - 1])?.id ?? 'pradera';
}

export function dealRace({ game, learning }: Needs, planet: RacePlanetId): Dealt | null {
  const save = game.store.get(), env = game.env(), p = save.activeProfile ? save.profiles[save.activeProfile] : undefined;
  if (!p) return null;
  const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0, rng = createRng(seed);
  const gates = raceGates(p, { packs: learning.lib.packs().filter(k => !learning.packWaitsFor(p, k.id)), words: RACE_WORDS }, { rng, data: game.data }, planet, asked);
  const cart = raceCart(p);
  const rivals = raceRivals(p, rng, { host: RACE_HOST, favourites: RACE_FAVOURITES, neighbours: RACE_NEIGHBOURS }, cart, ran);
  const pet = petLookOf(petOf(save, env, p.id));
  return {
    planet, gates,
    show: {
      planet, laps: CONFIG.race.laps, seed: seed % 100000, cart, you: { avatar: p.avatar, outfit: p.outfit }, ...(pet && pet.stage !== 'egg' ? { pet: { ...pet, asks: null } } : {}), rivals,
      gates: gates.map(({ options, right }) => ({ options, right })), calm: prefersReducedMotion(),
    },
  };
}

/** This race is being run: its questions and its friends are remembered. */
export function noteRace(d: Dealt): void {
  asked = [...asked, ...d.gates.map(g => g.key)].slice(-KEEP);
  ran = d.show.rivals.map(r => r.npc);
}

// the first race is dealt before its screen opens, so that the world can build it behind the clouds
let waiting: Dealt | null = null;
export const keepDealt = (d: Dealt | null): void => { waiting = d; };
export const takeDealt = (): Dealt | null => { const d = waiting; waiting = null; return d; };
