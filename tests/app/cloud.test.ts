/**
 * The family-cloud network client (src/app/cloud.ts) against the real server code, in-process:
 * flows (§5.5, §5.4), the round (§4), when rounds run (events, timer, back-off, online/visible),
 * and an unlinked game that never touches the network.
 */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import * as sel from '../../src/core/selectors';
import { cloudErrorText, type CloudError } from '../../src/core/cloud';
import type { ProfileId } from '../../src/core/types';
import { localMs } from '../integration/helpers';
import { createCloudClient, type HttpInit } from '../../src/app/cloud';
import { AV, Dev, Net, expectOk, quest, settleAll, type NetReq } from './cloud_rig';
import { LIMITS } from '../../server/store';

const T0 = localMs(2026, 12, 21, 8, 0);
const TASK = { title: 'Tender la cama', icon: 'star', category: 'hogar', effort: 2, schedule: { kind: 'daily' as const }, needsApproval: true };

async function family() {
  const net = new Net();
  const tab = new Dev('tablet', net, T0);
  const A = expectOk(tab.a.createProfile({ name: 'Ana', avatar: AV }));
  const B = expectOk(tab.a.createProfile({ name: 'Beto', avatar: { ...AV, species: 'panda' } }));
  expectOk(tab.a.addTask(TASK as never));
  const made = expectOk(await tab.client.create());
  const phone = new Dev('phone', net, T0 + 60_000);
  expectOk(await phone.client.join(made.codeText.toLowerCase()));
  await settleAll([tab, phone]);
  tab.take(); phone.take();
  return { net, tab, phone, A, B, code: made.code };
}

const wallet = (d: Dev, pid: ProfileId) => ({ ...d.save.profiles[pid]!.wallet });

describe('an unlinked game', () => {
  it('never makes a request: start, play, timers, syncNow, hidden', async () => {
    const net = new Net();
    const d = new Dev('solo', net, T0);
    const A = expectOk(d.a.createProfile({ name: 'Ana', avatar: AV }));
    expectOk(d.a.addTask(TASK as never));
    expectOk(d.a.selectProfile(A));
    expectOk(d.a.completeQuest(quest(d, A, 'Tender la cama')!.id));
    expectOk(d.a.approveQuest(A, quest(d, A, 'Tender la cama')!.id, true));
    await d.wait(10 * 60_000);
    d.client.wake('online');
    d.client.wake('visible');
    d.client.soon();
    await d.client.hidden();
    expect(expectOk(await d.client.syncNow())).toEqual({ rounds: 0, changed: false });
    await d.wait(10 * 60_000);
    expect(net.requests()).toBe(0);
    expect(d.timers.waiting()).toEqual([]);
    const st = d.client.status.get();
    expect(st).toMatchObject({ linked: false, state: 'off', available: null, problem: null, lastError: null });
    expect(d.save.cloud).toBeUndefined();
  });

  it('available() asks the server only when called', async () => {
    const net = new Net();
    const d = new Dev('solo', net, T0);
    expect(expectOk(await d.client.available())).toBe(true);
    expect(d.client.status.get().available).toBe(true);
    expect(net.log.map(l => l.path)).toEqual(['ping']);
    net.noDb = true;
    expect(expectOk(await d.client.available())).toBe(false);
    net.fault = () => ({ status: 404, raw: '<html>no api here</html>' });
    expect(expectOk(await d.client.available())).toBe(false);
    net.fault = () => 'offline';
    expect(await d.client.available()).toEqual({ ok: false, error: 'offline' });
    expect(d.client.status.get().available).toBe(false);
    expect(d.save.cloud).toBeUndefined();
  });
});

describe('create and join (§5.5)', () => {
  it('create: every player local, uploaded with this device id; the document uploaded; status ok', async () => {
    const net = new Net();
    const tab = new Dev('tablet', net, T0);
    const A = expectOk(tab.a.createProfile({ name: 'Ana', avatar: AV }));
    expectOk(tab.a.addTask(TASK as never));
    const seen: string[] = [];
    tab.client.status.subscribe(s => seen.push(s.state));
    const r = expectOk(await tab.client.create());
    expect(r.code).toMatch(/^[A-Z2-9]{10}$/);
    expect(r.codeText).toBe(`${r.code.slice(0, 5)}-${r.code.slice(5)}`);
    expect(r.synced).toBe(true);
    expect(tab.save.cloud!.local).toEqual([A]);
    expect(net.rows().map(x => [x.id, x.device])).toEqual([[A, tab.save.cloud!.device]]);
    expect(sel.cloudDocPush(tab.save)).toBeNull();
    expect(sel.cloudUploads(tab.save)).toEqual([]);
    const st = tab.client.status.get();
    expect(st).toMatchObject({ linked: true, state: 'ok', problem: null, lastError: null, available: true });
    expect(st.lastSyncAt).toBe(T0);
    expect(st.info.codeText).toBe(r.codeText);
    expect(seen).toContain('syncing');
    expect(seen[seen.length - 1]).toBe('ok');
    // already linked
    expect(await tab.client.create()).toEqual({ ok: false, error: 'already_done' });
  });

  it('join with the code typed in any form; the phone sees the players as copies and the tasks', async () => {
    const { tab, phone, A, B } = await family();
    expect(phone.save.cloud!.local).toEqual([]);
    expect(phone.save.order).toEqual([A, B]);
    expect(Object.values(phone.save.family.tasks).map(t => t.title)).toEqual(['Tender la cama']);
    expect(phone.client.status.get().state).toBe('ok');
    expect(phone.save.profiles[A]!.name).toBe('Ana');
    expect(tab.save.cloud!.outbox).toEqual([]);
  });

  it('join errors: bad code (no request), unknown code, too many tries, offline, already linked', async () => {
    const net = new Net();
    const tab = new Dev('tablet', net, T0);
    expectOk(tab.a.createProfile({ name: 'Ana', avatar: AV }));
    const { code } = expectOk(await tab.client.create());
    const d = new Dev('new', net, T0);
    const before = net.requests();
    expect(await d.client.join('hola')).toEqual({ ok: false, error: 'bad_code' });
    expect(await d.client.join('ABCDE-FGHJ1')).toEqual({ ok: false, error: 'bad_code' }); // 1 is not in the alphabet
    expect(net.requests()).toBe(before);
    expect(await d.client.join('ZZZZZ-ZZZZZ')).toEqual({ ok: false, error: 'not_found' });
    for (let i = 0; i < LIMITS.missesPerHour + 5; i++) await d.client.join('ZZZZZ-ZZZZ' + (i % 2 ? 'Y' : 'X'));
    expect(await d.client.join(code)).toEqual({ ok: false, error: 'rate_limited' });
    d.online = false;
    expect(await d.client.join(code)).toEqual({ ok: false, error: 'offline' });
    expect(d.save.cloud).toBeUndefined();
    expect(await tab.client.join(code)).toEqual({ ok: false, error: 'already_done' });
    for (const e of ['bad_code', 'not_found', 'rate_limited', 'offline'] as CloudError[]) {
      expect(cloudErrorText(e, 'join')).toMatch(/[a-z]/);
    }
    expect(cloudErrorText('not_found', 'join')).toBe('No encontramos esa familia. Revisa el código, por favor.');
    // a parent who tries once when the day's new families are used up is not told they tried too often
    expect(cloudErrorText('rate_limited', 'create')).toBe('Hoy ya no se pueden crear familias nuevas. Intenta mañana.');
    expect(cloudErrorText('full', 'create')).toBe('Ya no hay lugar para familias nuevas en la nube.');
  });

  it('join fails cleanly when a player cannot be read; retries when one is deleted meanwhile', async () => {
    const { net, code, A } = await family();
    const d = new Dev('new', net, T0);
    expectOk(d.a.createProfile({ name: 'Cata', avatar: AV }));
    const before = JSON.stringify(d.save);
    net.fault = r => (r.path.includes('/p/') ? { status: 500, body: { error: 'server' } } : undefined);
    expect(await d.client.join(code)).toEqual({ ok: false, error: 'server' });
    net.fault = r => (r.path.includes('/p/') ? 'garbage' : undefined);
    expect(await d.client.join(code)).toEqual({ ok: false, error: 'server' });
    expect(JSON.stringify(d.save)).toBe(before);
    let first = true;
    net.fault = r => {
      if (r.method === 'GET' && r.path.endsWith(`/p/${A}`) && first) { first = false; return { status: 410, body: { error: 'gone' } }; }
      return undefined;
    };
    const r = expectOk(await d.client.join(code));
    expect(r.copies.length).toBe(2);
    expect(r.local.length).toBe(1);
    expect(net.log.filter(l => l.path === 'f/·' && l.method === 'GET').length).toBeGreaterThanOrEqual(4);
  });

  it('create: refused, offline or lost answer leave the game unlinked; trying again works', async () => {
    const net = new Net();
    const d = new Dev('tablet', net, T0);
    expectOk(d.a.createProfile({ name: 'Ana', avatar: AV }));
    net.fault = () => ({ status: 429, body: { error: 'rate_limited' } });
    expect(await d.client.create()).toEqual({ ok: false, error: 'rate_limited' });
    net.fault = () => 'lose';
    expect(await d.client.create()).toEqual({ ok: false, error: 'offline' });
    net.fault = () => ({ status: 503, body: { error: 'unavailable' } });
    expect(await d.client.create()).toEqual({ ok: false, error: 'unavailable' });
    net.fault = () => ({ status: 201, body: { code: 'not a code' } });
    expect(await d.client.create()).toEqual({ ok: false, error: 'server' });
    expect(d.save.cloud).toBeUndefined();
    net.fault = null;
    expectOk(await d.client.create());
    expect(d.save.cloud).toBeDefined();
  });
});

describe('a round (§4)', () => {
  it('runs the steps in order: list, fetch, upload, document, send, confirm, delete', async () => {
    const { net, tab, phone, A, B } = await family();
    const C = expectOk(tab.a.createProfile({ name: 'Cata', avatar: AV }));
    await tab.settle();
    await phone.settle();
    expectOk(tab.a.selectProfile(A));
    expectOk(tab.a.completeQuest(quest(tab, A, 'Tender la cama')!.id));
    await tab.settle();
    await phone.settle();
    expectOk(phone.a.approveQuest(A, quest(phone, A, 'Tender la cama')!.id, true));
    expectOk(phone.a.deleteProfile(C));
    expectOk(phone.a.addTask({ ...TASK, title: 'Regar' } as never));
    net.log = [];
    await phone.client.syncNow();
    expect(net.log.map(l => `${l.method} ${l.path.replace(/\?.*/, '')}`)).toEqual([
      'GET f/·', 'PUT f/·/doc', 'POST f/·/commands', `DELETE f/·/p/${C}`,
    ]);
    net.log = [];
    await tab.client.syncNow();
    const steps = net.log.map(l => `${l.method} ${l.path.replace(/\?.*/, '')}`);
    expect(steps[0]).toBe('GET f/·');
    expect(steps).toContain(`PUT f/·/p/${A}`);
    expect(steps).toContain('POST f/·/ack');
    expect(steps.indexOf('POST f/·/ack')).toBeGreaterThan(steps.indexOf(`PUT f/·/p/${A}`));
    expect(tab.save.profiles[C]).toBeUndefined();
    expect(quest(tab, A, 'Tender la cama')!.status).toBe('done');
    expect(Object.values(tab.save.family.tasks).map(t => t.title).sort()).toEqual(['Regar', 'Tender la cama']);
    expect(net.commandCount()).toBe(0);
    await settleAll([phone, tab]);
    expect(phone.save.profiles[A]!.wallet).toEqual(tab.save.profiles[A]!.wallet);
    expect(phone.save.order).toEqual([A, B]);
  });

  it('a forgotten family code: problem gone, syncing stops, never unlinks; a parent can upload it again', async () => {
    const { net, tab, phone, A } = await family();
    expectOk(await phone.client.deleteFamily());
    expect(phone.save.cloud).toBeUndefined();
    const r = await tab.client.syncNow();
    expect(r).toEqual({ ok: false, error: 'not_found' });
    expect(tab.save.cloud!.problem).toBe('gone');
    expect(tab.client.status.get()).toMatchObject({ linked: true, state: 'error', problem: 'gone', lastError: 'not_found' });
    expect(tab.save.profiles[A]).toBeDefined();
    net.log = [];
    expectOk(tab.a.selectProfile(A));
    expectOk(tab.a.completeQuest(quest(tab, A, 'Tender la cama')!.id));
    await tab.wait(60 * 60_000);
    expect(net.requests('tablet')).toBe(0); // no automatic round while gone
    expect(tab.save.cloud).toBeDefined();
    // "Sincronizar ahora" asks once more
    expect(await tab.client.syncNow()).toEqual({ ok: false, error: 'not_found' });
    expect(net.requests('tablet')).toBe(1);
    expect(cloudErrorText('not_found', 'sync')).toBe('Esta familia ya no está en la nube.');
    // upload the family again under a new code
    const again = expectOk(await tab.client.create());
    expect(again.synced).toBe(true);
    expect(tab.save.cloud!.problem).toBeNull();
    expect(net.rows().filter(x => x.id === A)).toHaveLength(1);
  });

  it('an answer that is not ours (a page, garbage, a wrong shape) never reaches the game', async () => {
    const { net, tab } = await family();
    const before = JSON.stringify(tab.save);
    for (const f of [
      { status: 404, raw: '<html>Not here</html>' },
      { status: 200, raw: '<html>app shell</html>' },
      { status: 200, body: { now: 1, doc: { rev: 'x' }, profiles: [], commands: [] } },
      { status: 200, body: { now: 1, doc: { rev: 1 }, profiles: 'no', commands: [] } },
      { status: 200, body: [] },
    ]) {
      net.fault = r => (r.method === 'GET' ? f : undefined);
      const r = await tab.client.syncNow();
      expect(r.ok).toBe(false);
      expect(tab.save.cloud!.problem).toBeNull();
    }
    expect(JSON.stringify(tab.save)).toBe(before);
    expect(tab.client.status.get()).toMatchObject({ state: 'error', lastError: 'server' });
    net.fault = null;
    expectOk(await tab.client.syncNow());
    expect(tab.client.status.get()).toMatchObject({ state: 'ok', lastError: null });
  });

  it('the family document edited on both devices offline: the conflict loop merges by the rules', async () => {
    const { tab, phone } = await family();
    tab.online = false; phone.online = false;
    expectOk(phone.a.addTask({ ...TASK, title: 'Del teléfono' } as never));
    expectOk(tab.a.addTask({ ...TASK, title: 'De la tableta' } as never));
    expectOk(phone.a.setOptions({ dailyPasses: 3 }));
    expectOk(tab.a.setOptions({ dayStartHour: 5 }));
    await phone.wait(10_000); await tab.wait(10_000);
    expect(tab.client.status.get().state).toBe('offline');
    tab.online = true; phone.online = true;
    tab.client.wake('online'); await tab.client.idle();
    phone.client.wake('online'); await phone.client.idle();
    await settleAll([tab, phone]);
    for (const d of [tab, phone]) {
      expect(Object.values(d.save.family.tasks).map(t => t.title).sort()).toEqual(['De la tableta', 'Del teléfono', 'Tender la cama']);
      expect(d.save.family.options.dailyPasses).toBe(3);
      expect(d.save.family.options.dayStartHour).toBe(5);
      expect(sel.cloudDocPush(d.save)).toBeNull();
    }
  });

  it('size and room limits are quiet: the rest of the round goes on', async () => {
    const { net, tab, phone, A } = await family();
    expectOk(phone.a.sendLetter(A, { title: 'Hola', body: 'Te quiero' }));
    expectOk(tab.a.selectProfile(A));
    expectOk(tab.a.completeQuest(quest(tab, A, 'Tender la cama')!.id));
    net.fault = r => (r.method === 'POST' && r.path.endsWith('/commands') ? { status: 507, body: { error: 'full' } } : undefined);
    expectOk(await phone.client.syncNow());
    expect(phone.client.status.get()).toMatchObject({ state: 'ok', lastError: 'full' });
    expect(phone.save.cloud!.outbox.length).toBe(1);
    net.fault = r => (r.method === 'PUT' && r.path.includes('/p/') ? { status: 413, body: { error: 'too_large' } } : undefined);
    expectOk(await tab.client.syncNow());
    expect(tab.client.status.get().lastError).toBe('too_large');
    net.fault = null;
    await settleAll([phone, tab]);
    expect(tab.save.profiles[A]!.mailbox.filter(l => l.title === 'Hola')).toHaveLength(1);
    expect(phone.save.cloud!.outbox).toEqual([]);
    expect(quest(phone, A, 'Tender la cama')!.status).toBe('pending');
  });
});

describe('when rounds run', () => {
  it('3 s after an important event, not before; the client\'s own changes trigger nothing', async () => {
    const { net, tab, A } = await family();
    await tab.wait(1); // nothing pending
    net.log = [];
    expectOk(tab.a.selectProfile(A));
    expectOk(tab.a.completeQuest(quest(tab, A, 'Tender la cama')!.id));
    await tab.wait(CONFIG.cloud.eventDelayMs - 1);
    expect(net.requests()).toBe(0);
    await tab.wait(1);
    expect(net.requests()).toBeGreaterThan(0);
    expect(sel.cloudUploads(tab.save)).toEqual([]);
    // after the round only the 2-minute timer waits
    expect(tab.timers.waiting()).toEqual([CONFIG.cloud.intervalMs]);
  });

  it('a parent action on the phone (task, approval, letter) is sent 3 s later', async () => {
    const { net, phone, A } = await family();
    net.log = [];
    expectOk(phone.a.sendLetter(A, { title: 'Hola', body: '¡Ánimo!' }));
    await phone.wait(CONFIG.cloud.eventDelayMs);
    expect(net.log.some(l => l.path.endsWith('/commands'))).toBe(true);
    expect(phone.save.cloud!.outbox.every(c => c.sent)).toBe(true);
    net.log = [];
    expectOk(phone.a.addTask({ ...TASK, title: 'Regar' } as never));
    await phone.wait(CONFIG.cloud.eventDelayMs);
    expect(net.log.some(l => l.path.endsWith('/doc'))).toBe(true);
  });

  it('every 2 minutes while visible; hidden: none; back to the foreground: at once', async () => {
    const { net, tab } = await family();
    net.log = [];
    await tab.wait(CONFIG.cloud.intervalMs);
    expect(net.requests()).toBe(1);
    await tab.wait(CONFIG.cloud.intervalMs);
    expect(net.requests()).toBe(2);
    tab.visible = false;
    await tab.wait(CONFIG.cloud.intervalMs * 5);
    expect(net.requests()).toBe(2); // the waiting timer found the page hidden: no request, no new timer
    expect(tab.timers.waiting()).toEqual([]);
    tab.visible = true;
    tab.client.wake('visible');
    await tab.client.idle();
    expect(net.requests()).toBe(3);
  });

  it('backs off 15 s, 1 min, 5 min while the server cannot be reached; online again: at once', async () => {
    const { net, tab } = await family();
    net.fault = () => 'offline';
    const r = await tab.client.syncNow();
    expect(r).toEqual({ ok: false, error: 'offline' });
    expect(tab.client.status.get()).toMatchObject({ state: 'offline', lastError: 'offline' });
    expect(tab.timers.waiting()).toEqual([15_000]);
    await tab.wait(15_000);
    expect(tab.client.failures).toBe(2);
    expect(tab.timers.waiting()).toEqual([60_000]);
    await tab.wait(60_000);
    expect(tab.timers.waiting()).toEqual([300_000]);
    await tab.wait(300_000);
    expect(tab.timers.waiting()).toEqual([300_000]);
    // events while backing off wait for the retry
    expectOk(tab.a.addTask({ ...TASK, title: 'Regar' } as never));
    expect(tab.timers.waiting()).toEqual([300_000]);
    net.fault = null;
    tab.client.wake('online');
    await tab.client.idle();
    expect(tab.client.failures).toBe(0);
    expect(tab.client.status.get()).toMatchObject({ state: 'ok', lastError: null });
    expect(sel.cloudDocPush(tab.save)).toBeNull();
    expect(tab.timers.waiting()).toEqual([CONFIG.cloud.intervalMs]);
  });

  it('server errors (429, 500, 503) and timeouts back off as well and are reported quietly', async () => {
    const { net, tab } = await family();
    for (const [f, err] of [
      [{ status: 429, body: { error: 'rate_limited' } }, 'rate_limited'],
      [{ status: 500, body: { error: 'server' } }, 'server'],
      [{ status: 503, body: { error: 'unavailable' } }, 'unavailable'],
      ['timeout', 'offline'],
      ['lose_timeout', 'offline'],
    ] as const) {
      net.fault = () => f;
      expect(await tab.client.syncNow()).toEqual({ ok: false, error: err });
      expect(tab.client.status.get().lastError).toBe(err);
    }
    expect(tab.client.failures).toBe(5);
    net.fault = null;
    expectOk(await tab.client.syncNow());
  });

  it('navigator says offline: no request at all until it says online', async () => {
    const { net, tab } = await family();
    tab.online = false;
    net.log = [];
    expect(await tab.client.syncNow()).toEqual({ ok: false, error: 'offline' });
    await tab.wait(CONFIG.cloud.intervalMs * 3);
    expect(net.requests()).toBe(0);
    expect(tab.client.status.get().state).toBe('offline');
    tab.online = true;
    tab.client.wake('online');
    await tab.client.idle();
    expect(net.requests()).toBe(1);
    expect(tab.client.status.get().state).toBe('ok');
  });

  it('hidden: one last quick round only when there is something to send', async () => {
    const { net, phone, A } = await family();
    const inits: boolean[] = [];
    net.fault = r => { inits.push(true); void r; return undefined; };
    await phone.client.hidden();
    expect(inits.length).toBe(0);
    expectOk(phone.a.sendLetter(A, { title: 'Hola', body: 'Buenas noches' }));
    await phone.client.hidden();
    expect(inits.length).toBeGreaterThan(0);
    expect(phone.save.cloud!.outbox.every(c => c.sent)).toBe(true);
  });

  it('hidden: every write leaves at once, before any answer (a closing tab runs nothing after pagehide)', async () => {
    // tools/cloud-e2e.mjs found it in a real browser: closing the tab sent only the listing GET, so
    // the progress since the last round stayed on the device until the next launch
    const { net, tab, phone, A } = await family();
    const closing = { on: false };
    const sent: string[] = [];
    const dying = (d: Dev) => {
      const inner = net.fetchFor(d.name + '-closing', d.timers);
      d.client.stop();
      const client = createCloudClient({
        game: d.game, timers: d.timers,
        fetch: (url, init) => {
          if (!closing.on) return inner(url, init);
          sent.push(`${d.name} ${init.method} ${url.replace(/f\/[A-Z0-9]+/, 'f/·').replace(/\?.*$/, '?…')}${init.keepalive ? ' keepalive' : ''}`);
          return new Promise(() => undefined); // the page is gone: no answer is ever read
        },
      });
      return client;
    };
    const tabClient = dying(tab);
    const phoneClient = dying(phone);
    tabClient.start(); phoneClient.start();
    await tabClient.idle(); await phoneClient.idle();
    expectOk(tab.a.selectProfile(A));
    expectOk(tab.a.completeQuest(quest(tab, A, 'Tender la cama')!.id)); // Ana's data changed
    expectOk(tab.a.addTask({ ...TASK, title: 'Regar' } as never));       // the family document changed
    expectOk(phone.a.sendLetter(A, { title: 'Hola', body: 'Buenas noches' })); // a message for a copy
    closing.on = true;
    void tabClient.hidden();
    void phoneClient.hidden();
    await new Promise(r => setTimeout(r, 0));
    expect(sent).toContain(`tablet PUT api/v1/f/·/p/${A} keepalive`);
    expect(sent).toContain('tablet PUT api/v1/f/·/doc keepalive');
    expect(sent).toContain('phone POST api/v1/f/·/commands keepalive');
    tabClient.stop(); phoneClient.stop();
  });

  it('hidden: answers that still arrive are recorded; a lost one is sorted out by the next round', async () => {
    const { net, tab, phone, A } = await family();
    expectOk(tab.a.selectProfile(A));
    expectOk(tab.a.completeQuest(quest(tab, A, 'Tender la cama')!.id));
    expectOk(tab.a.addTask({ ...TASK, title: 'Regar' } as never));
    net.log = [];
    await tab.client.hidden();
    expect(net.log.map(l => `${l.method} ${l.path.replace(/\/p\/.*/, '/p/·')} ${l.status}`).sort()).toEqual(['PUT f/·/doc 200', 'PUT f/·/p/· 200', 'PUT f/·/p/· 200']); // the new task is on both days
    expect(sel.cloudUploads(tab.save)).toEqual([]);
    expect(sel.cloudDocPush(tab.save)).toBeNull();
    // the answers of a second quick round get lost: the next full round takes our own revisions back
    expectOk(tab.a.completeQuest(quest(tab, A, 'Regar')!.id));
    net.fault = r => (r.method === 'PUT' ? 'lose' : undefined);
    await tab.client.hidden();
    net.fault = null;
    expect(sel.cloudUploads(tab.save).length).toBe(1);
    expectOk(await tab.client.syncNow());
    expect(sel.cloudUploads(tab.save)).toEqual([]);
    await settleAll([tab, phone]);
    expect(phone.save.profiles[A]!.day.quests.find(q => q.title === 'Regar')!.status).toBe(tab.save.profiles[A]!.day.quests.find(q => q.title === 'Regar')!.status);
  });

  it('one round at a time: calls during a round share it or wait for it', async () => {
    const { net, tab } = await family();
    net.log = [];
    const [r1, r2, r3] = await Promise.all([tab.client.syncNow(), tab.client.syncNow(), tab.client.syncNow()]);
    expect(r1.ok && r2.ok && r3.ok).toBe(true);
    const lists = net.log.filter(l => l.method === 'GET' && l.path.startsWith('f/·?'));
    expect(lists.length).toBe(2); // the running one, then one more for the callers who came during it
  });
});

describe('the PIN of a family in the cloud', () => {
  it('cannot be cleared with the multiplication; the family code clears it, or the device leaves first', async () => {
    const { net, tab, phone, code } = await family();
    expectOk(tab.a.setPin('1357'));
    await settleAll([tab, phone]);
    expect(phone.a.checkPin('1357')).toBe(true);
    // a child at the gate of the tablet: the multiplication does nothing on a linked device
    const ch = tab.a.pinChallenge();
    expect(tab.a.resetPin(ch, ch.a * ch.b)).toEqual({ ok: false, error: 'not_allowed' });
    expect(tab.a.resetPinWithCode('ZZZZZ-ZZZZZ')).toEqual({ ok: false, error: 'wrong_pin' });
    await settleAll([tab, phone]);
    expect(tab.a.checkPin('1357') && phone.a.checkPin('1357')).toBe(true);
    // a parent with the code: the code alone changes nothing (a sync round now carries the old PIN)
    expectOk(tab.a.resetPinWithCode(code.toLowerCase().replace(/(.{5})/, '$1-')));
    expect(tab.a.checkPin('1357')).toBe(true);
    await settleAll([tab, phone]);
    expect(tab.a.checkPin('1357') && phone.a.checkPin('1357')).toBe(true);
    // …then the new PIN replaces the old one in one step, for the whole family
    expect(tab.a.resetPinWithCode('ZZZZZ-ZZZZZ', '2468')).toEqual({ ok: false, error: 'wrong_pin' });
    expectOk(tab.a.resetPinWithCode(code.toLowerCase().replace(/(.{5})/, '$1-'), '2468'));
    await settleAll([tab, phone]);
    expect(phone.a.checkPin('2468')).toBe(true);
    // a device that clears the PIN by other means (an old version, a restored backup) cannot take it
    // away from the family: the set PIN comes back
    tab.game.store.update(s => { s.family.pin = null; });
    await settleAll([tab, phone]);
    expect(phone.a.checkPin('2468') && tab.a.checkPin('2468')).toBe(true);
    // without the code: this device leaves the family, then resets on its own; the others keep theirs
    const tab3 = new Dev('tablet3', net, T0 + 300_000);
    expectOk(await tab3.client.join(code));
    expect(tab3.a.checkPin('2468')).toBe(true);
    expectOk(await tab3.client.unlink());
    const ch3 = tab3.a.pinChallenge();
    expectOk(tab3.a.resetPin(ch3, ch3.a * ch3.b, '9753'));
    await settleAll([tab, phone]);
    expect(phone.a.checkPin('2468') && tab.a.checkPin('2468')).toBe(true);
    // and a device that never was in a family resets as before
    const solo = new Dev('solo', new Net(), T0);
    expectOk(solo.a.setPin('1470'));
    const chs = solo.a.pinChallenge();
    expectOk(solo.a.resetPin(chs, chs.a * chs.b, '2580'));
    expect(solo.a.checkPin('2580')).toBe(true);
  });
});

describe('moves (§5.4)', () => {
  it('bring a player here: claimed on the server first; the other device lets go', async () => {
    const { net, tab, phone, A, B, code } = await family();
    const tab2 = new Dev('tablet2', net, T0 + 120_000);
    expectOk(await tab2.client.join(code));
    expect(await tab2.client.bringHere('nobody')).toEqual({ ok: false, error: 'not_found' });
    expectOk(await tab2.client.bringHere(B));
    expect(await tab2.client.bringHere(B)).toEqual({ ok: false, error: 'not_allowed' });
    expect(tab2.save.cloud!.local).toEqual([B]);
    expect(net.rows().find(r => r.id === B)!.device).toBe(tab2.save.cloud!.device);
    expectOk(await tab.client.syncNow());
    expect(tab.save.cloud!.local).toEqual([A]);
    expect(tab.take().filter(e => e.type === 'cloud_moved')).toEqual([{ type: 'cloud_moved', profile: B, name: 'Beto' }]);
    expect(Object.keys(tab.save.cloud!.parked)).toEqual([]);
    await settleAll([tab, tab2, phone]);
    expect(phone.save.cloud!.local).toEqual([]);
  });

  it('bring here when the answer of the claim is lost, or the row changes meanwhile', async () => {
    const { net, tab, A, B, code } = await family();
    const tab2 = new Dev('tablet2', net, T0 + 120_000);
    expectOk(await tab2.client.join(code));
    let n = 0;
    net.fault = r => (r.method === 'PUT' && r.path.endsWith(`/p/${B}`) && n++ === 0 ? 'lose' : undefined);
    expectOk(await tab2.client.bringHere(B));
    expect(tab2.save.cloud!.local).toEqual([B]);
    const row = net.rows().find(r => r.id === B)!;
    expect(row.device).toBe(tab2.save.cloud!.device);
    expect(tab2.save.cloud!.seen[B]!.rev).toBe(row.rev);
    // a 409: the tablet uploads Ana in between
    let first = true;
    net.fault = r => {
      if (r.method === 'PUT' && r.path.endsWith(`/p/${A}`) && r.device === 'tablet2' && first) { first = false; return { status: 409, body: { error: 'conflict', rev: 9, at: 1, device: 'x' } }; }
      return undefined;
    };
    expectOk(await tab2.client.bringHere(A));
    expect([...tab2.save.cloud!.local].sort()).toEqual([A, B].sort());
    net.fault = null;
    await settleAll([tab, tab2]);
    expect(tab.save.cloud!.local).toEqual([]);
  });

  it('two devices bring the same player at the same moment: one gets it, the other is told', async () => {
    const { net, tab, B, code } = await family();
    const tab2 = new Dev('tablet2', net, T0 + 120_000);
    const tab3 = new Dev('tablet3', net, T0 + 180_000);
    expectOk(await tab2.client.join(code));
    expectOk(await tab3.client.join(code));
    const [r2, r3] = await Promise.all([tab2.client.bringHere(B), tab3.client.bringHere(B)]);
    const results = [r2, r3];
    expect(results.filter(r => r.ok)).toHaveLength(1);
    expect(results.filter(r => !r.ok)).toEqual([{ ok: false, error: 'moved' }]);
    const winner = r2.ok ? tab2 : tab3;
    const loser = r2.ok ? tab3 : tab2;
    expect(net.rows().find(r => r.id === B)!.device).toBe(winner.save.cloud!.device);
    await settleAll([tab, tab2, tab3]);
    expect(winner.save.cloud!.local).toEqual([B]);
    expect(loser.save.cloud!.local).toEqual([]);
    expect(tab.save.cloud!.local).not.toContain(B);
    expect(cloudErrorText('moved', 'bringHere')).toBe('Ese jugador acaba de pasar a otro dispositivo. Revisa y vuelve a intentar.');
  });

  it('a player moved away while being played, with only play time not uploaded yet, is not parked ("Avance guardado" only for real progress)', async () => {
    const { net, tab, B, code } = await family();
    const tab2 = new Dev('tablet2', net, T0 + 120_000);
    expectOk(await tab2.client.join(code));
    expectOk(tab.a.selectProfile(B));
    await settleAll([tab, tab2]);
    // the child keeps playing on the tablet: the play-time counters tick (offline: not uploaded)
    tab.online = false;
    for (let i = 0; i < 5; i++) expectOk(tab.a.playTick(30));
    expect(tab.save.profiles[B]!.stats.playSeconds).toBeGreaterThanOrEqual(150);
    expectOk(await tab2.client.bringHere(B));
    tab.online = true;
    expectOk(await tab.client.syncNow());
    expect(tab.save.cloud!.local).not.toContain(B);
    expect(tab.save.cloud!.parked).toEqual({});
    expect(await tab.client.unlink()).toEqual({ ok: true, value: undefined });
  });

  it('progress played offline while the player was moved is parked; "Usar este avance" brings it back', async () => {
    const { net, tab, phone, B, code } = await family();
    const tab2 = new Dev('tablet2', net, T0 + 120_000);
    expectOk(await tab2.client.join(code));
    tab.online = false;
    expectOk(tab.a.selectProfile(B));
    expectOk(tab.a.completeQuest(quest(tab, B, 'Tender la cama')!.id));
    expectOk(tab.a.devGrant({ pearls: 77 }, B));
    const played = tab.save.profiles[B]!.wallet.pearls;
    expectOk(await tab2.client.bringHere(B));
    tab.online = true;
    expectOk(await tab.client.syncNow());
    expect(tab.save.activeProfile).toBeNull();
    expect(Object.keys(tab.save.cloud!.parked)).toEqual([B]);
    expect(await tab.client.unlink()).toEqual({ ok: false, error: 'not_allowed' });
    expectOk(await tab.client.useParked(B));
    expect(tab.save.cloud!.local).toContain(B);
    expect(tab.save.profiles[B]!.wallet.pearls).toBe(played);
    expect(tab.save.cloud!.parked).toEqual({});
    await settleAll([tab, tab2, phone]);
    expect(tab2.save.cloud!.local).toEqual([]);
    expect(tab2.save.profiles[B]!.wallet.pearls).toBe(played);
    expect(phone.save.profiles[B]!.wallet.pearls).toBe(played);
    expect(await tab.client.useParked(B)).toEqual({ ok: false, error: 'not_found' });
  });

  it('unlink and delete the family: parked progress must be decided first; afterwards no request', async () => {
    const { net, tab, phone, A } = await family();
    expectOk(await phone.client.unlink());
    expect(phone.save.profiles[A]).toBeUndefined();
    expect(phone.client.status.get().state).toBe('off');
    net.log = [];
    expectOk(phone.a.addTask({ ...TASK, title: 'Regar' } as never));
    await phone.wait(60 * 60_000);
    expect(net.requests('phone')).toBe(0);
    expect(await phone.client.unlink()).toEqual({ ok: false, error: 'not_found' });
    expect(await phone.client.deleteFamily()).toEqual({ ok: false, error: 'not_found' });
    // the tablet keeps working; deleting the family from it
    expectOk(await tab.client.deleteFamily());
    expect(tab.save.cloud).toBeUndefined();
    expect(tab.save.profiles[A]).toBeDefined();
    expect(net.rows()).toEqual([]);
  });
});

describe('requests, status and words', () => {
  it('relative URLs under the given base, JSON headers, keepalive only in the last quick round', async () => {
    const { net, phone, A } = await family();
    const seen: { url: string; init: HttpInit }[] = [];
    const inner = net.fetchFor('phone2', phone.timers);
    const client = createCloudClient({
      game: phone.game, timers: phone.timers, base: 'shimu/api/v1/',
      fetch: (url, init) => { seen.push({ url, init }); return inner(url, init); },
    });
    phone.client.stop();
    client.start();
    await client.idle();
    expect(seen[0]!.url).toMatch(/^shimu\/api\/v1\/f\/[A-Z2-9]{10}\?doc=\d+/);
    expect(seen[0]!.init.method).toBe('GET');
    expect(seen[0]!.init.headers['content-type']).toBeUndefined();
    expect(seen[0]!.init.headers['x-shimu']).toBe('1'); // the server refuses requests without it (another site cannot add it)
    expect(seen[0]!.init.keepalive).toBeUndefined();
    expectOk(phone.a.sendLetter(A, { title: 'Hola', body: 'Buenas noches' }));
    seen.length = 0;
    await client.hidden();
    const post = seen.find(x => x.url.endsWith('/commands'))!;
    expect(post.init.headers['content-type']).toBe('application/json');
    expect(post.init.keepalive).toBe(true);
    expect(JSON.parse(post.init.body!).commands).toHaveLength(1);
    client.stop();
  });

  it('status: subscribers hear each change once; unsubscribe stops it', async () => {
    const { tab } = await family();
    const states: string[] = [];
    const off = tab.client.status.subscribe(s => states.push(s.state));
    await tab.client.syncNow();
    expect(states).toEqual(['syncing', 'ok']);
    expect(tab.client.status.get()).toBe(tab.client.status.get()); // the same object while nothing changes
    off();
    await tab.client.syncNow();
    expect(states).toEqual(['syncing', 'ok']);
  });

  it('a direct unlink during a round ends it quietly; nothing is sent for the old family', async () => {
    const { net, tab, phone } = await family();
    expectOk(tab.a.addTask({ ...TASK, title: 'Regar' } as never));
    net.log = [];
    net.fault = r => {
      if (r.device === 'tablet' && r.method === 'GET') queueMicrotask(() => { tab.a.cloudUnlink(); });
      return undefined;
    };
    const r = await tab.client.syncNow();
    expect(r.ok).toBe(true);
    expect(tab.save.cloud).toBeUndefined();
    expect(net.log.filter(l => l.device === 'tablet' && l.method !== 'GET')).toEqual([]);
    expect(tab.client.status.get().state).toBe('off');
    net.fault = null;
    await phone.settle();
    expect(Object.values(phone.save.family.tasks).map(t => t.title)).toEqual(['Tender la cama']);
  });

  it('every client error has warm Spanish words; flows pick their own', () => {
    const all: CloudError[] = ['offline', 'bad_code', 'rate_limited', 'unavailable', 'server', 'full', 'too_large', 'moved', 'not_found', 'not_allowed',
      'already_done', 'locked', 'limit_reached', 'invalid'];
    for (const e of all) {
      const t = cloudErrorText(e);
      expect(t.length).toBeGreaterThan(10);
      expect(t.length).toBeLessThan(90);
      expect(t).not.toMatch(/error|undefined/i);
    }
    expect(cloudErrorText('not_found', 'bringHere')).toBe('Ese jugador ya no está en la familia.');
    expect(cloudErrorText('not_allowed', 'unlink')).toBe('Primero decide qué hacer con el avance guardado de este dispositivo.');
    expect(cloudErrorText('offline', 'create')).toBe('No hay conexión. Intenta de nuevo en un ratito.');
  });
});
