/**
 * Test rig for the family-cloud network client (src/app/cloud.ts): the REAL server, exactly as it
 * goes online (the Worker of server/cloudflare.ts and its Durable Object, whose storage is an
 * in-memory SQLite here: server/dev/do-sqlite.ts), reached through an injected fetch that can be
 * told to fail, time out, lose an answer after the server did the work, or answer garbage; manual
 * timers per device; devices that are a real `createGame` over their own memory storage plus a
 * client, and can be reloaded (new game + new client over the same storage) at any time.
 */
import site, { FamilyCloud } from '../../server/cloudflare';
import type { TestD1 } from '../../server/dev/d1-sqlite';
import { memoryNamespace, objectD1 } from '../../server/dev/do-sqlite';
import { createCloudClient, type CloudClientImpl, type CloudTimers, type FetchLike } from '../../src/app/cloud';
import { CONFIG } from '../../src/core/config';
import { createGame, createManualClock, type Game, type ManualClock } from '../../src/core/game';
import { CATALOGS } from '../../src/data';
import * as sel from '../../src/core/selectors';
import { familyDoc, packDocText, packPlayer } from '../../src/core/cloud';
import type { AvatarSpec, GameEvent, LifeQuest, ProfileId } from '../../src/core/types';
import { MemoryStorage } from '../integration/helpers';

export const AV: AvatarSpec = { species: 'gatito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' };

// ───────────── manual timers ─────────────

export class ManualTimers implements CloudTimers {
  t = 0;
  private seq = 0;
  private q = new Map<number, { at: number; fn: () => void }>();
  set(fn: () => void, ms: number): unknown {
    const id = ++this.seq;
    this.q.set(id, { at: this.t + Math.max(0, ms), fn });
    return id;
  }
  clear(h: unknown): void { this.q.delete(h as number); }
  /** Move time forward, firing every timer that falls due, in order. */
  advance(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      let best: [number, { at: number; fn: () => void }] | null = null;
      for (const e of this.q) if (e[1].at <= end && (!best || e[1].at < best[1].at || (e[1].at === best[1].at && e[0] < best[0]))) best = e;
      if (!best) break;
      this.q.delete(best[0]);
      this.t = best[1].at;
      best[1].fn();
    }
    this.t = end;
  }
  /** Delays (from now) of the timers waiting. */
  waiting(): number[] { return [...this.q.values()].map(e => e.at - this.t).sort((a, b) => a - b); }
}

// ───────────── the network ─────────────

/**
 * - offline: the request never reaches the server
 * - timeout: it never answers (the client's timer fires)
 * - lose / lose_timeout: the server does the work, the answer is lost (error / never comes)
 * - garbage: the server does the work and answers something that is not JSON
 * - { status, body }: a made-up answer (the server is not reached)
 */
export type Fault = 'offline' | 'timeout' | 'lose' | 'lose_timeout' | 'garbage' | { status: number; body?: unknown; raw?: string };
export interface NetReq { method: string; path: string; body?: any; device: string }

export class Net {
  /** The family cloud as it runs online: every family in the one object named 'families'. */
  cloud = memoryNamespace(state => new FamilyCloud(state));
  /** That object's tables, for assertions. */
  db: TestD1 = objectD1(this.cloud.storageOf('families'));
  worker = { fetch: (request: Request): Promise<Response> => site.fetch(request, this.noDb ? {} : { FAMILY_CLOUD: this.cloud }) };
  /** Decide a fault for a request (undefined = normal). */
  fault: ((r: NetReq) => Fault | undefined) | null = null;
  log: { device: string; method: string; path: string; status: number | string }[] = [];
  /** Turn the whole database off (503 for everything but ping). */
  noDb = false;

  async raw(method: string, path: string, body?: unknown): Promise<{ status: number; json: any }> {
    const headers = new Headers({ 'x-shimu': '1' });
    if (body !== undefined) headers.set('content-type', 'application/json');
    const res = await this.worker.fetch(new Request('https://shimu.test/api/v1/' + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    }));
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  }

  fetchFor(device: string, timers: ManualTimers): FetchLike {
    return async (url, init) => {
      const at = url.indexOf('api/v1/');
      const path = at >= 0 ? url.slice(at + 'api/v1/'.length) : url;
      const req: NetReq = { method: init.method, path, body: init.body ? JSON.parse(init.body) : undefined, device };
      const f = this.fault?.(req);
      const note = (status: number | string) => { this.log.push({ device, method: init.method, path: path.replace(/^f\/[A-Z0-9]+/, 'f/·'), status }); };
      const hang = (): Promise<never> => {
        // nobody answers: time passes until the client gives up
        timers.advance(CONFIG.cloud.timeoutMs);
        return new Promise<never>(() => undefined);
      };
      if (f === 'offline') { note('offline'); throw new TypeError('Failed to fetch'); }
      if (f === 'timeout') { note('timeout'); return hang(); }
      if (f && typeof f === 'object') {
        note(f.status);
        const text = f.raw ?? (f.body === undefined ? '' : JSON.stringify(f.body));
        return { status: f.status, text: async () => text };
      }
      // the site may live under a sub-path; the Worker answers /api/v1/… at its root
      const res = await this.worker.fetch(new Request('https://shimu.test/api/v1/' + path, {
        method: init.method, headers: init.headers, body: init.body,
      }));
      const text = await res.text();
      if (f === 'lose') { note('lost'); throw new TypeError('Network connection lost'); }
      if (f === 'lose_timeout') { note('lost'); return hang(); }
      if (f === 'garbage') { note('garbage'); return { status: res.status, text: async () => '<html>oops' }; }
      note(res.status);
      return { status: res.status, text: async () => text };
    };
  }

  commandCount(): number {
    return (this.db.raw.prepare('SELECT COUNT(*) AS n FROM command').get() as { n: number }).n;
  }
  rows(): { id: string; rev: number; device: string; deleted: number; data: string }[] {
    return this.db.raw.prepare('SELECT id, rev, device, deleted, data FROM profile ORDER BY id').all() as never;
  }
  requests(device?: string): number { return this.log.filter(l => !device || l.device === device).length; }
}

// ───────────── a device ─────────────

export class Dev {
  name: string;
  net: Net;
  clock: ManualClock;
  storage: MemoryStorage;
  timers = new ManualTimers();
  game!: Game;
  client!: CloudClientImpl;
  events: GameEvent[] = [];
  /** Every event ever emitted here (across reloads). */
  allEvents: GameEvent[] = [];
  online = true;
  visible = true;
  autoStart: boolean;

  constructor(name: string, net: Net, start: number, opts: { storage?: MemoryStorage; autoStart?: boolean } = {}) {
    this.name = name;
    this.net = net;
    this.clock = createManualClock(start);
    this.storage = opts.storage ?? new MemoryStorage();
    this.autoStart = opts.autoStart ?? true;
    this.boot();
  }

  private boot(): void {
    this.game = createGame({ storage: this.storage, data: CATALOGS, clock: this.clock, seed: this.name, scheduler: null, strict: true });
    this.game.bus.on(e => { this.events.push(e); this.allEvents.push(e); });
    this.client = createCloudClient({
      game: this.game, fetch: this.net.fetchFor(this.name, this.timers), timers: this.timers,
      online: () => this.online, visible: () => this.visible,
    });
    if (this.autoStart) this.client.start();
  }

  /** The app closes and opens again from storage (a new game and a new client). */
  reload(): void {
    this.client.stop();
    this.game.dispose();
    this.timers = new ManualTimers();
    this.boot();
  }

  get a() { return this.game.actions; }
  get save() { return this.game.store.get(); }
  take(): GameEvent[] { const e = this.events; this.events = []; return e; }

  /** Let time pass on this device (its timers fire) and wait for whatever they started. */
  async wait(ms: number): Promise<void> {
    this.timers.advance(ms);
    await this.client.idle();
  }

  /** Rounds until one changes nothing (at most `max`). Returns false if a round failed. */
  async settle(max = 6): Promise<boolean> {
    for (let i = 0; i < max; i++) {
      const r = await this.client.syncNow();
      if (!r.ok) return false;
      if (!r.value.changed) return true;
    }
    return true;
  }
}

export async function settleAll(devs: Dev[], passes = 3): Promise<void> {
  for (let i = 0; i < passes; i++) for (const d of devs) await d.settle();
}

export const lifeQuests = (d: Dev, pid: ProfileId): LifeQuest[] =>
  d.save.profiles[pid]!.day.quests.filter((q): q is LifeQuest => q.kind === 'life');
export const quest = (d: Dev, pid: ProfileId, title: string): LifeQuest | undefined => lifeQuests(d, pid).find(q => q.title === title);

export function expectOk<T>(r: { ok: true; value: T } | { ok: false; error: string }, what = 'action'): T {
  if (!r.ok) throw new Error(`${what} failed: ${r.error}`);
  return r.value;
}

// ───────────── what must hold once everything settled ─────────────

/**
 * After settling: every device agrees on the family document and on every player (a copy equals
 * what its owner uploaded), each player is played on exactly one device, outboxes and the server
 * inbox are empty, nothing waits to be deleted, and no message id was applied twice.
 */
export function expectAgreement(devs: Dev[], net: Net): void {
  const fail = (msg: string): never => { throw new Error(msg); };
  const docs = devs.map(d => packDocText(familyDoc(d.save)));
  for (const [i, d] of devs.entries()) {
    if (!d.save.cloud) fail(`${d.name} is not linked`);
    if (docs[i] !== docs[0]) fail(`${d.name} has another family document`);
    if (sel.cloudDocPush(d.save)) fail(`${d.name} still has a document to send`);
    if (d.save.cloud!.outbox.length) fail(`${d.name} outbox: ${d.save.cloud!.outbox.length}`);
    if (d.save.cloud!.removed.length) fail(`${d.name} removed: ${d.save.cloud!.removed.join()}`);
    if (sel.cloudUploads(d.save).length) fail(`${d.name} has uploads left`);
    if (JSON.stringify(d.save.order) !== JSON.stringify(devs[0]!.save.order)) fail(`${d.name} order ${d.save.order.join()} ≠ ${devs[0]!.save.order.join()}`);
  }
  const rows = new Map(net.rows().map(r => [r.id, r]));
  for (const id of devs[0]!.save.order) {
    const owners = devs.filter(d => d.save.cloud!.local.includes(id));
    if (owners.length !== 1) fail(`${id} is played on ${owners.length} devices`);
    const owner = owners[0]!;
    const mine = owner.save.profiles[id]!;
    const row = rows.get(id);
    if (!row || row.deleted) fail(`${id} is not on the server`);
    if (row!.device !== owner.save.cloud!.device) fail(`${id}: the server row is not the owner's`);
    if (row!.data !== packPlayer(mine)) fail(`${id}: the server has not the owner's latest data`);
    if (new Set(mine.received).size !== mine.received.length) fail(`${id}: a message id twice in received`);
    if (new Set(mine.mailbox.map(l => l.id)).size !== mine.mailbox.length) fail(`${id}: a letter twice`);
    for (const d of devs) {
      if (d === owner) continue;
      const copy = d.save.profiles[id];
      if (!copy) fail(`${d.name} lacks ${id}`);
      if (d.save.cloud!.seen[id]?.rev !== row!.rev) fail(`${d.name}: copy ${id} is not the server's revision`);
      for (const k of ['wallet', 'xp', 'level', 'mailbox', 'coupons', 'received', 'name', 'stage'] as const) {
        if (JSON.stringify(copy![k]) !== JSON.stringify(mine[k])) fail(`${d.name}: copy ${id}.${k} differs from the owner's`);
      }
    }
  }
  for (const r of rows.values()) if (!r.deleted && !devs[0]!.save.profiles[r.id]) fail(`server player ${r.id} missing on devices`);
  if (net.commandCount() !== 0) fail(`server still holds ${net.commandCount()} messages`);
}

/** Pays per (player, quest) seen in `quest_done` events on every device ever (copies emit none). */
export function questPayouts(devs: Dev[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const d of devs) for (const e of d.allEvents) {
    if (e.type !== 'quest_done') continue;
    const key = `${e.profile}:${e.quest.id}`;
    m.set(key, (m.get(key) ?? 0) + 1);
  }
  return m;
}
