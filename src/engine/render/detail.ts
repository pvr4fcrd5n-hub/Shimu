/**
 * How much detail the picture has on this device ("Auto" in the settings). It watches how long the frames take. When they
 * take too long it lowers the detail one step at a time, and at the bottom it asks what that was good for: a tablet that is
 * saving its battery shows 30 frames a second whatever is drawn, and would only lose its looks, so it gets them back. What
 * was settled is remembered on the device; now and then it tries one step up, only while the island changes and nobody can
 * see it happen. Pure: no clock and no DOM (tests/data/detail.test.ts).
 */
export type Detail = 'low' | 'medium' | 'high';
const STEPS: readonly Detail[] = ['low', 'medium', 'high'];

export interface DetailMemory {
  /** The rules it was settled with: after a change that makes the picture cheaper, every device tries again. */
  v: number;
  q: Detail;
  /** ms a frame takes here whatever is drawn (0 = not known). */
  floor: number;
  /** When (ms since 1970). */
  at: number;
}
export const DETAIL_RULES = 1;
const DAY = 86_400_000;

/** A frame longer than this is slow (60 a second are 16.7 ms; 30 are 33.3). */
const SLOW = 27;
/** As fast as the screen goes: there may be room for more. */
const EASY = 19;
/** Seconds of play each judgement looks at, and seconds that do not count after a change. */
const WINDOW = 2.5, SETTLE = 1.2;
/** Under this share of the time it is worth it (otherwise the looks come back). */
const WORTH = 0.85;
/** A step up: not before these seconds at full speed, and so many times while the game is open. */
const CLIMB_AFTER = 180, CLIMBS = 2;
/** A lowered device tries again from one step up after this long. */
const AGAIN = 7 * DAY;

const lower = (q: Detail): Detail => STEPS[Math.max(0, STEPS.indexOf(q) - 1)]!;
const upper = (q: Detail): Detail => STEPS[Math.min(STEPS.length - 1, STEPS.indexOf(q) + 1)]!;

export function readDetail(text: string | null): DetailMemory | null {
  if (!text) return null;
  try {
    const m = JSON.parse(text) as Partial<DetailMemory> | null;
    if (!m || m.v !== DETAIL_RULES || !STEPS.includes(m.q as Detail) || typeof m.at !== 'number') return null;
    return { v: DETAIL_RULES, q: m.q as Detail, floor: typeof m.floor === 'number' && m.floor > 0 && m.floor < 200 ? m.floor : 0, at: m.at };
  } catch { return null; }
}

export class DetailKeeper {
  /** The detail that should be on the screen now. */
  q: Detail = 'high';
  /** What this device was found to give whatever is drawn, in ms a frame (0 = not known). */
  floor = 0;
  /** ms a frame takes lately (the middle one of the last judgement; 0 = not known yet). */
  ms = 0;
  /** What must be remembered, once: null when nothing changed since the last look. */
  private news: DetailMemory | null = null;
  private frames: number[] = [];
  private span = 0;
  private wait = SETTLE;
  /** How long a frame took at each step on the way down. */
  private seen: Partial<Record<Detail, number>> = {};
  /** The step it came from, while a step up is being tried. */
  private from: Detail | null = null;
  private climbs = 0;
  /** Seconds at full speed since the last change. */
  private easy = 0;

  constructor(memory: DetailMemory | null, private now: () => number) {
    if (!memory) return;
    this.q = memory.q; this.floor = memory.floor;
    if (memory.q !== 'high' && now() - memory.at > AGAIN) this.climb();
  }

  /** One drawn frame that took `ms`. Returns true when `q` changed (never when somebody else chooses the detail: `auto` false). */
  frame(ms: number, auto = true): boolean {
    if (!(ms > 0)) return false;
    if (ms > 250) { this.frames = []; this.span = 0; return false; } // the page was away, or something big was being made
    const s = ms / 1000;
    if (this.wait > 0) { this.wait -= s; return false; }
    this.frames.push(ms); this.span += s;
    if (this.span < WINDOW) return false;
    const mid = this.frames.sort((a, b) => a - b)[this.frames.length >> 1]!, span = this.span;
    this.frames = []; this.span = 0; this.ms = mid;
    return auto && this.judge(mid, span);
  }

  /** The picture changes altogether now (another island): a good moment to try a step up. Returns true when `q` changed. */
  scene(): boolean {
    this.frames = []; this.span = 0; this.wait = Math.max(this.wait, SETTLE);
    if (this.q === 'high' || this.from || this.climbs >= CLIMBS || this.easy < CLIMB_AFTER) return false;
    this.climb();
    return true;
  }

  /** What to write down on the device, if something was settled since the last call. */
  settled(): DetailMemory | null { const n = this.news; this.news = null; return n; }

  private judge(ms: number, span: number): boolean {
    // the battery is no longer being saved: the floor is gone
    if (this.floor && ms < this.floor * 0.7) { this.floor = 0; this.write(); }
    if (ms <= Math.max(SLOW, this.floor * 1.2)) {
      this.easy = ms <= EASY ? this.easy + span : 0;
      if (this.from) { this.from = null; this.write(); } // the step up holds
      else if (this.seen.high ?? this.seen.medium) this.write(); // the step down was enough
      this.seen = {};
      return false;
    }
    this.easy = 0;
    if (this.from) { const back = this.from; this.from = null; this.climbs = CLIMBS; this.set(back); this.write(); return true; }
    this.seen[this.q] = ms;
    if (this.q !== 'low') { this.set(lower(this.q)); return true; }
    // at the bottom and still slow: the best looks that are about as fast as this
    const best = [...STEPS].reverse().find(q => this.seen[q] !== undefined && this.seen[q]! * WORTH <= ms)!;
    const told = this.seen[best]!, came = Object.keys(this.seen).length > 1;
    this.seen = {};
    if (best !== 'low') { this.floor = told; this.set(best); this.write(); return true; }
    if (came) this.write();
    return false;
  }

  private climb(): void { this.climbs++; this.from = this.q; this.set(upper(this.q)); }
  private set(q: Detail): void { this.q = q; this.wait = SETTLE; this.easy = 0; }
  private write(): void { this.news = { v: DETAIL_RULES, q: this.q, floor: Math.round(this.floor * 10) / 10, at: this.now() }; }
}
