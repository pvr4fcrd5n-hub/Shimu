import { beforeEach, describe, expect, it } from 'vitest';
import { CODE_ALPHABET, CODE_LENGTH, familyId, handleApi, newCode, normalizeCode } from '../../server/api';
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
  const headers = new Headers({ 'cf-connecting-ip': o.ip ?? '10.0.0.1' });
  let body: string | undefined;
  if (o.raw !== undefined) body = o.raw;
  else if (o.body !== undefined) body = JSON.stringify(o.body);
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
