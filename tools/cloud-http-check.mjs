#!/usr/bin/env node
/**
 * The family cloud over real HTTP, against a running site: `npm run site:dev` (the real Workers
 * runtime with a real Durable Object + SQLite) or any other address. It creates one family, runs
 * 30 checks on it and deletes it again (the server allows 10 new families a day per address).
 *
 *   node tools/cloud-http-check.mjs [http://127.0.0.1:8787]
 *
 * Exit code: 0 all passed, 1 a check failed, 2 the family cloud is not turned on there.
 */
const B = (process.argv[2] ?? 'http://127.0.0.1:8787').replace(/\/+$/, '');
let fails = 0;
const ok = (cond, what, extra = '') => { if (!cond) { fails++; console.log('FAIL', what, extra); } else console.log('ok  ', what); };
const call = async (method, path, body, headers = {}) => {
  const res = await fetch(B + path, { method, headers: body === undefined ? headers : { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, json, headers: res.headers };
};
const ping = await call('GET', '/api/v1/ping');
if (ping.status === 200 && ping.json && ping.json.sync === false) {
  console.log(`The family cloud is not turned on at ${B} (ping says sync: false). See docs/DEPLOY.md §4.`);
  process.exit(2);
}
ok(ping.status === 200 && ping.json.sync === true, 'ping says sync is offered', JSON.stringify(ping.json));
ok(ping.headers.get('cache-control') === 'no-store', 'api answers are never stored');
const fam = await call('POST', '/api/v1/families');
ok(fam.status === 201 && /^[A-Z0-9]{10}$/.test(fam.json.code), 'a family is created', JSON.stringify(fam.json));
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
console.log(fails ? `\n${fails} FAILED` : '\nall checks passed');
process.exit(fails ? 1 : 0);
