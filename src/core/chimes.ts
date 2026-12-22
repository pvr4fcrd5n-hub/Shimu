/**
 * Cristales que cantan (docs/GAME_DESIGN.md "Cristales que cantan"): fourteen songs, the echo and free play on
 * the eight crystals of Laguna Cristal (1 = do, the tallest … 8 = the high do).
 *
 *  - Three songs are open; every other song finished opens one more. A wrong crystal costs nothing: the
 *    misses only say how many stars the song gets (1 for finishing it, 3 without a miss). Stars never go down.
 *  - The first song finished on a game day pays `CONFIG.games.daily`; so does an echo of `echo.prizeAt` notes when
 *    no song did. Boxes the first time that 4, 8 and 14 songs are done.
 *  - The melodies of the echo walk on the scale in small steps and come to rest on 1, 3, 5 or 8.
 *
 * No save field of its own:
 *   stats['song:<id>']            best stars of a song (0-3)
 *   stats['song:eco']             the longest echo (notes)
 *   stats['song:box']             the last step of `songBoxes` whose box was given
 *   stats.songs                   songs finished ever (again counts)
 *   world.collected['game:chimes'] the day today's prize was paid
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result, type Rng } from './ctx';
import type { DayKey, Profile, ProfileId, ProfileStage, Reward, SaveFile } from './types';
import { bumpStat, getProfile } from './common';
import { grantReward } from './economy';

const C = CONFIG.chimes;

/** Saved keys. Never change their shape: saves hold them. */
export const SONGS_STAT = 'songs';
export const ECHO_STAT = 'song:eco';
export const songKey = (id: string): string => `song:${id}`;
export const CHIMES_PAID = 'game:chimes';
const BOX_STAT = 'song:box';
const BOX_STEPS = Object.keys(C.songBoxes).map(Number).sort((a, b) => a - b);

const whole = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

// ───────────────────────────── songs ─────────────────────────────

export const songStars = (p: Profile, id: string): number => whole(p.stats[songKey(id)], 3);
export const songsDone = (p: Profile): number => C.songs.filter(id => songStars(p, id) > 0).length;
/** One star for finishing, two with few misses, three with none. */
export const starsFor = (misses: number): 1 | 2 | 3 => (misses <= C.missesAt[1] ? 3 : misses <= C.missesAt[0] ? 2 : 1);

export interface SongInfo { id: string; /** Best so far, 0-3. */ stars: number; open: boolean }
/** All of them in order. A song that was ever finished stays open. */
export function songList(p: Profile): SongInfo[] {
  const open = C.open + songsDone(p);
  return C.songs.map((id, i) => { const stars = songStars(p, id); return { id, stars, open: i < open || stars > 0 }; });
}

export interface ChimesInfo {
  songs: SongInfo[];
  done: number;
  /** The longest echo, in notes. */
  echo: number;
  paidToday: boolean;
  daily: Reward;
  /** How many songs give the next box (null: all given). */
  nextBox: number | null;
}
export function chimesInfo(p: Profile, day: DayKey): ChimesInfo {
  const done = songsDone(p);
  return {
    songs: songList(p), done, echo: whole(p.stats[ECHO_STAT], C.echo.to), paidToday: p.world.collected[CHIMES_PAID] === day,
    daily: { pearls: CONFIG.games.daily.pearls, xp: CONFIG.games.daily.xp },
    nextBox: BOX_STEPS.find(n => n > done) ?? null,
  };
}

/** Today's prize, if nobody took it yet (and marks it as taken). */
function daily(p: Profile, day: DayKey): Reward {
  if (p.world.collected[CHIMES_PAID] === day) return {};
  p.world.collected[CHIMES_PAID] = day;
  return { pearls: CONFIG.games.daily.pearls, xp: CONFIG.games.daily.xp };
}

export interface SongResult {
  song: string;
  stars: 1 | 2 | 3;
  /** Its best stars before this time. */
  before: number;
  /** Songs that opened now. */
  opened: string[];
  /** Exactly what was paid. */
  reward: Reward;
}

/** A song was played to its end. `locked`: it is not open yet. */
export function finishSong(save: SaveFile, ctx: Ctx, profileId: ProfileId, end: { song: string; misses: number }): Result<SongResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const info = songList(p).find(x => x.id === end.song);
  if (!info || !Number.isInteger(end.misses) || end.misses < 0) return fail('invalid');
  if (!info.open) return fail('locked');

  const was = new Set(songList(p).filter(x => x.open).map(x => x.id)), stars = starsFor(end.misses);
  if (stars > info.stars) p.stats[songKey(end.song)] = stars;
  bumpStat(p, SONGS_STAT);
  // (every step that was reached and not given yet: two devices of the family may have joined their songs)
  const reward = daily(p, ctx.day), given = whole(p.stats[BOX_STAT], Infinity), due = BOX_STEPS.filter(n => n > given && n <= songsDone(p));
  if (due.length) { reward.boxes = due.flatMap(n => C.songBoxes[n]!); p.stats[BOX_STAT] = due[due.length - 1]!; }
  const paid = Object.keys(reward).length ? grantReward(save, ctx, p.id, reward, 'other', 'Cristales que cantan') : null;
  return ok({ song: end.song, stars, before: info.stars, opened: songList(p).filter(x => x.open && !was.has(x.id)).map(x => x.id), reward: paid?.ok ? paid.value : reward });
}

// ───────────────────────────── the echo ─────────────────────────────

/** Where a melody comes to rest: the notes of the chord of do. */
export const RESTS: readonly number[] = [1, 3, 5, 8];
/** Every crystal is in the melodies of `stage` from this many notes on. */
export const echoPool = (stage: ProfileStage, length: number): readonly number[] => (stage === 'peque' && length < C.echo.allFrom ? C.echo.first : [1, 2, 3, 4, 5, 6, 7, 8]);

/**
 * The melody of a round of `length` notes. It begins as the one before (all of it but its last note), so that
 * what was learned helps; then it goes on by small steps and comes to rest on a note of the chord.
 */
export function echoMelody(length: number, before: readonly number[], stage: ProfileStage, rng: Rng): number[] {
  const pool = echoPool(stage, length), n = Math.min(C.echo.to, Math.max(1, Math.floor(length)));
  const walk = (head: readonly number[]): number[] | null => {
    if (head.length === n) return RESTS.includes(head[n - 1]!) ? [...head] : null;
    const last = head[head.length - 1], prev = head[head.length - 2];
    let next: readonly number[];
    if (last === undefined) next = pool.filter(k => RESTS.includes(k) && k < 8);
    else {
      // neighbours in the pool (the crystals next to it, or the next one but one); the same one twice, never three times
      const at = pool.findIndex(k => k >= last), far = pool.length > 4 ? 2 : 1;
      next = pool.filter((k, i) => Math.abs(i - at) <= far && !(k === last && prev === last) && !(k === prev && head[head.length - 3] === last));
    }
    // going on the same way is the likeliest: that is what makes it a tune
    const way = last !== undefined && prev !== undefined ? Math.sign(last - prev) : 0;
    const order = rng.shuffle(next).map(k => ({ k, w: rng.next() + (last !== undefined && way !== 0 && Math.sign(k - last) === way ? 0.35 : 0) - (k === last ? 0.45 : 0) })).sort((a, b) => b.w - a.w);
    for (const { k } of order) { const m = walk([...head, k]); if (m) return m; }
    return null;
  };
  const head = before.slice(0, Math.max(0, Math.min(before.length - 1, n - 1)));
  return walk(head) ?? walk([]) ?? RESTS.slice(0, n);
}

/** A round of the echo was repeated well: its length is remembered, and it may be today's prize. */
export function finishEcho(save: SaveFile, ctx: Ctx, profileId: ProfileId, length: number): Result<{ best: number; record: boolean; reward: Reward }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (!Number.isInteger(length) || length < C.echo.from || length > C.echo.to) return fail('invalid');
  const was = whole(p.stats[ECHO_STAT], C.echo.to);
  if (length > was) p.stats[ECHO_STAT] = length;
  const reward = length >= C.echo.prizeAt ? daily(p, ctx.day) : {};
  const paid = Object.keys(reward).length ? grantReward(save, ctx, p.id, reward, 'other', 'Cristales que cantan') : null;
  return ok({ best: Math.max(was, length), record: length > was, reward: paid?.ok ? paid.value : reward });
}
