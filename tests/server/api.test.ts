import { beforeEach, describe, expect, it } from 'vitest';
import { CODE_ALPHABET, CODE_LENGTH, familyId, handleApi, newCode, normalizeCode, rateAddress } from '../../server/api';
import { LIMITS } from '../../server/store';
import { memoryD1, type TestD1 } from '../../server/dev/d1-sqlite';
import { memoryDoD1 } from '../../server/dev/do-sqlite';

const T0 = Date.UTC(2026, 11, 18, 15, 0, 0);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

let db: TestD1;
let now: number;

interface CallOpts { ip?: string; body?: unknown; raw?: string; type?: string | null; at?: number }
async function call(method: string, path: string, o: CallOpts = {}): Promise<{ status: number; json: any }> {
  const headers = new Headers({ 'cf-connecting-ip': o.ip ?? '10.0.0.1', 'x-shimu': '1' });
  let body: string | undefined;
  if (o.raw !== undefined) body = o.raw;
  else if (o.body !== undefined) body = JSON.stringify(o.body);
  else if (method === 'POST' && path === '/api/v1/families') body = '{}'; // as the game sends it
  if (body !== undefined && o.type !== null) headers.set('content-type', o.type ?? 'application/json');
  const res = await handleApi(new Request('https://shimu.test' + path, { method, headers, body }), db, o.at ?? now);
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

async function family(ip = '10.0.0.1'): Promise<string> {
  const r = await call('POST', '/api/v1/families', { ip });
  expect(r.status).toBe(201);
  return r.json.code as string;
}

// The whole file runs twice: on Node's SQLite directly, and through the Durable Object adapter
// that carries the same store online (server/do-sql.ts). Both must behave the same.
describe.each([
  ['plain SQLite', memoryD1],
  ['a Durable Object', memoryDoD1],
] as const)('the family cloud API on %s', (_backend, makeDb) => {
beforeEach(() => { db = makeDb(); now = T0; });

describe('family codes', () => {
  it('uses only letters and digits that cannot be confused', () => {
    for (const bad of ['I', 'L', 'O', 'U', '0', '1']) expect(CODE_ALPHABET).not.toContain(bad);
    for (let i = 0; i < 200; i++) {
      const code = newCode();
      expect(code).toHaveLength(CODE_LENGTH);
      expect([...code].every(ch => CODE_ALPHABET.includes(ch))).toBe(true);
    }
  });

  it('reads a code however it was typed', () => {
    expect(normalizeCode('abcde-fghjk')).toBe('ABCDEFGHJK');
    expect(normalizeCode('  AB CDE fgh-JK ')).toBe('ABCDEFGHJK');
    expect(normalizeCode('ABCDEFGHJ')).toBeNull();        // too short
    expect(normalizeCode('ABCDEFGHJKM')).toBeNull();      // too long
    expect(normalizeCode('ABCDEFGHJO')).toBeNull();       // O is not in the alphabet
    expect(normalizeCode('')).toBeNull();
  });

  it('never stores the code itself', async () => {
    const code = await family();
    const stored = db.raw.prepare('SELECT id FROM family').all() as { id: string }[];
    expect(stored).toHaveLength(1);
    expect(stored[0]!.id).toBe(await familyId(code));
    expect(stored[0]!.id).not.toContain(code);
    expect(stored[0]!.id).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('ping', () => {
  it('says whether sync is offered', async () => {
    const without = await handleApi(new Request('https://shimu.test/api/v1/ping'), undefined, now);
    expect(await without.json()).toMatchObject({ ok: true, sync: false });
    expect((await call('GET', '/api/v1/ping')).json).toMatchObject({ ok: true, sync: true, now });
  });

  it('answers 503 for everything else when there is no database', async () => {
    const res = await handleApi(new Request('https://shimu.test/api/v1/families', { method: 'POST' }), undefined, now);
    expect(res.status).toBe(503);
  });
});

describe('a new family', () => {
  it('starts empty', async () => {
    const code = await family();
    const r = await call('GET', `/api/v1/f/${code}`);
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ now, doc: { rev: 0, body: '' }, profiles: [], commands: [] });
  });

  it('is found however the code is written', async () => {
    const code = await family();
    const pretty = `${code.slice(0, 5)}-${code.slice(5)}`.toLowerCase();
    expect((await call('GET', `/api/v1/f/${pretty}`)).status).toBe(200);
  });

  it('answers 404 for an unknown or malformed code', async () => {
    expect((await call('GET', '/api/v1/f/ABCDEFGHJK')).status).toBe(404);
    expect((await call('GET', '/api/v1/f/nope')).status).toBe(404);
    expect((await call('GET', '/api/v1/f/%E0%A4%A')).status).toBe(404);
  });

  it('limits how many families one address can start in a day', async () => {
    for (let i = 0; i < LIMITS.createsPerDay; i++) await family('10.0.0.9');
    expect((await call('POST', '/api/v1/families', { ip: '10.0.0.9' })).status).toBe(429);
    expect((await call('POST', '/api/v1/families', { ip: '10.0.0.8' })).status).toBe(201);          // someone else is fine
    expect((await call('POST', '/api/v1/families', { ip: '10.0.0.9', at: now + DAY })).status).toBe(201); // and so is tomorrow
  });

  it('locks out an address that keeps guessing codes, without spending writes on it', async () => {
    const code = await family('10.0.0.1');
    for (let i = 0; i < LIMITS.missesPerHour; i++) expect((await call('GET', '/api/v1/f/ZZZZZZZZZ' + CODE_ALPHABET[i % CODE_ALPHABET.length], { ip: '10.0.0.7' })).status).toBe(404);
    const before = db.writes;
    expect((await call('GET', '/api/v1/f/ZZZZZZZZZZ', { ip: '10.0.0.7' })).status).toBe(429);
    expect((await call('GET', `/api/v1/f/${code}`, { ip: '10.0.0.7' })).status).toBe(429);
    expect(db.writes).toBe(before);
    expect((await call('GET', `/api/v1/f/${code}`, { ip: '10.0.0.1' })).status).toBe(200);          // the family itself is not affected
    expect((await call('GET', `/api/v1/f/${code}`, { ip: '10.0.0.7', at: now + HOUR })).status).toBe(200);
  });

  it('can be deleted with everything in it', async () => {
    const code = await family();
    await call('PUT', `/api/v1/f/${code}/doc`, { body: { rev: 0, body: '{"a":1}' } });
    await call('PUT', `/api/v1/f/${code}/p/p_one`, { body: { rev: 0, device: 'tablet', card: '{}', data: 'x' } });
    await call('POST', `/api/v1/f/${code}/commands`, { body: { commands: [{ id: 'c_000001', to: 'p_one', body: '{}' }] } });
    expect((await call('DELETE', `/api/v1/f/${code}`)).status).toBe(200);
    expect((await call('GET', `/api/v1/f/${code}`)).status).toBe(404);
    for (const table of ['family', 'profile', 'command']) expect((db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n).toBe(0);
  });

  it('forgets families nobody has touched for a very long time', async () => {
    const old = await family();
    const later = now + (LIMITS.idleDays + 1) * DAY;
    const fresh = (await call('POST', '/api/v1/families', { at: later })).json.code as string;
    expect((await call('GET', `/api/v1/f/${old}`, { at: later })).status).toBe(404);
    expect((await call('GET', `/api/v1/f/${fresh}`, { at: later })).status).toBe(200);
  });
});

describe('the family document', () => {
  it('is replaced only from the revision the device has seen', async () => {
    const code = await family();
    expect((await call('PUT', `/api/v1/f/${code}/doc`, { body: { rev: 0, body: '{"tasks":1}' } })).json).toEqual({ rev: 1 });
    const stale = await call('PUT', `/api/v1/f/${code}/doc`, { body: { rev: 0, body: '{"tasks":"other device"}' } });
    expect(stale.status).toBe(409);
    expect(stale.json).toEqual({ error: 'conflict', rev: 1, body: '{"tasks":1}' });
    expect((await call('PUT', `/api/v1/f/${code}/doc`, { body: { rev: 1, body: '{"tasks":2}' } })).json).toEqual({ rev: 2 });
    expect((await call('GET', `/api/v1/f/${code}`)).json.doc).toEqual({ rev: 2, body: '{"tasks":2}' });
  });

  it('is not sent again to a device that already has it', async () => {
    const code = await family();
    await call('PUT', `/api/v1/f/${code}/doc`, { body: { rev: 0, body: '{"a":1}' } });
    expect((await call('GET', `/api/v1/f/${code}?doc=1`)).json.doc).toEqual({ rev: 1 });
    expect((await call('GET', `/api/v1/f/${code}?doc=0`)).json.doc).toEqual({ rev: 1, body: '{"a":1}' });
  });

  it('refuses nonsense and anything too big', async () => {
    const code = await family();
    const url = `/api/v1/f/${code}/doc`;
    expect((await call('PUT', url, { body: { rev: 0 } })).status).toBe(400);
    expect((await call('PUT', url, { body: { rev: -1, body: '' } })).status).toBe(400);
    expect((await call('PUT', url, { body: { rev: 0.5, body: '' } })).status).toBe(400);
    expect((await call('PUT', url, { body: { rev: 0, body: { not: 'text' } } })).status).toBe(400);
    expect((await call('PUT', url, { raw: '{oops' })).status).toBe(400);
    expect((await call('PUT', url, { raw: '{}', type: 'text/plain' })).status).toBe(415);
    expect((await call('PUT', url, { body: { rev: 0, body: 'x'.repeat(LIMITS.doc + 1) } })).status).toBe(413);
    expect((await call('PUT', url, { body: { rev: 0, body: 'ñ'.repeat(LIMITS.doc / 2 + 1) } })).status).toBe(413); // counted in bytes
    expect((await call('PUT', url, { raw: 'y'.repeat(LIMITS.doc * 3) })).status).toBe(413);
    expect((await call('POST', url, { body: { rev: 0, body: '' } })).status).toBe(405);
    expect((await call('GET', `/api/v1/f/${code}`)).json.doc).toEqual({ rev: 0, body: '' });
  });
});

describe('players', () => {
  const up = (rev: number, device: string, data: string, extra: Record<string, unknown> = {}) => ({ body: { rev, device, card: `{"by":"${device}"}`, data, ...extra } });

  it('are added, updated from the known revision, and listed with their card', async () => {
    const code = await family();
    const url = `/api/v1/f/${code}/p/p_luna`;
    expect((await call('PUT', url, up(0, 'tablet-1', 'save-1'))).json).toEqual({ rev: 1 });
    expect((await call('PUT', url, { ...up(1, 'tablet-1', 'save-2'), at: now + 5 })).json).toEqual({ rev: 2 });
    const state = (await call('GET', `/api/v1/f/${code}`)).json;
    expect(state.profiles).toEqual([{ id: 'p_luna', rev: 2, at: now + 5, device: 'tablet-1', deleted: false, card: '{"by":"tablet-1"}' }]);
    expect((await call('GET', url)).json).toMatchObject({ id: 'p_luna', rev: 2, device: 'tablet-1', data: 'save-2' });
  });

  it('do not send a card the device already has', async () => {
    const code = await family();
    await call('PUT', `/api/v1/f/${code}/p/p_a`, up(0, 'd1', 'a'));
    await call('PUT', `/api/v1/f/${code}/p/p_b.x`.replace('.x', ''), up(0, 'd2', 'b'));
    const r = (await call('GET', `/api/v1/f/${code}?have=p_a.1,p_b.7`)).json;
    expect(r.profiles[0]).toEqual({ id: 'p_a', rev: 1, at: now, device: 'd1', deleted: false });
    expect(r.profiles[1]).toMatchObject({ id: 'p_b', rev: 1, card: '{"by":"d2"}' });
  });

  it('refuse a stale copy, and keep the replaced one when another device takes over', async () => {
    const code = await family();
    const url = `/api/v1/f/${code}/p/p_luna`;
    await call('PUT', url, up(0, 'tablet-1', 'played-on-tablet'));
    const clash = await call('PUT', url, { ...up(0, 'phone-2', 'played-on-phone'), at: now + 9 });
    expect(clash.status).toBe(409);
    expect(clash.json).toEqual({ error: 'conflict', rev: 1, at: now, device: 'tablet-1' });
    expect((await call('GET', url)).json.data).toBe('played-on-tablet');

    expect((await call('PUT', url, up(0, 'phone-2', 'played-on-phone', { force: true }))).json).toEqual({ rev: 2 });
    expect((await call('GET', url)).json).toMatchObject({ rev: 2, device: 'phone-2', data: 'played-on-phone' });
    expect((await call('GET', url + '?prev=1')).json.data).toBe('played-on-tablet');

    // the same device saving again does not throw the kept copy away
    await call('PUT', url, up(2, 'phone-2', 'more-on-phone'));
    expect((await call('GET', url + '?prev=1')).json.data).toBe('played-on-tablet');
  });

  it('stay removed once a parent removes them', async () => {
    const code = await family();
    const url = `/api/v1/f/${code}/p/p_luna`;
    await call('PUT', url, up(0, 'tablet-1', 'save'));
    await call('POST', `/api/v1/f/${code}/commands`, { body: { commands: [{ id: 'c_000001', to: 'p_luna', body: '{}' }] } });
    expect((await call('DELETE', url)).status).toBe(200);
    const state = (await call('GET', `/api/v1/f/${code}`)).json;
    expect(state.profiles).toEqual([{ id: 'p_luna', rev: 2, at: now, device: 'tablet-1', deleted: true, card: '' }]);
    expect(state.commands).toEqual([]);
    expect((await call('GET', url)).status).toBe(410);
    expect((await call('PUT', url, up(1, 'tablet-1', 'again'))).status).toBe(410);
    expect((await call('PUT', url, up(1, 'tablet-1', 'again', { force: true }))).status).toBe(410);
  });

  it('are limited in number and size', async () => {
    const code = await family();
    for (let i = 0; i < LIMITS.profilesPerFamily; i++) expect((await call('PUT', `/api/v1/f/${code}/p/p_${i}`, up(0, 'd', 's'))).status).toBe(200);
    expect((await call('PUT', `/api/v1/f/${code}/p/p_extra`, up(0, 'd', 's'))).status).toBe(507);
    // a removed player frees a place
    await call('DELETE', `/api/v1/f/${code}/p/p_0`);
    expect((await call('PUT', `/api/v1/f/${code}/p/p_extra`, up(0, 'd', 's'))).status).toBe(200);
    expect((await call('PUT', `/api/v1/f/${code}/p/p_1`, up(1, 'd', 'x'.repeat(LIMITS.data + 1)))).status).toBe(413);
    expect((await call('PUT', `/api/v1/f/${code}/p/p_1`, { body: { rev: 1, device: 'd', card: 'c'.repeat(LIMITS.card + 1), data: 's' } })).status).toBe(413);
  });

  it('refuse odd ids, devices and shapes', async () => {
    const code = await family();
    expect((await call('PUT', `/api/v1/f/${code}/p/bad%20id`, up(0, 'd', 's'))).status).toBe(404);
    expect((await call('PUT', `/api/v1/f/${code}/p/${'x'.repeat(49)}`, up(0, 'd', 's'))).status).toBe(404);
    expect((await call('PUT', `/api/v1/f/${code}/p/p_a`, up(0, 'bad device!', 's'))).status).toBe(400);
    expect((await call('PUT', `/api/v1/f/${code}/p/p_a`, { body: { rev: 0, device: 'd', card: '{}' } })).status).toBe(400);
    expect((await call('PUT', `/api/v1/f/${code}/p/p_a`, up(0, 'd', 's', { force: 'yes' }))).status).toBe(400);
    expect((await call('GET', `/api/v1/f/${code}/p/p_missing`)).status).toBe(404);
    expect((await call('GET', `/api/v1/f/${code}`)).json.profiles).toEqual([]);
  });

  it("cannot be reached with another family's code", async () => {
    const a = await family();
    const b = await family();
    await call('PUT', `/api/v1/f/${a}/p/p_luna`, up(0, 'd', 'secret-a'));
    await call('PUT', `/api/v1/f/${a}/doc`, { body: { rev: 0, body: '{"a":true}' } });
    expect((await call('GET', `/api/v1/f/${b}/p/p_luna`)).status).toBe(404);
    expect((await call('GET', `/api/v1/f/${b}`)).json).toMatchObject({ doc: { rev: 0, body: '' }, profiles: [] });
    // and the same player id lives separately in each family
    expect((await call('PUT', `/api/v1/f/${b}/p/p_luna`, up(0, 'd', 'secret-b'))).json).toEqual({ rev: 1 });
    expect((await call('GET', `/api/v1/f/${a}/p/p_luna`)).json.data).toBe('secret-a');
  });
});

describe('messages between devices', () => {
  it('wait until the receiving device confirms them', async () => {
    const code = await family();
    const post = (commands: unknown) => call('POST', `/api/v1/f/${code}/commands`, { body: { commands } });
    expect((await post([{ id: 'c_000001', to: 'p_luna', body: '{"k":"approve"}' }, { id: 'c_000002', to: 'p_sol', body: '{"k":"carinito"}' }])).json).toEqual({ added: 2 });
    // sending again (a retry after a lost answer) adds nothing
    expect((await post([{ id: 'c_000001', to: 'p_luna', body: '{"k":"changed"}' }])).json).toEqual({ added: 0 });
    const state = (await call('GET', `/api/v1/f/${code}`)).json;
    expect(state.commands).toEqual([
      { id: 'c_000001', to: 'p_luna', at: now, body: '{"k":"approve"}' },
      { id: 'c_000002', to: 'p_sol', at: now, body: '{"k":"carinito"}' },
    ]);
    expect((await call('POST', `/api/v1/f/${code}/ack`, { body: { ids: ['c_000001', 'c_unknown'] } })).json).toEqual({ removed: 1 });
    expect((await call('GET', `/api/v1/f/${code}`)).json.commands.map((c: { id: string }) => c.id)).toEqual(['c_000002']);
  });

  it('are dropped when nobody picked them up for a long time, and capped', async () => {
    const code = await family();
    const post = (commands: unknown, at = now) => call('POST', `/api/v1/f/${code}/commands`, { body: { commands }, at });
    await post([{ id: 'c_old', to: 'p_a', body: '{}' }]);
    const later = now + (LIMITS.commandDays + 1) * DAY;
    await post([{ id: 'c_new', to: 'p_a', body: '{}' }], later);
    expect((await call('GET', `/api/v1/f/${code}`, { at: later })).json.commands.map((c: { id: string }) => c.id)).toEqual(['c_new']);

    const many = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `c_${from + i}`, to: 'p_a', body: '{}' }));
    for (let i = 0; i + LIMITS.commandsPerPost < LIMITS.commandsPerFamily; i += LIMITS.commandsPerPost) expect((await post(many(i, LIMITS.commandsPerPost), later)).status).toBe(200);
    expect((await post(many(9000, LIMITS.commandsPerPost), later)).status).toBe(507);
    expect((await post(many(0, LIMITS.commandsPerPost + 1), later)).status).toBe(400);
  });

  it('refuse odd shapes', async () => {
    const code = await family();
    const post = (body: unknown) => call('POST', `/api/v1/f/${code}/commands`, { body });
    expect((await post({})).status).toBe(400);
    expect((await post({ commands: [{ id: 'bad id', to: 'p_a', body: '{}' }] })).status).toBe(400);
    expect((await post({ commands: [{ id: 'c_1', to: '', body: '{}' }] })).status).toBe(400);
    expect((await post({ commands: [{ id: 'c_1', to: 'p_a', body: 'x'.repeat(LIMITS.commandBody + 1) }] })).status).toBe(413);
    expect((await call('POST', `/api/v1/f/${code}/ack`, { body: { ids: 'c_1' } })).status).toBe(400);
    expect((await call('GET', `/api/v1/f/${code}/commands`)).status).toBe(405);
    expect((await call('POST', `/api/v1/f/${code}/commands/extra`, { body: {} })).status).toBe(404);
  });
});

/** A request whose body arrives only when `send()` is called: a slow upload from a far device. */
function slowRequest(method: string, path: string, body: unknown): { request: Request; reading: Promise<void>; send(): void } {
  let send!: () => void;
  let reading!: () => void;
  const gate = new Promise<void>(r => { send = r; });
  const asked = new Promise<void>(r => { reading = r; });
  const stream = new ReadableStream<Uint8Array>({
    async pull(c) { reading(); await gate; c.enqueue(new TextEncoder().encode(JSON.stringify(body))); c.close(); },
  }, { highWaterMark: 0 });
  const request = new Request('https://shimu.test' + path, {
    method, body: stream, headers: { 'content-type': 'application/json', 'cf-connecting-ip': '10.0.0.1', 'x-shimu': '1' }, duplex: 'half',
  } as RequestInit);
  return { request, reading: asked, send };
}

const count = (table: string): number => (db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

describe('a family deleted while another device uploads', () => {
  const writes: [string, string, unknown][] = [
    ['a new player', '/p/p_new', { rev: 0, device: 'tablet', card: '{}', data: 'x' }],
    ['a known player', '/p/p_old', { rev: 1, device: 'tablet', card: '{}', data: 'y' }],
    ['a forced take-over', '/p/p_old', { rev: 0, device: 'phone', card: '{}', data: 'z', force: true }],
    ['messages', '/commands', { commands: [{ id: 'c_late', to: 'p_old', body: '{}' }] }],
    ['the family document', '/doc', { rev: 0, body: '{"late":1}' }],
  ];
  for (const [what, tail, body] of writes) {
    it(`leaves no row behind: ${what}`, async () => {
      const code = await family();
      expect((await call('PUT', `/api/v1/f/${code}/p/p_old`, { body: { rev: 0, device: 'tablet', card: '{}', data: 'w' } })).status).toBe(200);
      const slow = slowRequest(tail === '/commands' ? 'POST' : 'PUT', `/api/v1/f/${code}${tail}`, body);
      const answer = handleApi(slow.request, db, now);
      await slow.reading;                                   // the code was checked; the body is on its way
      expect((await call('DELETE', `/api/v1/f/${code}`)).status).toBe(200);
      slow.send();
      const res = await answer;
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'not_found' });
      for (const table of ['family', 'profile', 'command']) expect(count(table), table).toBe(0);
    });
  }

  it('a write that arrives in time is kept as usual', async () => {
    const code = await family();
    const slow = slowRequest('PUT', `/api/v1/f/${code}/p/p_new`, { rev: 0, device: 'tablet', card: '{}', data: 'x' });
    const answer = handleApi(slow.request, db, now);
    await slow.reading;
    slow.send();
    expect((await answer).status).toBe(200);
    expect(count('profile')).toBe(1);
  });

  it('rows an older server left without a family are swept when a family is made', async () => {
    const code = await family();
    await call('PUT', `/api/v1/f/${code}/p/p_keep`, { body: { rev: 0, device: 'tablet', card: '{}', data: 'x' } });
    await call('POST', `/api/v1/f/${code}/commands`, { body: { commands: [{ id: 'c_keep', to: 'p_keep', body: '{}' }] } });
    db.raw.prepare("INSERT INTO profile (family, id, rev, updated_at, device, card, data) VALUES ('orphan', 'p_lost', 1, 0, 'd', '', '')").run();
    db.raw.prepare("INSERT INTO command (family, id, target, created_at, body) VALUES ('orphan', 'c_lost', 'p_lost', 0, '')").run();
    await family('10.0.0.2');
    expect(db.raw.prepare('SELECT id FROM profile').all()).toEqual([{ id: 'p_keep' }]);
    expect(db.raw.prepare('SELECT id FROM command').all()).toEqual([{ id: 'c_keep' }]);
  });
});

describe('rate limits', () => {
  it('count new families of an IPv6 address by its /48, and an IPv4 written as IPv6 as that IPv4', async () => {
    for (let i = 1; i <= LIMITS.createsPerDay; i++) await family(`2001:db8:1:2::${i.toString(16)}`);
    expect((await call('POST', '/api/v1/families', { ip: '2001:db8:1:2:ffff:abcd:1:9' })).status).toBe(429); // same home
    expect((await call('POST', '/api/v1/families', { ip: '2001:DB8:0001:0002::77' })).status).toBe(429);       // however written
    expect((await call('POST', '/api/v1/families', { ip: '2001:db8:1:3::1' })).status).toBe(429);             // another /64 of the same /48
    expect((await call('POST', '/api/v1/families', { ip: '2001:db8:1:ffff::1' })).status).toBe(429);
    expect((await call('POST', '/api/v1/families', { ip: '2001:db8:2::1' })).status).toBe(201);               // the next /48
    for (let i = 0; i < LIMITS.createsPerDay; i++) await family('10.9.9.9');
    expect((await call('POST', '/api/v1/families', { ip: '::ffff:10.9.9.9' })).status).toBe(429);
    expect((await call('POST', '/api/v1/families', { ip: '::ffff:a09:909' })).status).toBe(429);
    expect((await call('POST', '/api/v1/families', { ip: '10.9.9.8' })).status).toBe(201);
  });

  it('cap the new families of everybody together for the day', async () => {
    let made = 0;
    for (let i = 0; made < LIMITS.createsPerDayAll; i++) {
      const r = await call('POST', '/api/v1/families', { ip: `10.${i >> 8}.${i & 255}.1` });
      expect(r.status).toBe(201);
      made++;
    }
    expect(LIMITS.createsPerDayAll).toBe(50);
    expect((await call('POST', '/api/v1/families', { ip: '192.0.2.200' })).status).toBe(429);
    expect((await call('POST', '/api/v1/families', { ip: '2001:db8:ff::1' })).status).toBe(429);
    expect(count('family')).toBe(LIMITS.createsPerDayAll);
    expect((await call('POST', '/api/v1/families', { ip: '192.0.2.200', at: now + DAY })).status).toBe(201); // a new day
    // codes of the families already made keep working
    expect((await call('GET', '/api/v1/f/ZZZZZZZZZZ', { ip: '192.0.2.201' })).status).toBe(404);
  }, 30_000);

  it('let a household mistype a code many times, and answer a blocked address the same for any code', async () => {
    expect(LIMITS.missesPerHour).toBe(120);
    const code = await family('10.0.0.1');
    const wrong = (i: number): string => 'ZZZZZ' + [0, 1, 2, 3, 4].map(k => CODE_ALPHABET[(i * 7 + k) % CODE_ALPHABET.length]).join('');
    for (let i = 0; i < LIMITS.missesPerHour; i++) expect((await call('GET', `/api/v1/f/${wrong(i)}`, { ip: '198.51.100.7' })).status).toBe(404);
    const real = await call('GET', `/api/v1/f/${code}`, { ip: '198.51.100.7' });
    const fake = await call('GET', `/api/v1/f/${wrong(999)}`, { ip: '198.51.100.7' });
    const realWrite = await call('PUT', `/api/v1/f/${code}/doc`, { ip: '198.51.100.7', body: { rev: 0, body: 'x' } });
    for (const r of [real, fake, realWrite]) expect(r).toEqual({ status: 429, json: { error: 'rate_limited' } });
    expect((await call('GET', `/api/v1/f/${code}/doc`, { ip: '198.51.100.7' })).status).toBe(429);
  });

  it('read an address however the network writes it', () => {
    const cases: [string | null | undefined, string][] = [
      ['203.0.113.9', '203.0.113.9'],
      [' 203.0.113.9 ', '203.0.113.9'],
      ['::ffff:203.0.113.9', '203.0.113.9'],
      ['::FFFF:CB00:7109', '203.0.113.9'],
      ['0:0:0:0:0:ffff:203.0.113.9', '203.0.113.9'],
      ['2001:db8:a:b:1:2:3:4', '2001:db8:a:b::/64'],
      ['2001:0db8:000a:000b::9', '2001:db8:a:b::/64'],
      ['2001:db8::1', '2001:db8:0:0::/64'],
      ['[2001:db8:a:b::1]:443', '2001:db8:a:b::/64'],
      ['fe80::1%eth0', 'fe80:0:0:0::/64'],
      ['::1', '0:0:0:0::/64'],
      ['::', '0:0:0:0::/64'],
      ['64:ff9b::203.0.113.9', '64:ff9b:0:0::/64'],
      [null, 'local'],
      [undefined, 'local'],
      ['', 'local'],
      ['256.1.1.1', 'odd:256.1.1.1'],
      ['1.2.3', 'odd:1.2.3'],
      ['1.2.3.4:80', 'odd:1.2.3.4:80'],
      ['1::2::3', 'odd:1::2::3'],
      ['1:2:3:4:5:6:7:8:9', 'odd:1:2:3:4:5:6:7:8:9'],
      ['1:2:3:4:5:6:7', 'odd:1:2:3:4:5:6:7'],
      ['1:2:3:4:5:6:7::8', 'odd:1:2:3:4:5:6:7::8'],
      ['12345::1', 'odd:12345::1'],
      ['g::1', 'odd:g::1'],
      ['::ffff:300.1.1.1', 'odd:::ffff:300.1.1.1'],
      ['unknown', 'odd:unknown'],
    ];
    for (const [raw, key] of cases) expect(rateAddress(raw), String(raw)).toBe(key);
    // new families count by the /48; IPv4 and odd text the same as above
    expect(rateAddress('2001:db8:a:b:1:2:3:4', true)).toBe('2001:db8:a::/48');
    expect(rateAddress('2001:db8:a:ffff::9', true)).toBe('2001:db8:a::/48');
    expect(rateAddress('::ffff:203.0.113.9', true)).toBe('203.0.113.9');
    expect(rateAddress('unknown', true)).toBe('odd:unknown');
    expect(rateAddress('x'.repeat(500))).toHaveLength(4 + 64);
    // nothing unreadable can pass for a real address
    for (const [raw, key] of cases) if (key.startsWith('odd:')) expect(key).not.toBe(rateAddress('203.0.113.9') + String(raw));
  });
});

describe('a new family needs a JSON request', () => {
  it('so a form on another site cannot spend the day\'s new families of a household', async () => {
    for (const type of [null, 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x', 'text/plain']) {
      const r = await call('POST', '/api/v1/families', { ip: '10.0.0.5', raw: 'a=1', type });
      expect(r.status, String(type)).toBe(415);
      expect(r.json).toEqual({ error: 'bad_type' });
    }
    expect(count('family')).toBe(0);
    for (let i = 0; i < LIMITS.createsPerDay; i++) await family('10.0.0.5'); // none of those was counted
    expect((await call('POST', '/api/v1/families', { ip: '10.0.0.5' })).status).toBe(429);
    expect((await call('POST', '/api/v1/families', { ip: '10.0.0.6', raw: '', type: 'Application/JSON; charset=utf-8' })).status).toBe(201);
  });
});

describe('another site\'s page in the family\'s own browser', () => {
  // the family's browser sends their own address: if such requests counted as wrong codes, any page
  // they opened could lock them out of their cloud for the hour, again and again
  const raw = (path: string, headers: Record<string, string>, method = 'GET'): Promise<Response> =>
    handleApi(new Request('https://shimu.test' + path, { method, headers: { 'cf-connecting-ip': '10.0.0.3', ...headers } }), db, now);

  it('is refused before the code is read, and never counts as a wrong code', async () => {
    const code = await family('10.0.0.1');
    const before = db.writes;
    const shapes: Record<string, string>[] = [
      {},                                                      // a no-cors fetch, an <img>, a link: no header can be added
      { 'x-shimu': '1', 'sec-fetch-site': 'cross-site' },
      { 'x-shimu': '1', 'sec-fetch-site': 'same-site' },
      { 'x-shimu': '1', origin: 'https://other.example' },
      { 'x-shimu': '0' },
    ];
    for (let i = 0; i < LIMITS.missesPerHour + 10; i++) {
      for (const h of shapes) {
        const res = await raw(`/api/v1/f/ZZZZZ${CODE_ALPHABET[i % 30]}ZZZZ`, h);
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({ error: 'forbidden' });
      }
    }
    expect(db.writes).toBe(before);
    // the same address is not locked out
    expect((await call('GET', `/api/v1/f/${code}`, { ip: '10.0.0.3' })).status).toBe(200);
    // and such a page cannot read or delete with a real code either
    expect((await raw(`/api/v1/f/${code}`, {})).status).toBe(403);
    expect((await raw(`/api/v1/f/${code}`, { 'sec-fetch-site': 'cross-site', 'x-shimu': '1' }, 'DELETE')).status).toBe(403);
    expect((await call('GET', `/api/v1/f/${code}`)).status).toBe(200);
  });

  it('cannot start families, and the game itself still can (same origin, or no browser headers)', async () => {
    const post = (headers: Record<string, string>) => handleApi(new Request('https://shimu.test/api/v1/families', {
      method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '10.0.0.4', ...headers }, body: '{}',
    }), db, now);
    expect((await post({})).status).toBe(403);
    expect((await post({ 'x-shimu': '1', 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect(db.writes).toBe(0); // nothing at all was written, not even the tables
    expect((await post({ 'x-shimu': '1', 'sec-fetch-site': 'same-origin', origin: 'https://shimu.test' })).status).toBe(201);
    expect((await post({ 'x-shimu': '1' })).status).toBe(201);
    // ping needs nothing: it is how a device learns whether the cloud is here at all
    expect((await raw('/api/v1/ping', { 'sec-fetch-site': 'cross-site' })).status).toBe(200);
  });
});

describe('space', () => {
  const up = (rev: number, device: string, data: string) => ({ body: { rev, device, card: '{}', data } });

  it('keeps each family within its allowance, counting kept copies and messages', async () => {
    const code = await family();
    const big = 'd'.repeat(LIMITS.data);
    // 3 players at the largest size, each moved once (a kept copy each): 6 × 900 kB = 5.4 MB
    for (const id of ['p_a', 'p_b', 'p_c']) {
      expect((await call('PUT', `/api/v1/f/${code}/p/${id}`, up(0, 'd1', big))).status).toBe(200);
      expect((await call('PUT', `/api/v1/f/${code}/p/${id}`, up(1, 'd2', big))).status).toBe(200);
    }
    // a 4th could not fit
    const over = await call('PUT', `/api/v1/f/${code}/p/p_d`, up(0, 'd1', big));
    expect(over).toEqual({ status: 507, json: { error: 'full' } });
    // a small player still fits, the same device saving its player again too (no new kept copy)
    expect((await call('PUT', `/api/v1/f/${code}/p/p_d`, up(0, 'd1', 'small'))).status).toBe(200);
    expect((await call('PUT', `/api/v1/f/${code}/p/p_a`, up(2, 'd2', big))).status).toBe(200);
    // moving it to another device again would keep one more copy: too much
    expect((await call('PUT', `/api/v1/f/${code}/p/p_d`, up(1, 'd2', big))).status).toBe(507);
    // a big document or message batch past the allowance is refused, a smaller one is fine
    const doc = await call('PUT', `/api/v1/f/${code}/doc`, { body: { rev: 0, body: 'x'.repeat(LIMITS.doc) } });
    expect(doc.status).toBe(200);
    const batch = (k: number) => ({ commands: Array.from({ length: LIMITS.commandsPerPost }, (_, i) => ({ id: `c_${k}_${i}`, to: 'p_a', body: 'm'.repeat(LIMITS.commandBody) })) });
    let refused = 0;
    for (let k = 0; k < 20 && !refused; k++) {
      const r = await call('POST', `/api/v1/f/${code}/commands`, { body: batch(k) });
      if (r.status === 507) refused++;
      else expect(r.status).toBe(200);
    }
    expect(refused).toBe(1);
    // shrinking is always allowed, and the family never passes its allowance
    expect((await call('PUT', `/api/v1/f/${code}/p/p_b`, up(2, 'd2', 'tiny'))).status).toBe(200);
    const bytes = (db.raw.prepare(`SELECT
      (SELECT SUM(length(CAST(doc AS BLOB))) FROM family) + (SELECT SUM(length(CAST(card AS BLOB)) + length(CAST(data AS BLOB)) + COALESCE(length(CAST(prev AS BLOB)), 0)) FROM profile)
      + COALESCE((SELECT SUM(length(CAST(body AS BLOB))) FROM command), 0) AS n`).get() as { n: number }).n;
    expect(bytes).toBeLessThanOrEqual(LIMITS.familyBytes);
  }, 30_000);

  it('counts bytes, not characters', async () => {
    const code = await family();
    const wide = 'ñ'.repeat(LIMITS.data / 2); // 900 kB in bytes
    for (const id of ['p_a', 'p_b', 'p_c']) {
      expect((await call('PUT', `/api/v1/f/${code}/p/${id}`, up(0, 'd1', wide))).status).toBe(200);
      expect((await call('PUT', `/api/v1/f/${code}/p/${id}`, up(1, 'd2', wide))).status).toBe(200);
    }
    expect((await call('PUT', `/api/v1/f/${code}/p/p_d`, up(0, 'd1', wide))).status).toBe(507);
  }, 30_000);

  it('never lets the families together claim more than the storage holds', async () => {
    expect(LIMITS.storeBytes).toBeLessThanOrEqual(0.6 * 1e9); // the platform's free plan holds 1 GB in one object
    const most = Math.floor(LIMITS.storeBytes / LIMITS.familyBytes);
    await call('GET', '/api/v1/f/ZZZZZZZZZZ', { ip: '10.6.6.6' }); // the tables exist from the first request on
    // families made on earlier days (the per-day caps are not what is tested here)
    for (let i = 0; i < most; i++) db.raw.prepare('INSERT INTO family (id, created_at, touched_at, doc_rev) VALUES (?, ?, ?, 1)').run(`f_${i}`, now - DAY, now - DAY);
    const r = await call('POST', '/api/v1/families', { ip: '10.7.7.7' });
    expect(r).toEqual({ status: 507, json: { error: 'full' } });
    expect(count('family')).toBe(most);
    // a refused family costs the address none of its day's allowance
    expect(db.raw.prepare("SELECT n FROM rate WHERE key LIKE 'create%'").all()).toEqual([]);
    db.raw.prepare("DELETE FROM family WHERE id = 'f_0'").run();
    expect((await call('POST', '/api/v1/families', { ip: '10.7.7.7' })).status).toBe(201);
    expect((await call('POST', '/api/v1/families', { ip: '10.7.7.8' })).status).toBe(507);
  });

  it('forgets a family that never stored anything after a week, and keeps one that did', async () => {
    const empty = await family('10.0.0.1');
    const used = await family('10.0.0.2');
    await call('PUT', `/api/v1/f/${used}/doc`, { body: { rev: 0, body: '{}' } });
    const later = now + (LIMITS.emptyDays + 1) * DAY;
    await call('POST', '/api/v1/families', { ip: '10.0.0.3', at: later });
    expect((await call('GET', `/api/v1/f/${empty}`, { at: later })).status).toBe(404);
    expect((await call('GET', `/api/v1/f/${used}`, { at: later })).status).toBe(200);
    // a day old and still empty: kept (the game uploads right after making it, maybe a while later offline)
    const young = await family('10.0.0.4');
    await call('POST', '/api/v1/families', { ip: '10.0.0.5', at: now + DAY });
    expect((await call('GET', `/api/v1/f/${young}`, { at: now + DAY })).status).toBe(200);
  });

  it('keeps a bounded number of deleted-player markers', async () => {
    const code = await family();
    const n = LIMITS.tombstonesPerFamily + 8;
    for (let i = 0; i < n; i++) {
      const url = `/api/v1/f/${code}/p/p_${i}`;
      expect((await call('PUT', url, { ...up(0, 'd', 's'), at: now + i })).status).toBe(200);
      expect((await call('DELETE', url, { at: now + i })).status).toBe(200);
    }
    const list = (await call('GET', `/api/v1/f/${code}`, { at: now + n })).json.profiles as { id: string; deleted: boolean }[];
    expect(list).toHaveLength(LIMITS.tombstonesPerFamily);
    expect(list.every(p => p.deleted)).toBe(true);
    expect(list.map(p => p.id)).toContain(`p_${n - 1}`); // the newest are kept
    expect(list.map(p => p.id)).not.toContain('p_0');
  });

  it('forgets the wrong-code counters of past hours', async () => {
    for (let i = 0; i < 50; i++) await call('GET', '/api/v1/f/ZZZZZZZZZZ', { ip: `10.20.${i}.1` });
    expect(count('rate')).toBeGreaterThanOrEqual(50);
    await call('GET', '/api/v1/f/ZZZZZZZZZZ', { ip: '10.30.0.1', at: now + HOUR });
    const left = (db.raw.prepare("SELECT key FROM rate WHERE key LIKE 'miss:%'").all() as { key: string }[]).map(r => r.key);
    expect(left).toEqual(['miss:10.30.0.1']);
    // a blocked address stays blocked within its hour: only finished windows are swept
    for (let i = 0; i < LIMITS.missesPerHour; i++) await call('GET', '/api/v1/f/ZZZZZZZZZY', { ip: '10.40.0.1', at: now + HOUR });
    await call('GET', '/api/v1/f/ZZZZZZZZZZ', { ip: '10.50.0.1', at: now + HOUR + 1 });
    expect((await call('GET', '/api/v1/f/ZZZZZZZZZZ', { ip: '10.40.0.1', at: now + HOUR + 2 })).status).toBe(429);
  });
});

describe('answers', () => {
  it('are never cached and never sniffed', async () => {
    const res = await handleApi(new Request('https://shimu.test/api/v1/ping'), db, now);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('are 404 for anything else under /api', async () => {
    expect((await call('GET', '/api/v1/other')).status).toBe(404);
    expect((await call('GET', '/api/v2/ping')).status).toBe(404);
    expect((await call('GET', '/api/v1/families')).status).toBe(405);
  });
});

});
