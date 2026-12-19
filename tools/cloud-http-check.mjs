#!/usr/bin/env node
/**
 * The family cloud over real HTTP, against a running site: `npm run site:dev` (the real Workers
 * runtime with a real Durable Object + SQLite) or any other address. It creates two families, runs
 * about 45 checks (57 with both flags) on them and deletes them again (the server allows 10 new families a day per
 * address). Family codes are never printed.
 *
 *   node tools/cloud-http-check.mjs [http://127.0.0.1:8787] [--local-limits] [--fill-day]
 *
 *   --local-limits  also the rate limits (per address, IPv6 by its /48 for new families and its /64
 *                   for wrong codes, 120 wrong codes an hour).
 *                   Only where the client may name its own address in `cf-connecting-ip`, which
 *                   `wrangler dev` allows and the platform never does; it spends made-up addresses.
 *   --fill-day      also the cap of new families for everybody (50 a day): the site then takes
 *                   no new family until midnight UTC. Only on a throwaway local copy; needs
 *                   --local-limits' trick too.
 *
 * Exit code: 0 all passed, 1 a check failed, 2 the family cloud is not turned on there.
 */
const args = process.argv.slice(2);
const B = (args.find(a => !a.startsWith('--')) ?? 'http://127.0.0.1:8787').replace(/\/+$/, '');
const LOCAL_LIMITS = args.includes('--local-limits') || args.includes('--fill-day');
const FILL_DAY = args.includes('--fill-day');
let fails = 0;
const ok = (cond, what, extra = '') => { if (!cond) { fails++; console.log('FAIL', what, extra); } else console.log('ok  ', what); };
/** Every /api answer of the run: all must be JSON and never stored. */
const answers = [];
const call = async (method, path, body, headers = {}) => {
  const res = await fetch(B + path, { method, headers: body === undefined ? { 'x-shimu': '1', ...headers } : { 'content-type': 'application/json', 'x-shimu': '1', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  answers.push({ what: `${method} ${path.startsWith('/api/v1/f/') ? '/api/v1/f/…' : path} → ${res.status}`, type: res.headers.get('content-type') ?? '', store: res.headers.get('cache-control') ?? '', json: typeof json === 'object' });
  return { status: res.status, json, headers: res.headers };
};
/** A new family; its code stays inside this program. */
const create = (headers = {}) => call('POST', '/api/v1/families', {}, headers);
const codeOf = r => (r.status === 201 && r.json && typeof r.json.code === 'string' ? r.json.code : null);
const made = [];      // codes to delete at the end
const rand = n => Math.floor(Math.random() * n);
const ping = await call('GET', '/api/v1/ping');
if (ping.status === 200 && ping.json && ping.json.sync === false) {
  console.log(`The family cloud is not turned on at ${B} (ping says sync: false). See docs/DEPLOY.md §4.`);
  process.exit(2);
}
ok(ping.status === 200 && ping.json.sync === true, 'ping says sync is offered', JSON.stringify(ping.json));
ok(ping.headers.get('cache-control') === 'no-store', 'api answers are never stored');
const fam = await create();
ok(fam.status === 201 && /^[A-Z0-9]{10}$/.test(fam.json?.code ?? ''), 'a family is created', String(fam.status));
const F = '/api/v1/f/' + fam.json.code;
let st = await call('GET', F);
ok(st.status === 200 && st.json.doc.rev === 0 && st.json.profiles.length === 0, 'new family is empty', JSON.stringify(st.json));
ok((await call('GET', '/api/v1/f/AAAAAAAAAA')).status === 404, 'unknown code is not found');
let r = await call('PUT', F + '/doc', { rev: 0, body: 'doc-1' });
ok(r.status === 200 && r.json.rev === 1, 'doc saved at rev 0 → 1', JSON.stringify(r.json));
r = await call('PUT', F + '/doc', { rev: 0, body: 'doc-stale' });
ok(r.status === 409 && r.json.rev === 1 && r.json.body === 'doc-1', 'a stale doc write is refused with the current one', JSON.stringify(r.json));
r = await call('PUT', F + '/doc', { rev: 1, body: 'doc-2' });
ok(r.status === 200 && r.json.rev === 2, 'doc saved at rev 1 → 2');
// two writers at once: exactly one wins
const race = await Promise.all([call('PUT', F + '/doc', { rev: 2, body: 'A' }), call('PUT', F + '/doc', { rev: 2, body: 'B' })]);
ok(race.filter(x => x.status === 200).length === 1 && race.filter(x => x.status === 409).length === 1, 'two writers at once: one wins, one is told', race.map(x => x.status).join(','));
r = await call('PUT', F + '/p/p1', { rev: 0, device: 'dev-a', card: 'card-1', data: 'data-1' });
ok(r.status === 200 && r.json.rev === 1, 'a player is added', JSON.stringify(r.json));
r = await call('PUT', F + '/p/p1', { rev: 1, device: 'dev-a', card: 'card-2', data: 'data-2' });
ok(r.status === 200 && r.json.rev === 2, 'the player is updated by its own device');
r = await call('PUT', F + '/p/p1', { rev: 1, device: 'dev-b', card: 'card-x', data: 'data-x' });
ok(r.status === 409 && r.json.rev === 2 && r.json.device === 'dev-a', 'another device with an old copy is refused', JSON.stringify(r.json));
r = await call('PUT', F + '/p/p1', { rev: 1, device: 'dev-b', card: 'card-b', data: 'data-b', force: true });
ok(r.status === 200 && r.json.rev === 3, 'a forced take-over is accepted', JSON.stringify(r.json));
r = await call('GET', F + '/p/p1?prev=1');
ok(r.status === 200 && r.json.data === 'data-2', 'the replaced copy is kept one step', JSON.stringify(r.json).slice(0, 120));
r = await call('GET', F + '/p/p1');
ok(r.status === 200 && r.json.data === 'data-b' && r.json.device === 'dev-b', 'the player reads back in full');
r = await call('POST', F + '/commands', { commands: [{ id: 'c1', to: 'p1', body: 'hello' }, { id: 'c2', to: 'p1', body: 'again' }] });
ok(r.status === 200 && r.json.added === 2, 'two messages are added', JSON.stringify(r.json));
r = await call('POST', F + '/commands', { commands: [{ id: 'c1', to: 'p1', body: 'hello' }] });
ok(r.status === 200 && r.json.added === 0, 'a repeated message is not added twice', JSON.stringify(r.json));
st = await call('GET', F + '?doc=3&have=p1.3');
ok(st.status === 200 && st.json.commands.length === 2 && st.json.doc.body === undefined && st.json.profiles[0].card === undefined, 'a device that is up to date gets no bodies again', JSON.stringify(st.json).slice(0, 200));
r = await call('POST', F + '/ack', { ids: ['c1', 'nope'] });
ok(r.status === 200 && r.json.removed === 1, 'one message is confirmed', JSON.stringify(r.json));
r = await call('DELETE', F + '/p/p1');
ok(r.status === 200, 'the player is removed');
ok((await call('GET', F + '/p/p1')).status === 410, 'a removed player stays gone');
r = await call('PUT', F + '/p/p1', { rev: 0, device: 'dev-a', card: 'c', data: 'd' });
ok(r.status === 410, 'a removed player cannot come back', String(r.status));
r = await call('PUT', F + '/doc', { rev: 3, body: 'x'.repeat(200_001) });
ok(r.status === 413, 'a document that is too large is refused', String(r.status));
const big = 'd'.repeat(900_000);
r = await call('PUT', F + '/p/p2', { rev: 0, device: 'dev-a', card: 'c', data: big });
ok(r.status === 200, 'the largest allowed saved game is stored', String(r.status) + ' ' + JSON.stringify(r.json).slice(0, 100));
r = await call('PUT', F + '/p/p2', { rev: 1, device: 'dev-b', card: 'c', data: big, force: true });
ok(r.status === 200, 'and replaced by another device (the row then holds two copies)', String(r.status) + ' ' + JSON.stringify(r.json).slice(0, 100));
r = await call('GET', F + '/p/p2');
ok(r.status === 200 && r.json.data.length === 900_000, 'the large saved game reads back whole');
ok((await call('POST', F + '/doc', { rev: 0, body: '' })).status === 405, 'wrong method is refused');
ok((await call('PUT', F + '/doc', undefined)).status === 415, 'a body that is not JSON is refused');
r = await call('DELETE', F);
ok(r.status === 200, 'the family is forgotten');
ok((await call('GET', F)).status === 404, 'and its code no longer works');

// ── a new family needs a JSON request (a form on another site cannot make one) ──
for (const [type, body] of [[null, undefined], ['text/plain', '{}'], ['application/x-www-form-urlencoded', 'a=1'], ['multipart/form-data; boundary=x', '--x--']]) {
  const res = await fetch(B + '/api/v1/families', { method: 'POST', headers: type ? { 'content-type': type, 'x-shimu': '1' } : { 'x-shimu': '1' }, body });
  const j = await res.json().catch(() => null);
  ok(res.status === 415 && j?.error === 'bad_type', `POST /families as ${type ?? 'no type'} is refused (415)`, String(res.status));
}
{
  const res = await fetch(B + '/api/v1/families', { method: 'OPTIONS', headers: { origin: 'https://other.example', 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' } });
  await res.arrayBuffer();
  ok(res.status >= 400 && !res.headers.get('access-control-allow-origin'), 'another site is never allowed to ask (no CORS)', `${res.status} ${res.headers.get('access-control-allow-origin')}`);
}

// ── writes that were on their way when the family was deleted ──
/** Sends the body in two parts; the second only when `release()` is called. */
const slowWrite = (method, path, body) => {
  const text = new TextEncoder().encode(JSON.stringify(body));
  const cut = Math.floor(text.length / 2);
  let release;
  const gate = new Promise(r => { release = r; });
  const stream = new ReadableStream({
    async start(c) { c.enqueue(text.slice(0, cut)); await gate; c.enqueue(text.slice(cut)); c.close(); },
  });
  const answer = fetch(B + path, { method, body: stream, duplex: 'half', headers: { 'content-type': 'application/json', 'x-shimu': '1' } })
    .then(async res => ({ status: res.status, json: await res.json().catch(() => null), type: res.headers.get('content-type') ?? '' }));
  return { answer, release };
};
const raceCode = codeOf(await create());
ok(!!raceCode, 'a second family is created for the race');
if (raceCode) {
  const R = '/api/v1/f/' + raceCode;
  ok((await call('PUT', R + '/p/p_old', { rev: 0, device: 'dev-a', card: 'c', data: 'd' })).status === 200, 'race: a player is there before');
  const slow = [
    ['a new player', slowWrite('PUT', R + '/p/p_new', { rev: 0, device: 'dev-b', card: 'c', data: 'x'.repeat(200_000) })],
    ['a known player', slowWrite('PUT', R + '/p/p_old', { rev: 1, device: 'dev-a', card: 'c', data: 'y'.repeat(200_000) })],
    ['messages', slowWrite('POST', R + '/commands', { commands: [{ id: 'c_late', to: 'p_old', body: 'z'.repeat(3_000) }] })],
    ['the family document', slowWrite('PUT', R + '/doc', { rev: 0, body: 'w'.repeat(150_000) })],
  ];
  // every one of them is past the code check, waiting for its body (a server without the family
  // check at write time answered 200 here and kept the rows: the race is real, not a 404 at the door)
  await new Promise(r => setTimeout(r, 700));
  r = await call('DELETE', R);
  ok(r.status === 200, 'race: the family is deleted while four uploads are half-way');
  for (const [, w] of slow) w.release();
  for (const [what, w] of slow) {
    const a = await w.answer;
    ok(a.status === 404 && a.json?.error === 'not_found' && a.type.includes('application/json'), `race: ${what} arriving after the delete is refused (404)`, `${a.status} ${JSON.stringify(a.json)}`);
  }
  ok((await call('GET', R)).status === 404, 'race: the code stays unknown (nothing came back)');
}

// ── the rate limits (only where the client may name its address: wrangler dev) ──
const v4 = () => `198.18.${rand(256)}.${1 + rand(254)}`;
const as = ip => ({ 'cf-connecting-ip': ip });
if (LOCAL_LIMITS) {
  const a = v4(), b = v4();
  const codes = [];
  for (let i = 0; i < 10; i++) { const c = codeOf(await create(as(a))); if (c) codes.push(c); }
  const over = await create(as(a));
  const other = await create(as(b));
  made.push(...codes, codeOf(other));
  if (over.status === 429 && other.status === 201) {
    ok(codes.length === 10, 'limits: one address makes 10 families a day', String(codes.length));
    ok(true, 'limits: the 11th is refused (429) and another address is not affected');
    ok((await create(as('::ffff:' + a))).status === 429, 'limits: the same IPv4 written as IPv6 is the same address');
    const p = `2001:db8:${rand(0xffff).toString(16)}:${rand(0xfff0).toString(16)}`;
    const six = [];
    for (let i = 1; i <= 10; i++) six.push(await create(as(`${p}::${i.toString(16)}`)));
    made.push(...six.map(codeOf));
    ok(six.every(x => x.status === 201), 'limits: 10 families from 10 addresses of one IPv6 /64');
    ok((await create(as(`${p}:ffff:1234:5:6`))).status === 429, 'limits: an 11th address of that /64 is refused');
    const sibling = p.replace(/:([0-9a-f]+)$/, (_m, g) => ':' + (parseInt(g, 16) + 1).toString(16));
    ok((await create(as(sibling + '::1'))).status === 429, 'limits: another /64 of the same /48 is refused too (new families count by /48)');
    const next = await create(as(p.replace(/^(2001:db8:)([0-9a-f]+)(:.*)$/, (_m, h, g, t) => h + ((parseInt(g, 16) + 1) & 0xffff).toString(16) + t) + '::1'));
    made.push(codeOf(next));
    ok(next.status === 201, 'limits: the next /48 is not affected');
    // 120 wrong codes an hour, then the same answer for every code
    const known = codes[0];
    const m = v4();
    const alphabet = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
    const wrong = () => Array.from({ length: 10 }, () => alphabet[rand(alphabet.length)]).join('');
    let misses = 0;
    for (let i = 0; i < 120; i++) if ((await call('GET', '/api/v1/f/' + wrong(), undefined, as(m))).status === 404) misses++;
    ok(misses === 120, 'limits: 120 mistyped codes in an hour are still answered (404)', String(misses));
    const real = await call('GET', '/api/v1/f/' + known, undefined, as(m));
    const fake = await call('GET', '/api/v1/f/' + wrong(), undefined, as(m));
    ok(real.status === 429 && fake.status === 429 && JSON.stringify(real.json) === JSON.stringify(fake.json), 'limits: then a real code and a wrong one get the same answer (429)', `${real.status}/${fake.status}`);
    ok((await call('GET', '/api/v1/f/' + known, undefined, as(v4()))).status === 200, 'limits: the family itself still works from elsewhere');
  } else {
    console.log(`note: this site does not let the client name its address (${over.status}/${other.status}); limits not checked`);
  }
}

// ── the cap for everybody: 50 new families a day ──
if (FILL_DAY) {
  let n = 0;
  let refused = null;
  for (let i = 0; i < 60 && !refused; i++) {
    const ip = v4();
    for (let k = 0; k < 10; k++) {
      const x = await create(as(ip));
      if (x.status === 201) { n++; made.push(codeOf(x)); } else { refused = x; break; }
    }
  }
  ok(refused?.status === 429 && refused.json?.error === 'rate_limited', `day cap: new families stop at the day's cap (this run made ${n})`, String(refused?.status));
  ok((await create(as(v4()))).status === 429 && (await create(as(`2001:db8:${rand(0xffff).toString(16)}::1`))).status === 429, 'day cap: from any address');
  ok(n <= 50, 'day cap: never more than 50 in a day', String(n));
}

// clean up what the limit checks made
let gone = 0;
for (const c of made.filter(Boolean)) if ((await call('DELETE', '/api/v1/f/' + c)).status === 200) gone++;
if (made.length) ok(gone === made.filter(Boolean).length, `the ${gone} families made for the limits are deleted again`);

const bad = answers.filter(x => !x.type.includes('application/json') || x.store !== 'no-store' || !x.json);
ok(bad.length === 0, `every one of the ${answers.length} /api answers was JSON and never stored`, bad.slice(0, 3).map(x => x.what).join('; '));
console.log('note: a failure inside the cloud (503 JSON, a read asked once more) cannot be caused from outside: tests/server/cloudflare.test.ts');
console.log(fails ? `\n${fails} FAILED` : '\nall checks passed');
process.exit(fails ? 1 : 0);
