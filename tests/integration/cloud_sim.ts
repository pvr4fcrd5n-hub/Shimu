/**
 * Family-cloud test rig: several devices, each a real `createGame` over its own memory storage and
 * clock, talking to the REAL server (`server/api.ts` + `server/store.ts` on an in-memory SQLite D1).
 * `round()` is a minimal network client written only from the façade actions and selectors (the
 * way src/app/cloud.ts must work, docs/FAMILY_CLOUD.md §4), with a switch to make any step fail
 * before its request is sent or after (the answer is lost).
 */
import { handleApi } from '../../server/api';
import { memoryD1, type TestD1 } from '../../server/dev/d1-sqlite';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { createGame, createManualClock, type Game, type ManualClock } from '../../src/core/game';
import * as sel from '../../src/core/selectors';
import type { AvatarSpec, GameEvent, ProfileId } from '../../src/core/types';
import { MemoryStorage } from './helpers';

export const AV: AvatarSpec = { species: 'gatito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' };

export class Server {
  db: TestD1 = memoryD1();
  /** Server time (deliberately not the devices' clocks). */
  now: number;
  constructor(start: number) { this.now = start; }
  async call(method: string, path: string, body?: unknown): Promise<{ status: number; json: any }> {
    const headers = new Headers({ 'cf-connecting-ip': '10.0.0.9', 'x-shimu': '1' });
    if (body !== undefined) headers.set('content-type', 'application/json');
    const res = await handleApi(new Request('https://shimu.test' + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    }), this.db, this.now);
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  }
  async createFamily(): Promise<string> {
    const r = await this.call('POST', '/api/v1/families', {}); // as the client sends it (JSON, like every write)
    if (r.status !== 201) throw new Error(`create family: ${r.status}`);
    return r.json.code as string;
  }
  /** Raw rows for assertions. */
  rows(): { id: string; rev: number; device: string; deleted: number }[] {
    return this.db.raw.prepare('SELECT id, rev, device, deleted FROM profile ORDER BY id').all() as never;
  }
  commandCount(): number {
    return (this.db.raw.prepare('SELECT COUNT(*) AS n FROM command').get() as { n: number }).n;
  }
}

export type Step = 'list' | 'fetch' | 'pull' | 'upload' | 'doc' | 'send' | 'ack' | 'delete';
export const STEPS: Step[] = ['list', 'fetch', 'pull', 'upload', 'doc', 'send', 'ack', 'delete'];
/** 'before': the request never leaves; 'after': the server did it but the answer is lost. */
export interface Fault { step: Step; when: 'before' | 'after' }

class Cut extends Error {}

export interface RoundReport { ok: boolean; changed: boolean; again: boolean; pulled?: ReturnType<Game['actions']['cloudPull']> }

export class Device {
  name: string;
  clock: ManualClock;
  storage: MemoryStorage;
  game!: Game;
  events: GameEvent[] = [];
  constructor(name: string, start: number, storage = new MemoryStorage()) {
    this.name = name;
    this.clock = createManualClock(start);
    this.storage = storage;
    this.boot();
  }
  private boot(): void {
    this.game = createGame({ storage: this.storage, data: CATALOGS, clock: this.clock, seed: this.name, scheduler: null, strict: true });
    this.game.bus.on(e => { this.events.push(e); });
  }
  /** Close the game and open it again from storage (an app restart). */
  reload(): void {
    this.game.dispose();
    this.boot();
  }
  get a() { return this.game.actions; }
  get save() { return this.game.store.get(); }
  env() { return this.game.env(); }
  take(): GameEvent[] { const e = this.events; this.events = []; return e; }

  /** One sync round (§4). Returns ok=false when a fault cut it. */
  async round(srv: Server, fault?: Fault, reloadBetween = false): Promise<RoundReport> {
    /** Every game action of the round; with `reloadBetween` the app restarts from storage after each one. */
    const act = <T>(f: () => T): T => { const r = f(); if (reloadBetween) this.reload(); return r; };
    const cut = (step: Step, when: 'before' | 'after') => { if (fault && fault.step === step && fault.when === when) throw new Cut(step); };
    const req = sel.cloudRequest(this.save);
    if (!req) return { ok: true, changed: false, again: false };
    const before = JSON.stringify(this.save);
    let again = false;
    let pulled: RoundReport['pulled'];
    try {
      // 1. listing
      cut('list', 'before');
      const list = await srv.call('GET', `/api/v1/f/${req.code}?${req.query}`);
      cut('list', 'after');
      if (list.status === 404) { act(() => this.a.cloudProblem('gone')); return { ok: true, changed: true, again: false }; }
      if (list.status !== 200) throw new Error(`list ${list.status}`);
      const listing = list.json;
      // 2. player data
      for (const id of sel.cloudNeeds(this.save, listing)) {
        cut('fetch', 'before');
        const p = await srv.call('GET', `/api/v1/f/${req.code}/p/${id}`);
        cut('fetch', 'after');
        if (p.status === 200) {
          const row = listing.profiles.find((r: { id: string }) => r.id === id);
          if (row) { row.data = p.json.data; row.rev = p.json.rev; row.device = p.json.device; row.at = p.json.at; }
        }
      }
      // 3. pull
      cut('pull', 'before');
      pulled = act(() => this.a.cloudPull(listing));
      if (!pulled.ok) throw new Error(`pull ${pulled.error}`);
      again ||= pulled.value.again;
      cut('pull', 'after');
      this.game.flush();
      // 4. uploads
      for (const u of sel.cloudUploads(this.save)) {
        cut('upload', 'before');
        const r = await srv.call('PUT', `/api/v1/f/${req.code}/p/${u.id}`, { rev: u.rev, device: req.device, card: u.card, data: u.data });
        cut('upload', 'after');
        if (r.status === 200) act(() => this.a.cloudPushed(u.id, r.json.rev, u.sum));
        else if (r.status === 409) again = true;
        else throw new Error(`upload ${r.status}`);
      }
      // 5. document
      for (let i = 0; i < CONFIG.cloud.docTries; i++) {
        const d = sel.cloudDocPush(this.save);
        if (!d) break;
        cut('doc', 'before');
        const r = await srv.call('PUT', `/api/v1/f/${req.code}/doc`, d);
        cut('doc', 'after');
        if (r.status === 200) { act(() => this.a.cloudDocPushed(r.json.rev, d.body)); break; }
        if (r.status !== 409) throw new Error(`doc ${r.status}`);
        act(() => this.a.cloudMergeDoc(r.json));
        again = true;
      }
      // 6. send
      const out = sel.cloudOutbox(this.save);
      for (let i = 0; i < out.length; i += CONFIG.cloud.commandsPerPost) {
        const chunk = out.slice(i, i + CONFIG.cloud.commandsPerPost);
        cut('send', 'before');
        const r = await srv.call('POST', `/api/v1/f/${req.code}/commands`, { commands: chunk });
        cut('send', 'after');
        if (r.status !== 200) throw new Error(`send ${r.status}`);
        act(() => this.a.cloudSent(chunk.map(c => c.id)));
      }
      // 7. confirm
      const acks = sel.cloudAcks(this.save, listing.commands);
      for (let i = 0; i < acks.length; i += CONFIG.cloud.acksPerPost) {
        cut('ack', 'before');
        const r = await srv.call('POST', `/api/v1/f/${req.code}/ack`, { ids: acks.slice(i, i + CONFIG.cloud.acksPerPost) });
        cut('ack', 'after');
        if (r.status !== 200) throw new Error(`ack ${r.status}`);
      }
      // 8. deleted players
      for (const id of [...(this.save.cloud?.removed ?? [])]) {
        cut('delete', 'before');
        const r = await srv.call('DELETE', `/api/v1/f/${req.code}/p/${id}`);
        cut('delete', 'after');
        if (r.status === 200) act(() => this.a.cloudRemoved(id));
      }
    } catch (err) {
      if (err instanceof Cut) return { ok: false, changed: JSON.stringify(this.save) !== before, again: true, pulled };
      throw err;
    }
    return { ok: true, changed: JSON.stringify(this.save) !== before, again, pulled };
  }

  /** Rounds until one changes nothing (and at least two). */
  async settle(srv: Server, max = 6): Promise<void> {
    for (let i = 0; i < max; i++) {
      const r = await this.round(srv);
      if (i >= 1 && !r.changed && !r.again) return;
    }
  }

  /** "Unirme con un código": read the family and every player, then join. */
  async join(srv: Server, code: string) {
    const list = await srv.call('GET', `/api/v1/f/${code}`);
    const listing = list.json;
    for (const row of listing.profiles) {
      if (row.deleted) continue;
      const p = await srv.call('GET', `/api/v1/f/${code}/p/${row.id}`);
      row.data = p.json.data;
    }
    return this.a.cloudJoin({ code, snapshot: listing });
  }

  /** "Traer aquí": fetch the newest data, claim it with this device's id, adopt. */
  async bring(srv: Server, id: ProfileId, opts: { parked?: boolean } = {}) {
    const req = sel.cloudRequest(this.save)!;
    if (opts.parked) {
      const parked = sel.cloudParked(this.save, id)!;
      const cur = await srv.call('GET', `/api/v1/f/${req.code}/p/${id}`);
      const put = await srv.call('PUT', `/api/v1/f/${req.code}/p/${id}`, { rev: cur.json.rev, device: req.device, card: cur.json.card, data: parked.data, force: true });
      if (put.status !== 200) throw new Error(`claim parked ${put.status}`);
      return this.a.cloudAdopt({ id, rev: put.json.rev, data: parked.data });
    }
    for (let i = 0; i < 3; i++) {
      const cur = await srv.call('GET', `/api/v1/f/${req.code}/p/${id}`);
      const put = await srv.call('PUT', `/api/v1/f/${req.code}/p/${id}`, { rev: cur.json.rev, device: req.device, card: cur.json.card, data: cur.json.data });
      if (put.status === 200) return this.a.cloudAdopt({ id, rev: put.json.rev, data: cur.json.data });
    }
    throw new Error('could not claim');
  }
}

/** Two-digit day helper: moves every device and the server by `hours`. */
export function passHours(srv: Server, devices: Device[], hours: number): void {
  srv.now += hours * 3_600_000;
  for (const d of devices) d.clock.advance(hours * 3_600_000);
}

export const lifeQuests = (d: Device, pid: ProfileId) => d.save.profiles[pid].day.quests.filter(q => q.kind === 'life');
