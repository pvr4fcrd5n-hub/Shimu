/**
 * What goes online, checked without going online: the Worker (server/cloudflare.ts) with its
 * Durable Object on a stand-in storage, the storage adapter, the deploy settings (wrangler.jsonc,
 * public/_headers). The release gate has its own file (release-gate.test.mjs). docs/DEPLOY.md
 * explains the whole path.
 */
import { describe, expect, it } from 'vitest';
import headersText from '../../public/_headers?raw';
import nvmrcText from '../../.nvmrc?raw';
import ignoreText from '../../.gitignore?raw';
import pkg from '../../package.json';
import wranglerText from '../../wrangler.jsonc?raw';
import * as entry from '../../server/cloudflare';
import site, { FamilyCloud } from '../../server/cloudflare';
import storeText from '../../server/store.ts?raw';
import { handleApi } from '../../server/api';
import { memoryD1 } from '../../server/dev/d1-sqlite';
import { memoryDoD1, memoryNamespace, memoryObjectStorage, objectD1 } from '../../server/dev/do-sqlite';
import { ROW_MAX_BYTES } from '../../server/dev/strict';
import { sqlAsD1, statementKind } from '../../server/do-sql';
import type { D1Like, D1Result, D1Stmt } from '../../server/types';

// ───────────── the storage adapter ─────────────

describe('the Durable Object storage as the store\'s database', () => {
  const fresh = () => {
    const storage = memoryObjectStorage();
    const db = sqlAsD1(storage);
    storage.raw.exec('CREATE TABLE t (id TEXT PRIMARY KEY, n INTEGER NOT NULL)');
    for (const [id, n] of [['a', 1], ['b', 1], ['c', 2]] as const) storage.raw.prepare('INSERT INTO t VALUES (?, ?)').run(id, n);
    return { storage, db };
  };

  it('says how many rows a statement really changed', async () => {
    const { db } = fresh();
    expect((await db.prepare('UPDATE t SET n = n + 10 WHERE n = ?').bind(1).run()).meta?.changes).toBe(2);
    expect((await db.prepare('UPDATE t SET n = 0 WHERE id = ?').bind('nobody').run()).meta?.changes).toBe(0);
    expect((await db.prepare('INSERT OR IGNORE INTO t VALUES (?, ?)').bind('a', 5).run()).meta?.changes).toBe(0);
    expect((await db.prepare('INSERT OR IGNORE INTO t VALUES (?, ?)').bind('d', 5).run()).meta?.changes).toBe(1);
    expect((await db.prepare('DELETE FROM t').run()).meta?.changes).toBe(4);
  });

  it('a change that touched nothing is not mistaken for the one before it', async () => {
    const { db } = fresh();
    expect((await db.prepare('UPDATE t SET n = 9').run()).meta?.changes).toBe(3);
    // SQLite keeps the last count around: the adapter must not report it again
    expect((await db.prepare('UPDATE t SET n = 1 WHERE id = ?').bind('nobody').run()).meta?.changes).toBe(0);
  });

  it('reads rows as plain objects, and nothing as null', async () => {
    const { db } = fresh();
    expect(await db.prepare('SELECT id, n FROM t WHERE id = ?').bind('c').first()).toEqual({ id: 'c', n: 2 });
    expect(await db.prepare('SELECT id FROM t WHERE id = ?').bind('nobody').first()).toBeNull();
    expect((await db.prepare('SELECT id FROM t ORDER BY id').all()).results).toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
    expect((await db.prepare('UPDATE t SET n = 3 WHERE id = ? RETURNING n').bind('a').all()).results).toEqual([{ n: 3 }]);
  });

  it('runs a batch as one transaction', async () => {
    const { db, storage } = fresh();
    const out = await db.batch([
      db.prepare('UPDATE t SET n = 7 WHERE id = ?').bind('a'),
      db.prepare('DELETE FROM t WHERE n = ?').bind(1),
    ]);
    expect(out.map(r => r.meta?.changes)).toEqual([1, 1]);
    await expect(db.batch([
      db.prepare('UPDATE t SET n = 100'),
      db.prepare('INSERT INTO t VALUES (?, ?)').bind('a', 1),          // already there: fails
    ])).rejects.toThrow();
    // nothing of the failed batch stayed
    expect(storage.raw.prepare('SELECT id, n FROM t ORDER BY id').all()).toEqual([{ id: 'a', n: 7 }, { id: 'c', n: 2 }]);
  });

  it('never opens a transaction by hand (the platform refuses it)', () => {
    const storage = memoryObjectStorage();
    expect(() => storage.sql.exec('BEGIN')).toThrow(/not allowed/);
    expect(() => storage.sql.exec('  commit')).toThrow(/not allowed/);
  });

  it('reports no change for a statement that cannot change rows', async () => {
    const { db } = fresh();
    expect((await db.prepare('UPDATE t SET n = 5').run()).meta?.changes).toBe(3);
    // SQLite's changes() would still say 3 after these
    expect((await db.prepare('CREATE TABLE IF NOT EXISTS u (id TEXT)').run()).meta?.changes).toBe(0);
    expect((await db.prepare('SELECT COUNT(*) AS n FROM t').run()).meta?.changes).toBe(0);
    expect((await db.prepare('INSERT INTO t (id, n) SELECT ?, 1 WHERE 0').bind('z').run()).meta?.changes).toBe(0);
    expect((await db.prepare('INSERT INTO t (id, n) SELECT ?, 1 WHERE 1').bind('z').run()).meta?.changes).toBe(1);
    expect(statementKind('  -- note\n  /* x */ update t set n = 1')).toBe('write');
    expect(statementKind('WITH x AS (SELECT 1) SELECT * FROM x')).toBe('read');
    expect(statementKind('WITH x AS (SELECT 1) DELETE FROM t WHERE id IN (SELECT * FROM x)')).toBe('write');
    expect(statementKind('CREATE TABLE IF NOT EXISTS q (a)')).toBe('schema');
  });
});

// ───────────── the stand-ins refuse what the real database refuses ─────────────

describe.each([
  ['plain SQLite', () => memoryD1()],
  ['a Durable Object', () => memoryDoD1()],
] as const)('the test database (%s)', (_name, make) => {
  it('refuses a wrong number of values, PRAGMA, and a row over 2 MB', async () => {
    const db = make();
    db.raw.exec('CREATE TABLE t (id TEXT PRIMARY KEY, a TEXT, b TEXT)');
    await expect(db.prepare('INSERT INTO t VALUES (?, ?, ?)').bind('x', 'y').run()).rejects.toThrow(/wrong number of values/);
    await expect(db.prepare('INSERT INTO t VALUES (?, ?)').bind('x', 'y', 'z', 'w').run()).rejects.toThrow(/wrong number of values/);
    await expect(db.prepare("SELECT id FROM t WHERE a = '?' AND b = ?").bind('q').all()).resolves.toBeTruthy(); // a '?' in quotes is text
    await expect(db.prepare('PRAGMA table_info(t)').all()).rejects.toThrow(/PRAGMA/);
    await expect(db.prepare('  pragma foreign_keys = on').run()).rejects.toThrow(/PRAGMA/);
    const half = 'h'.repeat(ROW_MAX_BYTES / 2);
    await db.prepare('INSERT INTO t VALUES (?, ?, ?)').bind('big', half, '').run();
    // a row may grow past the cap from a value already stored: refused, and nothing of it stays
    await expect(db.prepare('UPDATE t SET b = a || ? WHERE id = ?').bind('more', 'big').run()).rejects.toThrow(/2 MB/);
    expect((db.raw.prepare("SELECT length(b) AS n FROM t WHERE id = 'big'").get() as { n: number }).n).toBe(0);
    await expect(db.prepare('INSERT INTO t VALUES (?, ?, ?)').bind('huge', half, half + 'x').run()).rejects.toThrow(/2 MB/);
    expect((db.raw.prepare('SELECT COUNT(*) AS n FROM t').get() as { n: number }).n).toBe(1);
    // inside a batch the whole batch is undone
    await expect(db.batch([
      db.prepare('INSERT INTO t VALUES (?, ?, ?)').bind('small', 's', 's'),
      db.prepare('UPDATE t SET b = a WHERE id = ?').bind('big'),
    ])).rejects.toThrow(/2 MB/);
    expect((db.raw.prepare('SELECT COUNT(*) AS n FROM t').get() as { n: number }).n).toBe(1);
    // up to the cap is fine
    await db.prepare('UPDATE t SET b = ? WHERE id = ?').bind('b'.repeat(ROW_MAX_BYTES / 2 - 10), 'big').run();
  });
});

// ───────────── every statement of the store, through the adapter ─────────────

describe('every statement the store sends', () => {
  /** The SQL texts written in server/store.ts (a `${…}` part stands for anything). */
  const storeStatements = (): RegExp[] => {
    const found = new Set<string>();
    for (const m of (storeText as string).matchAll(/(['`])((?:SELECT|INSERT|UPDATE|DELETE|CREATE|WITH|REPLACE)\b[\s\S]*?)\1/g)) found.add(m[2]!);
    return [...found].map(sql => new RegExp('^' + sql.split(/\$\{[^}]*\}/).map(p => p.replace(/\s+/g, ' ').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 's'));
  };
  const norm = (sql: string): string => sql.replace(/\s+/g, ' ').trim();

  it('reports exactly the rows it changed, and every one is exercised', async () => {
    const storage = memoryObjectStorage();
    // the truth: SQLite's running total of changed rows, read around every statement
    const truth: { sql: string; delta: number }[] = [];
    const total = (): number => Number((storage.raw.prepare('SELECT total_changes() AS n').get() as { n: number }).n);
    const inner = storage.sql.exec.bind(storage.sql);
    storage.sql.exec = (query, ...bindings) => {
      if (query === 'SELECT changes() AS n') return inner(query, ...bindings);
      const before = total();
      const out = inner(query, ...bindings);
      truth.push({ sql: norm(query), delta: total() - before });
      return out;
    };
    // what the adapter said, statement by statement
    const said: { sql: string; changes: number }[] = [];
    const d1 = sqlAsD1(storage);
    const wrap = (sql: string, stmt: D1Stmt): D1Stmt & { inner: D1Stmt; sql: string } => {
      const note = (r: D1Result): D1Result => { said.push({ sql: norm(sql), changes: r.meta?.changes ?? -1 }); return r; };
      return {
        inner: stmt, sql,
        bind: (...v) => wrap(sql, stmt.bind(...v)),
        async first<T>() { const r = note(await stmt.all()); return ((r.results ?? [])[0] as T | undefined) ?? null; },
        async all<T>() { return note(await stmt.all()) as D1Result<T>; },
        async run() { return note(await stmt.run()); },
      };
    };
    const db: D1Like = {
      prepare: sql => wrap(sql, d1.prepare(sql)),
      async batch(list) {
        const out = await d1.batch(list.map(s => (s as ReturnType<typeof wrap>).inner));
        out.forEach((r, i) => said.push({ sql: norm((list[i] as ReturnType<typeof wrap>).sql), changes: r.meta?.changes ?? -1 }));
        return out;
      },
    };
    // a day in the life of a family, touching every function of the store
    let now = Date.UTC(2026, 11, 18, 12);
    const call = async (method: string, path: string, body?: unknown, ip = '10.1.1.1'): Promise<{ status: number; json: any }> => {
      const headers: Record<string, string> = { 'cf-connecting-ip': ip, 'x-shimu': '1' };
      if (body !== undefined) headers['content-type'] = 'application/json';
      const res = await handleApi(new Request('https://shimu.test' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), db, now);
      return { status: res.status, json: await res.json() };
    };
    const code = (await call('POST', '/api/v1/families', {})).json.code as string;
    const F = '/api/v1/f/' + code;
    expect((await call('GET', '/api/v1/f/ZZZZZZZZZZ')).status).toBe(404);              // a miss
    expect((await call('PUT', F + '/doc', { rev: 0, body: 'a' })).status).toBe(200);
    expect((await call('PUT', F + '/doc', { rev: 0, body: 'b' })).status).toBe(409);
    expect((await call('PUT', F + '/p/p1', { rev: 0, device: 'd1', card: 'c', data: 'x' })).status).toBe(200);
    expect((await call('PUT', F + '/p/p1', { rev: 1, device: 'd1', card: 'c', data: 'y' })).status).toBe(200);
    expect((await call('PUT', F + '/p/p1', { rev: 1, device: 'd2', card: 'c', data: 'z' })).status).toBe(409);
    expect((await call('PUT', F + '/p/p1', { rev: 1, device: 'd2', card: 'c', data: 'z', force: true })).status).toBe(200);
    expect((await call('GET', F + '/p/p1')).status).toBe(200);
    expect((await call('GET', F + '/p/p1?prev=1')).status).toBe(200);
    expect((await call('POST', F + '/commands', { commands: [{ id: 'c1', to: 'p1', body: 'm' }, { id: 'c2', to: 'p2', body: 'm' }] })).json).toEqual({ added: 2 });
    expect((await call('POST', F + '/commands', { commands: [{ id: 'c1', to: 'p1', body: 'm' }, { id: 'c3', to: 'p2', body: 'm' }] })).json).toEqual({ added: 1 });
    expect((await call('GET', F)).status).toBe(200);
    expect((await call('POST', F + '/ack', { ids: ['c1', 'c9'] })).json).toEqual({ removed: 1 });
    expect((await call('DELETE', F + '/p/p1')).status).toBe(200);
    expect((await call('PUT', F + '/p/p1', { rev: 0, device: 'd1', card: 'c', data: 'x' })).status).toBe(410);
    now += 401 * 86_400_000;                                                            // the family goes idle
    const other = (await call('POST', '/api/v1/families', {}, '10.1.1.2')).json.code as string;
    expect((await call('GET', F)).status).toBe(404);
    expect((await call('DELETE', '/api/v1/f/' + other)).status).toBe(200);

    // statement by statement, the adapter said what SQLite did
    expect(said.length).toBe(truth.length);
    said.forEach((s, i) => {
      expect(s.sql, `statement ${i}`).toBe(truth[i]!.sql);
      expect(s.changes, s.sql).toBe(truth[i]!.delta);
    });
    // and nothing the store can send went untried
    const ran = new Set(said.map(s => s.sql));
    for (const re of storeStatements()) expect([...ran].some(sql => re.test(sql)), re.source).toBe(true);
    expect(storeStatements().length).toBeGreaterThan(20);
    // the walk really wrote, several rows at once too (the idle family's two waiting messages)
    expect(said.some(s => s.changes === 2 && s.sql.startsWith('DELETE FROM command WHERE family'))).toBe(true);
  });
});

// ───────────── the Worker ─────────────

const cloud = () => memoryNamespace(state => new FamilyCloud(state));
const get = (path: string, env: entry.CloudflareEnv = {}, init: RequestInit = {}): Promise<Response> =>
  site.fetch(new Request('https://shimu.test' + path, init), env);

describe('the Worker', () => {
  it('exports only what the platform accepts: the handler and classes', () => {
    expect(typeof site.fetch).toBe('function');
    for (const [name, value] of Object.entries(entry)) {
      if (name === 'default') continue;
      expect(typeof value, `export "${name}"`).toBe('function');
    }
  });

  it('plays without a family cloud: sync is simply not offered', async () => {
    const ping = await get('/api/v1/ping');
    expect(ping.status).toBe(200);
    expect(await ping.json()).toMatchObject({ ok: true, sync: false });
    expect((await get('/api/v1/families', {}, { method: 'POST' })).status).toBe(503);
  });

  it('keeps every family in the one object named "families"', async () => {
    const ns = cloud();
    const env = { FAMILY_CLOUD: ns };
    expect(await (await get('/api/v1/ping', env)).json()).toMatchObject({ ok: true, sync: true });
    const codes: string[] = [];
    for (const ip of ['10.0.0.1', '10.0.0.2']) {
      const made = await get('/api/v1/families', env, { method: 'POST', headers: { 'cf-connecting-ip': ip, 'content-type': 'application/json', 'x-shimu': '1' }, body: '{}' });
      expect(made.status).toBe(201);
      codes.push(((await made.json()) as { code: string }).code);
    }
    for (const code of codes) expect((await get(`/api/v1/f/${code}`, env, { headers: { 'x-shimu': '1' } })).status).toBe(200);
    expect(ns.names()).toEqual(['families']);
    const rows = objectD1(ns.storageOf('families')).raw.prepare('SELECT COUNT(*) AS n FROM family').get() as { n: number };
    expect(rows.n).toBe(2);
  });

  it('sends only /api to the family cloud', async () => {
    const ns = cloud();
    const env = { FAMILY_CLOUD: ns };
    expect((await get('/api', env)).status).toBe(404);
    expect((await get('/apiary', env)).status).toBe(302);
    expect((await get('/algo/api/v1/ping', env)).status).toBe(302);
    expect(ns.names()).toEqual(['families']);            // only the first one reached it
  });

  it('sends an old bookmark or a mistyped address back to the game', async () => {
    for (const path of ['/matematicas', '/juegos/memoria', '/juegos/', '/index']) {
      const res = await get(path);
      expect(res.status, path).toBe(302);
      expect(res.headers.get('location')).toBe('/');
      expect(res.headers.get('cache-control')).toBe('no-store');
    }
    expect((await get('/vieja', {}, { method: 'HEAD' })).status).toBe(302);
  });

  it('sends a page of the site that was here before back to the game too', async () => {
    for (const path of ['/ingles.html', '/juegos/memoria.HTML', '/vieja.htm']) {
      const res = await get(path);
      expect(res.status, path).toBe(302);
      expect(res.headers.get('location')).toBe('/');
    }
    // whatever the address, when a person opens it as a page
    const opened = await get('/foto.png', {}, { headers: { 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' } });
    expect(opened.status).toBe(302);
    // never in circles: the game's own page is a built file, and if even that is missing the Worker says so
    for (const path of ['/', '/index.html']) {
      const res = await get(path, {}, { headers: { 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' } });
      expect(res.status, path).toBe(503);
      expect(res.headers.get('location')).toBeNull();
    }
  });

  it('says "not found" for a missing file, and never answers one with a page', async () => {
    for (const path of ['/foto.png', '/assets/main-abc.js', '/content/packs/nada.json', '/sw.old.js']) {
      // as a page's own requests ask for them (a script, a picture, a fetch)
      const res = await get(path, {}, { headers: { 'sec-fetch-mode': 'no-cors', 'sec-fetch-dest': 'script' } });
      expect(res.status, path).toBe(404);
      expect(res.headers.get('content-type')).toContain('text/plain');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect((await get(path)).status, path).toBe(404);
    }
  });

  it('asks search engines to stay away from its own answers', async () => {
    for (const path of ['/vieja', '/foto.png', '/ingles.html']) {
      expect((await get(path)).headers.get('x-robots-tag'), path).toBe('noindex, nofollow');
    }
  });

  it('answers in the cloud\'s own words when the family cloud cannot be reached', async () => {
    const broken = { FAMILY_CLOUD: { idFromName: (name: string) => name, get: () => ({ fetch: () => Promise.reject(new Error('Network connection lost.')) }) } };
    const res = await get('/api/v1/ping', broken);
    expect(res.status).toBe(503);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ error: 'unavailable' });
    // also when the object throws before it answers
    const thrown = { FAMILY_CLOUD: { idFromName: (name: string) => name, get: () => ({ fetch: (): Promise<Response> => { throw new Error('code was updated'); } }) } };
    expect((await get('/api/v1/ping', thrown)).status).toBe(503);
  });

  it('asks the family cloud once more for a read, never for a write', async () => {
    const flaky = (fails: number, err: () => unknown = () => new Error('Durable Object reset because its code was updated.')) => {
      const seen: string[] = [];
      const ns = cloud();
      const env = {
        FAMILY_CLOUD: {
          idFromName: (name: string) => ns.idFromName(name),
          get: (id: unknown) => ({
            fetch: async (request: Request): Promise<Response> => {
              seen.push(request.method);
              if (seen.length <= fails) throw err();
              return ns.get(id).fetch(request);
            },
          }),
        },
      };
      return { env, seen };
    };
    let f = flaky(1);
    let res = await get('/api/v1/ping', f.env);
    expect(res.status).toBe(200);
    expect(f.seen).toEqual(['GET', 'GET']);
    f = flaky(2);
    res = await get('/api/v1/ping', f.env);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'unavailable' });
    expect(f.seen).toEqual(['GET', 'GET']);                     // once more, not forever
    for (const method of ['POST', 'PUT', 'DELETE']) {
      f = flaky(1);
      res = await get('/api/v1/families', f.env, { method, headers: { 'content-type': 'application/json' }, body: method === 'DELETE' ? undefined : '{}' });
      expect(res.status, method).toBe(503);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(f.seen, method).toEqual([method]);                  // a write sent twice could land twice
    }
    // an overloaded object, or an error the platform says will not pass, is not asked again
    f = flaky(1, () => Object.assign(new Error('Durable Object is overloaded.'), { overloaded: true, retryable: true }));
    expect((await get('/api/v1/ping', f.env)).status).toBe(503);
    expect(f.seen).toEqual(['GET']);
    f = flaky(1, () => Object.assign(new Error('boom'), { retryable: false }));
    expect((await get('/api/v1/ping', f.env)).status).toBe(503);
    expect(f.seen).toEqual(['GET']);
  });

  it('answers in JSON, never with an error page, when the database inside the object fails', async () => {
    const ns = memoryNamespace(state => {
      const broken = { ...state.storage, sql: { exec: () => { throw new Error('SQLITE_FULL: database or disk is full'); } } };
      return new FamilyCloud({ storage: broken });
    });
    const env = { FAMILY_CLOUD: ns };
    for (const [method, path] of [['GET', '/api/v1/f/ABCDEFGHJK'], ['POST', '/api/v1/families']] as const) {
      const res = await get(path, env, { method, headers: { 'content-type': 'application/json', 'x-shimu': '1' }, body: method === 'POST' ? '{}' : undefined });
      expect(res.status, path).toBeGreaterThanOrEqual(500);
      expect(res.headers.get('content-type'), path).toContain('application/json');
      expect(res.headers.get('cache-control'), path).toBe('no-store');
      expect(Object.keys(await res.json() as object), path).toEqual(['error']);
    }
  });

  it('refuses to be written to outside the family cloud', async () => {
    for (const method of ['POST', 'PUT', 'DELETE']) {
      const res = await get('/', {}, { method });
      expect(res.status, method).toBe(405);
      expect(res.headers.get('allow')).toBe('GET, HEAD');
    }
  });
});

// ───────────── the deploy settings ─────────────

/** wrangler.jsonc without its comment lines. `on` also turns on the lines that wait commented out. */
function wranglerConfig(on: string[] = []): { text: string; json: any } {
  let text: string = wranglerText;
  for (const key of on) {
    const line = new RegExp(`^(\\s*)// ("${key}":.*)$`, 'm');
    expect(text, `a commented "${key}" line`).toMatch(line);
    text = text.replace(line, '$1$2');
  }
  const bare = text.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  return { text, json: JSON.parse(bare) };
}

function headerRules(): Map<string, Map<string, string>> {
  const rules = new Map<string, Map<string, string>>();
  let current: Map<string, string> | null = null;
  for (const line of (headersText as string).split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { current = new Map(); rules.set(line.trim(), current); continue; }
    const at = line.indexOf(':');
    expect(current, `a header before any address: ${line}`).not.toBeNull();
    current!.set(line.slice(0, at).trim().toLowerCase(), line.slice(at + 1).trim());
  }
  return rules;
}

describe('the deploy settings', () => {
  it('build the game behind the release gate, and serve it with the Worker for the rest', () => {
    const { json } = wranglerConfig();
    expect(json.name).toMatch(/^[a-z0-9][a-z0-9-]*$/);
    expect(json.main).toBe('server/cloudflare.ts');      // the module this file imports as `entry`
    expect(json.build.command.startsWith('node tools/release-gate.mjs && ')).toBe(true);
    expect(json.build.command).toContain('npm run build');
    expect(json.assets.directory).toBe('./dist');
    // a missing file must reach the Worker (404 / back to the game), never become a page
    expect(json.assets.not_found_handling).toBe('none');
    expect(json.assets.run_worker_first).toBeUndefined();
    // no fixed addresses here: the site's own address is set in the dashboard and stays there
    expect(json.routes).toBeUndefined();
    expect(json.route).toBeUndefined();
    // …and it is the only one: without these two lines every release would switch the Worker's
    // technical address (and preview addresses) on, as a second public copy of the game
    expect(json.workers_dev).toBe(false);
    expect(json.preview_urls).toBe(false);
  });

  it('keep the files the publishing tool loads into its environment out of the repository', () => {
    const ignored = (ignoreText as string).split('\n').map(l => l.trim());
    for (const line of ['.env*', '.dev.vars*', 'dist/', 'node_modules/']) expect(ignored, line).toContain(line);
  });

  it('carry no account ids, database ids or keys', () => {
    for (const [file, text] of [['wrangler.jsonc', wranglerText], ['public/_headers', headersText], ['.nvmrc', nvmrcText]] as [string, string][]) {
      expect(text, file).not.toMatch(/[0-9a-f]{32}/i);
      expect(text, file).not.toMatch(/account_id|api[_-]?token|secret/i);
    }
  });

  it('do not keep request lines (an /api address carries a family code)', () => {
    const { json } = wranglerConfig();
    expect(json.observability.logs.invocation_logs).toBe(false);
  });

  it('declare the family cloud so that it matches the code, whenever it is turned on', () => {
    const now = wranglerConfig().json;
    const later = wranglerConfig(now.durable_objects ? [] : ['durable_objects', 'migrations']).json;
    const bindings = later.durable_objects.bindings as { name: string; class_name: string }[];
    expect(bindings).toEqual([{ name: 'FAMILY_CLOUD', class_name: 'FamilyCloud' }]);
    expect(typeof (entry as Record<string, unknown>).FamilyCloud).toBe('function');
    // created with the SQLite backend (the store is SQL), by exactly one step
    const steps = later.migrations as { tag: string; new_sqlite_classes?: string[]; new_classes?: string[] }[];
    expect(steps.flatMap(m => m.new_sqlite_classes ?? [])).toEqual(['FamilyCloud']);
    expect(steps.flatMap(m => m.new_classes ?? [])).toEqual([]);
    expect(new Set(steps.map(m => m.tag)).size).toBe(steps.length);
    // both lines travel together: a binding without its creation step cannot be deployed
    expect(!!now.durable_objects).toBe(!!now.migrations);
  });

  it('pin the tool that publishes', () => {
    const scripts: Record<string, string | undefined> = pkg.scripts;
    expect(pkg.devDependencies.wrangler).toMatch(/^\d+\.\d+\.\d+$/);
    // local commands say they are local, so the gate lets them through
    for (const name of ['site:dev', 'site:check']) expect(scripts[name], name).toContain('SHIMU_LOCAL=1 ');
    expect(scripts.deploy).toBeUndefined();
  });

  it('let the page talk only to its own site', () => {
    const all = headerRules().get('/*');
    expect(all).toBeDefined();
    const csp = all!.get('content-security-policy') ?? '';
    for (const rule of ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "connect-src 'self' blob:", "worker-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"]) {
      expect(csp.split(';').map(s => s.trim()), rule).toContain(rule);
    }
    // (the natural voice is WebAssembly that reads its own copy through blob addresses: docs/VOICES.md)
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toMatch(/https?:|\*/);
    // scripts are never inline (styles may be: the UI sets a few by hand)
    expect(csp.split(';').find(s => s.trim().startsWith('script-src'))).not.toContain('unsafe-inline');
    expect(all!.get('x-content-type-options')).toBe('nosniff');
    expect(all!.get('x-frame-options')).toBe('DENY');
    expect(all!.get('referrer-policy')).toBe('no-referrer');
    expect(all!.get('cross-origin-opener-policy')).toBe('same-origin');
    // a family's game, not a public one
    expect(all!.get('x-robots-tag')).toBe('noindex, nofollow');
    for (const off of ['camera=()', 'microphone=()', 'geolocation=()', 'payment=()']) expect(all!.get('permissions-policy')).toContain(off);
  });

  it('keep hashed files for a year and check everything else on each visit', () => {
    const rules = headerRules();
    expect(rules.get('/assets/*')?.get('cache-control')).toBe('public, max-age=31536000, immutable');
    // the page, the service worker, study packs and the task feed get no cache rule of their own
    for (const [address, headers] of rules) {
      if (address === '/assets/*' || address === '/icons/*') continue;
      expect(headers.has('cache-control'), address).toBe(false);
    }
    expect(rules.get('/sw.js')?.get('service-worker-allowed')).toBe('/');
  });
});
