/**
 * The family cloud's network client (docs/FAMILY_CLOUD.md §4, §5.4, §5.5). The rules live in
 * src/core/cloud (reached only through `game.actions.cloud*` and `selectors.cloud*`); this file only
 * talks to the server and decides WHEN to talk.
 *
 *   const cloud = createCloudClient({ game, fetch, timers, online, visible });
 *   cloud.start();                       // a round now when linked, then on its own
 *   cloud.status.subscribe(s => …);      // the small cloud icon in the parent area
 *   await cloud.join('ABCDE-FGHJK');     // flows return a CloudResult; cloudErrorText() words it
 *
 * Everything is injected so it runs in vitest without a browser. A request never throws: every
 * failure (no network, timeout, an HTTP error, an unreadable answer) becomes a typed result, and
 * every answer's shape is checked before core sees it. An unlinked game never makes a request
 * (not even the ping) until the parent opens the cloud page and the UI calls `available()`.
 * The family code is never logged.
 */
import { CONFIG } from '../core/config';
import type { Game } from '../core/game';
import * as sel from '../core/selectors';
import {
  cloudStatus, formatCode, normalizeCode, packCard, unpackPlayer,
  type CloudClient, type CloudClientState, type CloudClientStatus, type CloudError, type CloudResult, type CloudSyncReport,
} from '../core/cloud';
import type { GameEvent, ProfileId, SaveFile } from '../core/types';

// ───────────── what is injected ─────────────

export interface HttpResponseLike { status: number; text(): Promise<string> }
export interface HttpInit {
  method: string;
  headers: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
  /** Set on the last quick round when the page is hidden (the browser may finish the request). */
  keepalive?: boolean;
  cache?: 'no-store';
}
/** `window.fetch` or a stand-in. */
export type FetchLike = (url: string, init: HttpInit) => Promise<HttpResponseLike>;
export interface CloudTimers { set(fn: () => void, ms: number): unknown; clear(handle: unknown): void }

export interface CloudClientOptions {
  game: Game;
  fetch: FetchLike;
  /** Relative on purpose: the site may be served from a sub-path. */
  base?: string;
  /** Device clock for `lastTryAt` (default: the game's clock). */
  now?: () => number;
  timers: CloudTimers;
  /** navigator.onLine (default: always online). False = do not even try; `wake('online')` retries. */
  online?: () => boolean;
  /** document.visibilityState !== 'hidden' (default: visible). The 2-minute rounds run only while visible. */
  visible?: () => boolean;
}

/** The client plus a few things for the debug API and tests. */
export interface CloudClientImpl extends CloudClient {
  /** Rounds started since creation (tests, debug). */
  readonly roundsRun: number;
  /** Failed tries in a row (the back-off step). */
  readonly failures: number;
  /** Resolves when no round or flow is running or queued (tests, debug). */
  idle(): Promise<void>;
}

// ───────────── answers ─────────────

/** One answer, never thrown. `status` 0 = no answer (no network, or `error: 'timeout'`). */
interface Reply { status: number; json: unknown; error?: 'offline' | 'timeout' | 'garbage' }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isRev = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e12;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

/** `GET /f/<code>`: the top-level shape (rows and commands are checked one by one by core). */
interface Listing { now: number; doc: { rev: number; body?: string }; profiles: Record<string, unknown>[]; commands: unknown[] }
function isListing(j: unknown): j is Listing {
  if (!isObj(j) || !isObj(j.doc) || !isRev(j.doc.rev) || (j.doc.body !== undefined && !isStr(j.doc.body))) return false;
  if (!Array.isArray(j.profiles) || !Array.isArray(j.commands)) return false;
  return j.profiles.every(isObj);
}
interface PlayerReply { id: string; rev: number; at: number; device: string; card: string; data: string }
const isPlayerReply = (j: unknown, id: string): j is PlayerReply =>
  isObj(j) && j.id === id && isRev(j.rev) && isNum(j.at) && isStr(j.device) && isStr(j.card) && isStr(j.data);
const isRevReply = (j: unknown): j is { rev: number } => isObj(j) && isRev(j.rev);
const isDocConflict = (j: unknown): j is { rev: number; body: string } => isObj(j) && isRev(j.rev) && isStr(j.body);

/** The server said the family code is unknown (its own JSON 404, not a page that is missing). */
const isFamilyGone = (r: Reply): boolean => r.status === 404 && isObj(r.json) && r.json.error === 'not_found';

/** A failed answer as a client error. */
function netError(r: Reply): CloudError {
  if (r.status === 0) return 'offline';
  if (r.status === 429) return 'rate_limited';
  if (r.status === 503) return 'unavailable';
  if (r.status === 413) return 'too_large';
  if (r.status === 507) return 'full';
  if (isFamilyGone(r)) return 'not_found';
  return 'server';
}

const IMPORTANT = new Set<GameEvent['type']>([
  'quest_done', 'quest_pending', 'day_complete', 'level_up', 'room_expanded', 'island_unlocked', 'team_goal',
]);

type RoundOutcome =
  | { ok: true; changed: boolean; again: boolean; quiet: CloudError | null }
  | { ok: false; error: CloudError };

const okR = <T>(value: T): CloudResult<T> => ({ ok: true, value });
const failR = <T = never>(error: CloudError): CloudResult<T> => ({ ok: false, error });

// ───────────── the client ─────────────

export function createCloudClient(opts: CloudClientOptions): CloudClientImpl {
  const { game, timers } = opts;
  const base = (opts.base ?? 'api/v1').replace(/\/+$/, '');
  const now = opts.now ?? (() => game.clock.now());
  const online = opts.online ?? (() => true);
  const visible = opts.visible ?? (() => true);
  const get = (): SaveFile => game.store.get();

  let started = false;
  let state: CloudClientState = 'off';
  let lastError: CloudError | null = null;
  let available: boolean | null = null;
  let failures = 0;
  let roundsRun = 0;
  let nextTimer: unknown = null;
  let eventTimer: unknown = null;
  let running: Promise<CloudResult<CloudSyncReport>> | null = null;
  let wanted = false;
  let lastTryAt: number | null = null;
  /** >0 while the client itself runs a game action (its own changes and events trigger nothing). */
  let own = 0;
  /** Bytes the current quick push may still send with `keepalive` (set by `pushQuick`). */
  let keepaliveLeft = 0;
  const offs: (() => void)[] = [];

  // ── status ──
  const listeners = new Set<(s: CloudClientStatus) => void>();
  let cached: CloudClientStatus | null = null;
  let cachedKey = '';
  const compute = (): CloudClientStatus => {
    const save = get();
    const linked = !!save.cloud;
    const problem = save.cloud?.problem ?? null;
    let st: CloudClientState = state;
    if (!linked) st = 'off';
    else if (st === 'off') st = 'idle';
    if (linked && problem === 'gone' && st !== 'syncing') st = 'error';
    return { available, linked, state: st, problem, lastSyncAt: save.cloud?.lastSyncAt ?? null, lastTryAt, lastError, info: cloudStatus(save) };
  };
  const statusGet = (): CloudClientStatus => {
    const s = compute();
    const key = JSON.stringify(s);
    if (cached && key === cachedKey) return cached;
    cached = s;
    cachedKey = key;
    return s;
  };
  const notify = (): void => {
    const prev = cached;
    const s = statusGet();
    if (s === prev) return;
    for (const fn of [...listeners]) {
      try { fn(s); } catch (err) { console.error('[cloud] status listener failed', err); }
    }
  };
  const setState = (s: CloudClientState, err: CloudError | null = lastError): void => {
    state = s;
    lastError = err;
    notify();
  };

  // ── requests ──
  async function call(method: string, path: string, body?: unknown, quick = false): Promise<Reply> {
    const ms = quick ? CONFIG.cloud.quickTimeoutMs : CONFIG.cloud.timeoutMs;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    let handle: unknown = null;
    // the timer is armed before the request leaves
    const timeout = new Promise<Reply>(resolve => {
      handle = timers.set(() => { handle = null; try { ctrl?.abort(); } catch { /* ignore */ } resolve({ status: 0, json: null, error: 'timeout' }); }, ms);
    });
    // x-shimu: the server refuses any request without it (server/api.ts API_HEADER), so a page on
    // another site cannot make the family's own browser spend their address's wrong-code allowance
    const headers: Record<string, string> = { accept: 'application/json', 'x-shimu': '1' };
    let text: string | undefined;
    if (body !== undefined) { text = JSON.stringify(body); headers['content-type'] = 'application/json'; }
    const init: HttpInit = { method, headers, cache: 'no-store' };
    if (text !== undefined) init.body = text;
    if (ctrl) init.signal = ctrl.signal;
    if (quick) {
      // the browser lets a closing page keep about 64 kB of keepalive bodies in flight in all
      const bytes = text === undefined ? 0 : new TextEncoder().encode(text).length;
      if (bytes <= keepaliveLeft) { init.keepalive = true; keepaliveLeft -= bytes; }
    }
    const request = (async (): Promise<Reply> => {
      try {
        const res = await opts.fetch(`${base}/${path}`, init);
        const status = typeof res?.status === 'number' ? res.status : 0;
        let raw = '';
        try { raw = await res.text(); } catch { return { status: 0, json: null, error: 'offline' }; }
        if (!raw) return { status, json: null };
        try { return { status, json: JSON.parse(raw) as unknown }; } catch { return { status, json: undefined, error: 'garbage' }; }
      } catch {
        return { status: 0, json: null, error: 'offline' };
      }
    })();
    const r = await Promise.race([request, timeout]);
    if (handle !== null) { timers.clear(handle); handle = null; }
    return r;
  }

  /** A game action run by the client: what it changes and emits does not trigger another round. */
  function act<T>(f: () => T): T {
    own++;
    try { return f(); } finally { own--; }
  }

  // one flow or round at a time
  let queue: Promise<unknown> = Promise.resolve();
  function exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const p = queue.then(fn, fn);
    queue = p.then(() => undefined, () => undefined);
    return p;
  }

  // ── one round (§4) ──
  async function round(quick: boolean): Promise<RoundOutcome> {
    const req = sel.cloudRequest(get());
    if (!req) return { ok: true, changed: false, again: false, quiet: null };
    roundsRun++;
    const code = req.code;
    const path = (rest = ''): string => `f/${code}${rest}`;
    const pid = (id: string): string => path(`/p/${encodeURIComponent(id)}`);
    /** Still the same link (a direct unlink or join meanwhile ends the round quietly). */
    const still = (): boolean => { const c = sel.cloudRequest(get()); return !!c && c.code === code && c.device === req.device; };
    let changed = false;
    let again = false;
    let quiet: CloudError | null = null;
    const done = (): RoundOutcome => ({ ok: true, changed, again, quiet });

    // 1. the family listing
    const list = await call('GET', `${path()}?${req.query}`, undefined, quick);
    if (!still()) return done();
    if (isFamilyGone(list)) {
      act(() => game.actions.cloudProblem('gone'));
      return { ok: false, error: 'not_found' };
    }
    if (list.status !== 200) return { ok: false, error: netError(list) };
    if (!isListing(list.json)) return { ok: false, error: 'server' };
    const listing = list.json;

    // 2. players whose data changed
    for (const id of sel.cloudNeeds(get(), listing)) {
      const r = await call('GET', pid(id), undefined, quick);
      if (!still()) return done();
      if (r.status === 200 && isPlayerReply(r.json, id)) {
        const row = listing.profiles.find(x => x.id === id);
        if (row && isRev(row.rev) && r.json.rev < row.rev) {
          // older than the listing: an answer kept by a cache (the service worker) and served again.
          // Never taken (it could look like our own claim, or bring back old data): the next round.
          again = true;
        } else if (row) Object.assign(row, { rev: r.json.rev, at: r.json.at, device: r.json.device, card: r.json.card, data: r.json.data });
      } else if (r.status === 404 || r.status === 410) {
        again = true; // deleted meanwhile: the next listing says so
      } else {
        return { ok: false, error: r.status === 200 ? 'server' : netError(r) };
      }
    }

    // 3. pull (atomic)
    const pulled = act(() => game.actions.cloudPull(listing));
    if (!pulled.ok) return { ok: false, error: 'server' };
    const pv = pulled.value;
    if (pv.moved.length || pv.removed.length || pv.refreshed.length || pv.adopted.length || pv.applied || pv.doc === 'merged') changed = true;
    if (pv.again) again = true;

    // 4. uploads (the save is written first: what the server holds is never ahead of storage)
    game.flush();
    for (const u of sel.cloudUploads(get())) {
      if (!still()) return done();
      const r = await call('PUT', pid(u.id), { rev: u.rev, device: req.device, card: u.card, data: u.data }, quick);
      if (!still()) return done();
      const j = r.json;
      if (r.status === 200 && isRevReply(j)) {
        act(() => game.actions.cloudPushed(u.id, j.rev, u.sum));
        changed = true;
      } else if (r.status === 409 || r.status === 410) {
        again = true; // someone else wrote it (or it was deleted): the next round sorts it out
      } else if (r.status === 507 || r.status === 413 || r.status === 404) {
        quiet = netError(r); // the family is full / too big (404: an id the server refuses): nothing to retry now
      } else {
        return { ok: false, error: r.status === 200 ? 'server' : netError(r) };
      }
    }

    // 5. the family document, with the conflict loop
    let docQuiet = false;
    for (let i = 0; i < CONFIG.cloud.docTries; i++) {
      const d = sel.cloudDocPush(get());
      if (!d) break;
      const r = await call('PUT', path('/doc'), d, quick);
      if (!still()) return done();
      const j = r.json;
      if (r.status === 200 && isRevReply(j)) {
        act(() => game.actions.cloudDocPushed(j.rev, d.body));
        changed = true;
        break;
      }
      if (r.status === 409 && isDocConflict(j)) {
        const m = act(() => game.actions.cloudMergeDoc({ rev: j.rev, body: j.body }));
        changed = true;
        if (!m.ok) { docQuiet = true; break; } // newer version (problem 'update') or unreadable
        continue;
      }
      if (r.status === 413) { quiet = 'too_large'; docQuiet = true; break; }
      return { ok: false, error: r.status === 200 || r.status === 409 ? 'server' : netError(r) };
    }
    if (!docQuiet && sel.cloudDocPush(get())) again = true;

    // 6. messages for players on other devices
    const out = sel.cloudOutbox(get());
    let sendQuiet = false;
    for (let i = 0; i < out.length; i += CONFIG.cloud.commandsPerPost) {
      const chunk = out.slice(i, i + CONFIG.cloud.commandsPerPost);
      const r = await call('POST', path('/commands'), { commands: chunk }, quick);
      if (!still()) return done();
      if (r.status === 200 && isObj(r.json)) {
        act(() => game.actions.cloudSent(chunk.map(c => c.id)));
        changed = true;
      } else if (r.status === 507 || r.status === 413 || r.status === 400) {
        quiet = r.status === 400 ? 'server' : netError(r); // the inbox is full: they wait in the outbox
        sendQuiet = true;
        break;
      } else {
        return { ok: false, error: r.status === 200 ? 'server' : netError(r) };
      }
    }

    // 7. confirm what is applied AND uploaded here
    const acks = sel.cloudAcks(get(), listing.commands, listing.profiles);
    for (let i = 0; i < acks.length; i += CONFIG.cloud.acksPerPost) {
      const r = await call('POST', path('/ack'), { ids: acks.slice(i, i + CONFIG.cloud.acksPerPost) }, quick);
      if (!still()) return done();
      if (r.status !== 200) return { ok: false, error: netError(r) };
    }

    // 8. players deleted here
    for (const id of [...(get().cloud?.removed ?? [])]) {
      const r = await call('DELETE', pid(id), undefined, quick);
      if (!still()) return done();
      // 404: an id the server never knew (the family itself answered the listing just now)
      if (r.status === 200 || r.status === 404) { act(() => game.actions.cloudRemoved(id)); changed = true; }
      else return { ok: false, error: netError(r) };
    }

    // work that appeared meanwhile (a child played on, a merged document changed today's lists…)
    if (!again && still()) {
      const s = get();
      if ((!sendQuiet && sel.cloudOutbox(s).length) || (s.cloud?.removed.length ?? 0)) again = true;
      else if (!quiet && sel.cloudUploads(s).length) again = true;
    }
    return done();
  }

  /**
   * The last quick round when the page is hidden: every write leaves in this very tick, before any
   * answer. A closing tab runs nothing after its `pagehide` handler and the microtasks after it, so
   * a round that first waits for the listing sent only that GET and none of the uploads (found by
   * tools/cloud-e2e.mjs). Writing without the listing is safe: a player or document PUT is a
   * compare-and-swap (changed elsewhere → 409, nothing lost) and messages are idempotent by id.
   * Answers that still arrive are recorded; a lost one is our own upload whose answer got lost, which
   * the next full round sorts out (§5.4). Pulling and confirming wait for that round.
   */
  async function pushQuick(): Promise<RoundOutcome> {
    const req = sel.cloudRequest(get());
    if (!req) return { ok: true, changed: false, again: false, quiet: null };
    roundsRun++;
    const path = (rest = ''): string => `f/${req.code}${rest}`;
    const still = (): boolean => { const c = sel.cloudRequest(get()); return !!c && c.code === req.code && c.device === req.device; };
    game.flush();
    const save = get();
    const out = sel.cloudOutbox(save).slice(0, CONFIG.cloud.commandsPerPost);
    const doc = sel.cloudDocPush(save);
    const ups = sel.cloudUploads(save);
    // small ones first: they all fit in the keepalive budget
    keepaliveLeft = 60_000;
    const outP = out.length ? call('POST', path('/commands'), { commands: out }, true) : null;
    const docP = doc ? call('PUT', path('/doc'), doc, true) : null;
    const upP = ups.map(u => call('PUT', path(`/p/${encodeURIComponent(u.id)}`), { rev: u.rev, device: req.device, card: u.card, data: u.data }, true));
    keepaliveLeft = 0;
    let changed = false;
    let error: CloudError | null = null;
    let quiet: CloudError | null = null;
    const failed = (r: Reply): void => {
      if (r.status === 409 || r.status === 410) return; // changed elsewhere: the next round sorts it out
      if (r.status === 507 || r.status === 413 || r.status === 404) { quiet = netError(r); return; }
      error ??= r.status === 200 ? 'server' : netError(r);
    };
    if (outP) {
      const r = await outP;
      if (!still()) return { ok: true, changed, again: false, quiet };
      if (r.status === 200 && isObj(r.json)) { act(() => game.actions.cloudSent(out.map(c => c.id))); changed = true; } else failed(r);
    }
    if (docP && doc) {
      const r = await docP;
      if (!still()) return { ok: true, changed, again: false, quiet };
      const j = r.json;
      if (r.status === 200 && isRevReply(j)) { act(() => game.actions.cloudDocPushed(j.rev, doc.body)); changed = true; } else failed(r);
    }
    for (let i = 0; i < ups.length; i++) {
      const u = ups[i]!;
      const r = await upP[i]!;
      if (!still()) return { ok: true, changed, again: false, quiet };
      const j = r.json;
      if (r.status === 200 && isRevReply(j)) { act(() => game.actions.cloudPushed(u.id, j.rev, u.sum)); changed = true; } else failed(r);
    }
    return error ? { ok: false, error } : { ok: true, changed, again: false, quiet };
  }

  // ── chains of rounds, back-off, timers ──
  function clearNext(): void {
    if (nextTimer !== null) { timers.clear(nextTimer); nextTimer = null; }
  }
  function planNext(ms: number): void {
    clearNext();
    if (!started) return;
    nextTimer = timers.set(() => {
      nextTimer = null;
      if (visible()) kick();
      // hidden: nothing until wake('visible')
    }, ms);
  }
  const backoff = (): number => {
    const list = CONFIG.cloud.backoffMs;
    return list[Math.min(Math.max(failures, 1), list.length) - 1] ?? 300_000;
  };

  /** Rounds in a row (at most roundsMax). `auto` = a timer or an event (a gone family is left alone). */
  async function runChain(auto: boolean, quick = false): Promise<CloudResult<CloudSyncReport>> {
    const save = get();
    if (!save.cloud) { setState('off', null); return okR({ rounds: 0, changed: false }); }
    if (auto && save.cloud.problem === 'gone') { setState('error', 'not_found'); return failR('not_found'); }
    if (!online()) {
      setState('offline', 'offline');
      if (!quick) planNext(CONFIG.cloud.intervalMs);
      return failR('offline');
    }
    lastTryAt = now();
    setState('syncing');
    let rounds = 0;
    let changed = false;
    let quiet: CloudError | null = null;
    let hitMax = false;
    for (;;) {
      wanted = false;
      const r = quick ? await pushQuick() : await round(false);
      rounds++;
      if (!r.ok) {
        if (r.error === 'not_found' && get().cloud?.problem === 'gone') {
          // the server forgot the family: never unlink by itself; stop until the parent decides
          failures = 0;
          clearNext();
          setState('error', 'not_found');
          return failR('not_found');
        }
        failures++;
        setState(r.error === 'offline' ? 'offline' : 'error', r.error);
        if (!quick) planNext(backoff());
        return failR(r.error);
      }
      changed ||= r.changed;
      quiet = r.quiet;
      if (!get().cloud) break;
      if (quick) break;
      if (!r.again && !wanted) break;
      // still work left after roundsMax: try again a little later (never a tight loop)
      if (rounds >= CONFIG.cloud.roundsMax) { hitMax = true; break; }
    }
    failures = 0;
    setState(get().cloud ? 'ok' : 'off', quiet);
    if (!quick) planNext(hitMax ? CONFIG.cloud.backoffMs[0] ?? CONFIG.cloud.intervalMs : CONFIG.cloud.intervalMs);
    return okR({ rounds, changed });
  }

  function startChain(auto: boolean): Promise<CloudResult<CloudSyncReport>> {
    if (running) return running;
    const p = exclusive(() => runChain(auto)).finally(() => { if (running === p) running = null; });
    running = p;
    return p;
  }

  /** A timer or an event wants a round. */
  function kick(): void {
    if (!started || !get().cloud) return;
    if (running) { wanted = true; return; }
    void startChain(true);
  }

  function soon(): void {
    if (!started || !get().cloud || eventTimer !== null) return;
    if (failures > 0 && nextTimer !== null) return; // backing off: the retry carries it
    eventTimer = timers.set(() => { eventTimer = null; kick(); }, CONFIG.cloud.eventDelayMs);
  }

  // ── what triggers a round ──
  let seenFamily: unknown = null;
  let seenOutbox: unknown = null;
  let seenRemoved: unknown = null;
  let seenOrder: unknown = null;
  let seenRoom: unknown = null;
  let seenCoupons: unknown = null;
  let seenLinked = false;
  /** Family settings, a message queued, a player deleted or added, the active player's room or premios. */
  const watch = (save: SaveFile): boolean => {
    const active = save.activeProfile ? save.profiles[save.activeProfile] : undefined;
    const mine = active && save.cloud?.local.includes(active.id) ? active : null;
    const room = mine ? mine.world.room : null;
    const coupons = mine ? mine.coupons : null;
    const moved = save.family !== seenFamily || save.cloud?.outbox !== seenOutbox || save.cloud?.removed !== seenRemoved
      || save.order !== seenOrder || room !== seenRoom || coupons !== seenCoupons;
    seenFamily = save.family; seenOutbox = save.cloud?.outbox; seenRemoved = save.cloud?.removed; seenOrder = save.order;
    seenRoom = room; seenCoupons = coupons;
    return moved;
  };

  function attach(): void {
    watch(get());
    seenLinked = !!get().cloud;
    offs.push(game.bus.on(e => {
      if (own || !IMPORTANT.has(e.type)) return;
      soon();
    }));
    offs.push(game.store.subscribe(save => {
      const linked = !!save.cloud;
      const linkChanged = linked !== seenLinked;
      seenLinked = linked;
      const changed = watch(save);
      if (!own && linked) {
        if (linkChanged) kick(); // linked by a direct action
        else if (changed) soon(); // family settings, a message queued, a player deleted, the room
      }
      if (!linked && linkChanged) { clearNext(); failures = 0; state = 'off'; lastError = null; }
      notify();
    }));
  }

  // ── flows ──
  const linkedReq = () => sel.cloudRequest(get());

  /** Claim `id` on the server for this device, then adopt it (§5.4). */
  async function claim(id: ProfileId, data: (cur: PlayerReply | null) => string | null, force: boolean, card: string | null): Promise<CloudResult> {
    const req = linkedReq();
    if (!req) return failR('not_found');
    const pid = `f/${req.code}/p/${encodeURIComponent(id)}`;
    /** A claim of this flow got no answer: the server may have taken it. */
    let lostPut = false;
    /** Where the player was when this flow first looked (undefined: not looked yet). */
    let firstDevice: string | null | undefined;
    for (let t = 0; t < CONFIG.cloud.claimTries; t++) {
      const cur = await call('GET', pid);
      if (linkedReq()?.code !== req.code) return failR('not_found');
      let row: PlayerReply | null = null;
      if (cur.status === 200) {
        if (!isPlayerReply(cur.json, id)) return failR('server');
        row = cur.json;
        // another device took the player while we were asking (two parents tapped "Traer aquí" at
        // once): say so instead of quietly taking it from them in turn
        if (firstDevice === undefined) firstDevice = row.device;
        else if (!force && row.device !== firstDevice && row.device !== req.device) return failR('moved');
      } else if (cur.status === 410 || !(force && cur.status === 404)) {
        return failR(cur.status === 404 || cur.status === 410 ? 'not_found' : netError(cur));
      }
      const want = data(row);
      if (want === null) return failR('not_found');
      let rev: number;
      if (lostPut && row && row.device === req.device && row.data === want) {
        // our own claim of a moment ago whose answer got lost (only then: an old answer served
        // again by a cache could carry this device's id from a claim long ago)
        rev = row.rev;
      } else {
        const body: Record<string, unknown> = { rev: row?.rev ?? 0, device: req.device, card: card ?? row?.card ?? '', data: want };
        if (force) body.force = true;
        const put = await call('PUT', pid, body);
        if (linkedReq()?.code !== req.code) return failR('not_found');
        if (put.status === 200 && isRevReply(put.json)) rev = put.json.rev;
        else if (put.status === 409) continue; // changed meanwhile: look again
        else if (put.status === 0) { lostPut = true; continue; } // the answer was lost: look again
        else if (put.status === 410) return failR('not_found');
        else return failR(put.status === 200 ? 'server' : netError(put));
      }
      const r = act(() => game.actions.cloudAdopt({ id, rev, data: want }));
      if (!r.ok) return r;
      await runChain(false); // let the family know at once (a failure just retries later)
      return okR(undefined);
    }
    return failR('invalid');
  }

  const client: CloudClientImpl = {
    get roundsRun() { return roundsRun; },
    get failures() { return failures; },
    async idle() {
      for (;;) {
        const q = queue;
        await q;
        if (q === queue) return;
      }
    },
    status: {
      get: statusGet,
      subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    },

    start() {
      if (started) return;
      started = true;
      attach();
      if (get().cloud) { state = 'idle'; kick(); }
      notify();
    },

    stop() {
      started = false;
      clearNext();
      if (eventTimer !== null) { timers.clear(eventTimer); eventTimer = null; }
      for (const off of offs.splice(0)) off();
    },

    syncNow() {
      if (running) return running.then(() => startChain(false));
      return startChain(false);
    },

    soon,

    wake(_why) {
      if (!started || !get().cloud) return;
      if (eventTimer !== null) { timers.clear(eventTimer); eventTimer = null; }
      clearNext();
      kick();
    },

    async hidden() {
      game.flush();
      const save = get();
      const cloud = save.cloud;
      if (!started || !cloud || cloud.problem === 'gone' || running || !online()) return;
      const pending = sel.cloudOutbox(save).length > 0 || cloud.removed.length > 0 || !!sel.cloudDocPush(save) || sel.cloudUploads(save).length > 0;
      if (!pending) return;
      await exclusive(() => runChain(true, true));
    },

    async available() {
      const r = await call('GET', 'ping');
      if (r.status === 0) return failR('offline');
      available = r.status === 200 && isObj(r.json) && r.json.ok === true && r.json.sync === true;
      notify();
      return okR(available);
    },

    create() {
      return exclusive(async () => {
        const save = get();
        if (save.cloud && save.cloud.problem !== 'gone') return failR('already_done');
        if (!online()) return failR('offline');
        game.flush();
        const r = await call('POST', 'families', {});
        if (r.status !== 201 && r.status !== 200) return failR(netError(r));
        const j = r.json;
        const code = isObj(j) ? normalizeCode(j.code) : null;
        if (!code || !isObj(j) || code !== j.code) return failR('server');
        const linked = act(() => game.actions.cloudLink(code));
        if (!linked.ok) return linked;
        available = true;
        const first = await runChain(false);
        return okR({ code, codeText: formatCode(code), synced: first.ok });
      });
    },

    join(raw) {
      return exclusive(async () => {
        const code = normalizeCode(raw);
        if (!code) return failR('bad_code');
        if (get().cloud) return failR('already_done');
        if (!online()) return failR('offline');
        for (let t = 0; t < CONFIG.cloud.claimTries; t++) {
          const list = await call('GET', `f/${code}`);
          if (list.status !== 200) return failR(netError(list));
          if (!isListing(list.json)) return failR('server');
          const listing = list.json;
          let retry = false;
          for (const row of listing.profiles) {
            if (row.deleted === true || !isStr(row.id)) continue;
            const p = await call('GET', `f/${code}/p/${encodeURIComponent(row.id)}`);
            if (p.status === 200 && isPlayerReply(p.json, row.id)) {
              Object.assign(row, { rev: p.json.rev, at: p.json.at, device: p.json.device, card: p.json.card, data: p.json.data });
            } else if (p.status === 404 || p.status === 410) {
              retry = true; // deleted meanwhile: read the family again
              break;
            } else {
              return failR(p.status === 200 ? 'server' : netError(p));
            }
          }
          if (retry) continue;
          const r = act(() => game.actions.cloudJoin({ code, snapshot: listing }));
          if (!r.ok) {
            if (r.error === 'invalid' && t + 1 < CONFIG.cloud.claimTries) continue;
            return r;
          }
          available = true;
          const first = await runChain(false);
          return okR({ ...r.value, synced: first.ok });
        }
        return failR('server');
      });
    },

    bringHere(id) {
      return exclusive(async () => {
        const save = get();
        if (!save.cloud) return failR('not_found');
        if (save.cloud.local.includes(id) && save.profiles[id]) return failR('not_allowed');
        if (save.cloud.removed.includes(id)) return failR('not_found');
        if (!online()) return failR('offline');
        return claim(id, cur => cur?.data ?? null, false, null);
      });
    },

    useParked(id) {
      return exclusive(async () => {
        const p = sel.cloudParked(get(), id);
        if (!p) return failR('not_found');
        const u = unpackPlayer(p.data, id);
        if (!u.ok) return failR(u.why === 'update' ? 'locked' : 'invalid');
        if (!online()) return failR('offline');
        return claim(id, () => p.data, true, packCard(u.value));
      });
    },

    unlink(o) {
      return exclusive(async () => {
        const r = act(() => game.actions.cloudUnlink(o));
        if (r.ok) { clearNext(); failures = 0; setState('off', null); }
        return r;
      });
    },

    deleteFamily(o) {
      return exclusive(async () => {
        const save = get();
        const cloud = save.cloud;
        if (!cloud) return failR('not_found');
        if (Object.keys(cloud.parked).length && o?.discardParked !== true) return failR('not_allowed');
        if (!online()) return failR('offline');
        const r = await call('DELETE', `f/${cloud.code}`);
        if (r.status !== 200 && !isFamilyGone(r)) return failR(netError(r));
        if (get().cloud?.code !== cloud.code) return okR(undefined);
        const u = act(() => game.actions.cloudUnlink({ discardParked: true }));
        if (u.ok) { clearNext(); failures = 0; setState('off', null); }
        return u;
      });
    },
  };
  return client;
}
