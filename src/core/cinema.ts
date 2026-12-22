/**
 * Cine Luciérnaga (docs/GAME_DESIGN.md): the open-air cinema of Isla Shimu. A film is a story whose
 * shelf says `film`; it is watched here and never shows in the library.
 *
 *  - One premiere a day: the first film not seen yet, in catalogue order. Once it is finished, the next
 *    one waits for tomorrow. Films already seen can always be watched again.
 *  - The first time pays; watching again pays a little, a few films a day (apart from the stories).
 *  - Seeing every film of the shelf pays its prize once, as the library's shelves do.
 *
 * Films seen are kept with the stories read (`LibraryState.read`).
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { DayKey, ItemId, Profile, ProfileId, Reward, SaveFile } from './types';
import { bumpStat, getProfile } from './common';
import { grantReward } from './economy';
import { newLibraryState, noteAgain, paysAgain, quizOk, shelfPrize, timesRead } from './library';
import { filmsOf, islandEvent, premiereFilm } from './quests';

export { filmsOf, premiereFilm };

export const FILMS_STAT = 'films';

/** What watching the film to the end on `day` pays, without the perfect bonus (empty: watched again already today). */
export function filmPays(p: Profile, id: string, day: DayKey): Reward {
  const C = CONFIG.cinema;
  if (timesRead(p, id) === 0) return { ...C.first };
  return paysAgain(p.library?.rewatched, day, id, C.againPerDay) ? { ...C.again } : {};
}

export interface FilmResult {
  film: string;
  /** First time it was seen: the next new one is tomorrow's. */
  first: boolean;
  /** Times seen, this one included. */
  times: number;
  /** Every question right at the first try (the bonus is only paid the first time). */
  perfect: boolean;
  /** What was really granted. */
  reward: Reward;
  /** The film shelf this one completed: its prize was paid now. */
  shelfDone: string | null;
  /** The prize item given now (null when none, already owned or not in the catalog: then only the box). */
  prize: ItemId | null;
}

/**
 * A film was watched to the end. Fails with `not_found` (unknown player, or not a film), `locked` (not
 * seen yet and not today's) and `invalid` (`right`/`of` are not a possible quiz result).
 */
export function finishFilm(save: SaveFile, ctx: Ctx, profileId: ProfileId, id: string, right: number, of: number): Result<FilmResult> {
  const p = getProfile(save, profileId);
  const film = filmsOf(ctx.data).find(s => s.id === id);
  if (!p || !film) return fail('not_found');
  const first = timesRead(p, id) === 0;
  if (first && premiereFilm(p, ctx.data, ctx.day)?.id !== id) return fail('locked');
  if (!quizOk(right, of)) return fail('invalid');

  const perfect = of > 0 && right === of;
  const reward = filmPays(p, id, ctx.day);
  if (first && perfect) reward.pearls = (reward.pearls ?? 0) + CONFIG.cinema.perfect.pearls;

  const st = p.library ?? (p.library = newLibraryState());
  if (first) st.premiere = { day: ctx.day, id };
  else if (reward.pearls) st.rewatched = noteAgain(st.rewatched, ctx.day, id);
  const times = Math.min(CONFIG.library.maxCount, timesRead(p, id) + 1);
  st.read[id] = { n: times, last: ctx.day, right, of };
  const { shelfDone, prize } = shelfPrize(p, ctx.data, film.shelf, reward);

  const granted = grantReward(save, ctx, p.id, reward, 'friend', film.title);
  bumpStat(p, FILMS_STAT);
  islandEvent(save, ctx, p.id, { type: 'film', film: id });
  return ok({ film: id, first, times, perfect, reward: granted.ok ? granted.value : reward, shelfDone, prize });
}
