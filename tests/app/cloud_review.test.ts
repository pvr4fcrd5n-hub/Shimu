/**
 * Family cloud, adversarial review of the client side (src/app/cloud.ts + src/core/cloud) against
 * the real server: crashes at any instant (the storage is copied and a new game + client starts
 * from the copy while the old one is cut off), play between every pair of requests, privacy.
 * Each test here failed before the fix it guards, or pins a property the review checked.
 */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import * as sel from '../../src/core/selectors';
import { unpackPlayer } from '../../src/core/cloud';
import { createCloudClient, type FetchLike } from '../../src/app/cloud';
import { localMs } from '../integration/helpers';
import { AV, Dev, Net, expectAgreement, expectOk, quest, questPayouts, settleAll, type Fault, type NetReq } from './cloud_rig';

const T0 = localMs(2026, 12, 21, 8, 0);
const TASK = { title: 'Tender la cama', icon: 'star', category: 'hogar', effort: 2, schedule: { kind: 'daily' as const }, needsApproval: true };

/** Tablet: Ana and Beto. Phone: the parents. */
async function family() {
  const net = new Net();
  const tab = new Dev('tablet', net, T0);
  const A = expectOk(tab.a.createProfile({ name: 'Ana', avatar: AV }));
  const B = expectOk(tab.a.createProfile({ name: 'Beto', avatar: { ...AV, species: 'panda' } }));
  expectOk(tab.a.addTask(TASK as never));
  const made = expectOk(await tab.client.create());
  const phone = new Dev('phone', net, T0 + 60_000);
  expectOk(await phone.client.join(made.code));
  await settleAll([tab, phone]);
  tab.take(); phone.take();
  return { net, tab, phone, A, B, code: made.code };
}

/** Run `hook` right after the server handled a request, before its answer travels back. */
function afterServer(net: Net, hook: (method: string, path: string) => void): void {
  const inner = net.worker;
  net.worker = {
    ...inner,
    async fetch(req: Request, env: never) {
      const res = await inner.fetch(req, env);
      hook(req.method, new URL(req.url).pathname);
      return res;
    },
  } as typeof inner;
}

/**
 * The app dies at this instant: a new device boots from a copy of the storage as it is right now;
 * the old instance is cut off (every request it still makes fails, it never writes the new storage).
 */
function crash(d: Dev, dead: Set<string>, n: number): Dev {
  dead.add(d.name);
  return new Dev(`${d.name.split('~')[0]}~${n}`, d.net, d.clock.now(), { storage: d.storage.copy() });
}

describe('a crash between the claim and the adopt of a move', () => {
  it('the player is played here after the restart, without a second tap, and nothing is lost', async () => {
    const { net, tab, phone, A } = await family();
    expectOk(tab.a.selectProfile(A));
    const pearls0 = tab.save.profiles[A]!.wallet.pearls;
    const dead = new Set<string>();
    let phone2: Dev | null = null;
    net.fault = r => (dead.has(r.device) ? 'offline' : undefined);
    // the server takes the claim; the phone dies before the answer reaches it
    afterServer(net, (method, path) => {
      if (!phone2 && method === 'PUT' && path.endsWith(`/p/${A}`)) phone2 = crash(phone, dead, 1);
    });
    await phone.client.bringHere(A); // the old instance goes on in its own (dead) storage
    if (!phone2) throw new Error('the claim never reached the server');
    phone2 = phone2 as Dev;
    expect(phone2.save.cloud!.local).not.toContain(A);
    // meanwhile Ana plays on the tablet (the tablet has not heard of the move)
    expectOk(tab.a.devGrant({ pearls: 7 }, A));
    await settleAll([phone2, tab]);
    // Ana is played on exactly one device: the phone, where the parent brought her
    expect(phone2.save.cloud!.local).toContain(A);
    expect(tab.save.cloud!.local).not.toContain(A);
    // the tablet's late play is parked there, not lost
    expect(tab.save.cloud!.parked[A]).toBeDefined();
    expect(phone2.save.profiles[A]!.wallet.pearls).toBe(pearls0);
    expectAgreement([phone2, tab], net);
  });
});

/** Tablet: Ana. Tablet 2: Beto. Phone: the parents. Ana's chore is waiting for approval. */
async function threeDevices() {
  const net = new Net();
  const tab = new Dev('tab', net, T0);
  const A = expectOk(tab.a.createProfile({ name: 'Ana', avatar: AV }));
  const B = expectOk(tab.a.createProfile({ name: 'Beto', avatar: { ...AV, species: 'panda' } }));
  expectOk(tab.a.addTask(TASK as never));
  const { code } = expectOk(await tab.client.create());
  const tab2 = new Dev('tab2', net, T0 + 60_000);
  expectOk(await tab2.client.join(code));
  expectOk(await tab2.client.bringHere(B));
  const phone = new Dev('phone', net, T0 + 120_000);
  expectOk(await phone.client.join(code));
  await settleAll([tab, tab2, phone]);
  expectOk(tab.a.selectProfile(A));
  expectOk(tab.a.completeQuest(quest(tab, A, 'Tender la cama')!.id));
  expectOk(tab2.a.selectProfile(B));
  await settleAll([tab, tab2, phone]);
  return { net, devs: { tab, tab2, phone } as Record<'tab' | 'tab2' | 'phone', Dev>, A, B };
}

describe('a crash at any instant of any round, with the children playing between every request', () => {
  for (const when of ['before', 'after'] as const) {
    it(`storage copied ${when} the server handles request k; a new game + client starts from it`, async () => {
      let k = 0;
      for (;; k++) {
        const { net, devs, A, B } = await threeDevices();
        const roleOf = (name: string) => name.split('~')[0] as 'tab' | 'tab2' | 'phone';
        const q = quest(devs.tab, A, 'Tender la cama')!;
        const a0 = { ...devs.tab.save.profiles[A]!.wallet };
        const b0 = { ...devs.tab2.save.profiles[B]!.wallet };
        // the parents: approve, a letter, bonus stars, a new chore; Ana: a Cariñito and a visit to Beto
        expectOk(devs.phone.a.approveQuest(A, q.id, true));
        expectOk(devs.phone.a.sendLetter(A, { title: 'Bien hecho', body: '¡Qué orden!' }));
        expect(expectOk(devs.phone.a.grantBonusStars(A, 3, 'Por ayudar'))).toBe(3);
        expectOk(devs.phone.a.addTask({ ...TASK, title: 'Regar', needsApproval: false } as never));
        expectOk(devs.tab.a.sendCarinito(B, 1));
        expectOk(devs.tab.a.visitSibling(B));
        const visitXp = devs.tab.save.profiles[A]!.xp;

        const dead = new Set<string>();
        let n = 0;
        let crashes = 0;
        let cur: NetReq | null = null;
        const grants = { A: 0, B: 0 };
        // the children keep playing (and the game autosaves) between every pair of requests
        const play = () => {
          if (devs.tab.save.cloud!.local.includes(A) && devs.tab.a.devGrant({ pearls: 1 }, A).ok) { grants.A++; devs.tab.game.flush(); }
          if (devs.tab2.save.cloud!.local.includes(B) && devs.tab2.a.devGrant({ pearls: 1 }, B).ok) { grants.B++; devs.tab2.game.flush(); }
        };
        const kill = (name: string) => {
          const role = roleOf(name);
          devs[role] = crash(devs[role], dead, ++crashes);
        };
        net.fault = r => {
          if (dead.has(r.device)) return 'offline';
          play();
          cur = r;
          if (n++ === k && when === 'before') { kill(r.device); return 'offline'; }
          return undefined;
        };
        afterServer(net, () => {
          if (when === 'after' && cur && n - 1 === k && !dead.has(cur.device)) kill(cur.device);
        });
        for (const role of ['phone', 'tab', 'tab2', 'phone', 'tab', 'tab2'] as const) await devs[role].client.syncNow();
        net.fault = r => (dead.has(r.device) ? 'offline' : undefined);
        const all = [devs.tab, devs.tab2, devs.phone];
        await settleAll(all, 3);

        const ana = devs.tab.save.profiles[A]!;
        const beto = devs.tab2.save.profiles[B]!;
        expect(quest(devs.tab, A, 'Tender la cama')!.status).toBe('done');
        expect(ana.mailbox.filter(l => l.title === 'Bien hecho')).toHaveLength(1);
        expect(ana.wallet.pearls - a0.pearls).toBe((q.reward.pearls ?? 0) + grants.A);
        expect(ana.wallet.stars - a0.stars).toBe((q.reward.stars ?? 0) + 3);
        expect(ana.xp).toBeGreaterThanOrEqual(visitXp);
        expect(beto.mailbox.filter(l => l.from.kind === 'twin' && l.from.id === A)).toHaveLength(2);
        expect(beto.wallet.pearls - b0.pearls).toBe(grants.B);
        expect([...questPayouts(all).values()].every(v => v === 1)).toBe(true);
        for (const d of all) expect(Object.values(d.save.family.tasks).map(t => t.title).sort()).toEqual(['Regar', 'Tender la cama']);
        expectAgreement(all, net);
        if (n <= k) break;
      }
      expect(k).toBeGreaterThan(10);
    }, 180_000);
  }
});

describe('a crash at any instant of a move, the child playing on the old device meanwhile', () => {
  for (const when of ['before', 'after'] as const) {
    it(`storage copied ${when} the server handles request k of "Traer aquí" and the rounds after it`, async () => {
      let k = 0;
      for (;; k++) {
        const { net, devs, A } = await threeDevices();
        const roleOf = (name: string) => name.split('~')[0] as 'tab' | 'tab2' | 'phone';
        const base = devs.tab.save.profiles[A]!.wallet.pearls;
        const dead = new Set<string>();
        let n = 0;
        let crashes = 0;
        let cur: NetReq | null = null;
        let grants = 0;
        const play = () => {
          if (devs.tab.save.cloud!.local.includes(A) && devs.tab.a.devGrant({ pearls: 1 }, A).ok) { grants++; devs.tab.game.flush(); }
        };
        const kill = (name: string) => { const role = roleOf(name); devs[role] = crash(devs[role], dead, ++crashes); };
        net.fault = r => {
          if (dead.has(r.device)) return 'offline';
          play();
          cur = r;
          if (n++ === k && when === 'before') { kill(r.device); return 'offline'; }
          return undefined;
        };
        afterServer(net, () => {
          if (when === 'after' && cur && n - 1 === k && !dead.has(cur.device)) kill(cur.device);
        });
        await devs.phone.client.bringHere(A);
        for (const role of ['tab', 'phone', 'tab'] as const) await devs[role].client.syncNow();
        net.fault = r => (dead.has(r.device) ? 'offline' : undefined);
        const all = [devs.tab, devs.tab2, devs.phone];
        await settleAll(all, 3);
        // if the claim never happened (the phone died first), the parent taps again
        if (!devs.phone.save.cloud!.local.includes(A)) {
          expectOk(await devs.phone.client.bringHere(A));
          await settleAll(all, 3);
        }
        expect(devs.phone.save.cloud!.local).toContain(A);
        expect(devs.tab.save.cloud!.local).not.toContain(A);
        // nothing Ana did on the tablet is lost: it is either in the player the phone plays now, or
        // parked on the tablet for the parent to choose ("Usar este avance")
        const final = devs.phone.save.profiles[A]!.wallet.pearls;
        const parked = sel.cloudParked(devs.tab.save, A);
        const parkedPearls = parked ? unpackPlayer(parked.data, A) : null;
        const kept = Math.max(final, parkedPearls && parkedPearls.ok ? parkedPearls.value.wallet.pearls : 0);
        expect(kept).toBe(base + grants);
        expectAgreement(all, net);
        if (n <= k) break;
      }
      expect(k).toBeGreaterThan(4);
    }, 180_000);
  }
});

describe('messages for a player deleted meanwhile', () => {
  it('never wait on the server or in the outbox for 60 days', async () => {
    const { net, tab, phone, B } = await family();
    phone.online = false;
    expectOk(phone.a.sendLetter(B, { title: 'Hola', body: '¡Hola!' }));
    expectOk(phone.a.grantBonusStars(B, 2));
    // a parent deletes Beto on the tablet while the phone is offline
    expectOk(tab.a.deleteProfile(B));
    await settleAll([tab]);
    phone.online = true;
    await settleAll([phone, tab], 3);
    expect(phone.save.profiles[B]).toBeUndefined();
    expect(phone.save.cloud!.outbox).toEqual([]);
    expect(sel.cloudStatus(phone.save).waiting).toBe(0);
    expect(net.commandCount()).toBe(0);
  });
});

describe('messages for a player deleted meanwhile (race)', () => {
  it('a message posted just after the deletion reached the server is cleared by the next rounds', async () => {
    const { net, tab, phone, B, code } = await family();
    expectOk(phone.a.sendLetter(B, { title: 'Hola', body: '¡Hola!' }));
    let raced = false;
    net.fault = r => {
      if (!raced && r.device === 'phone' && r.method === 'POST' && r.path.endsWith('/commands')) {
        raced = true;
        // the tablet's deletion lands between the phone's listing and its post
        void net.raw('DELETE', `f/${code}/p/${B}`);
      }
      return undefined;
    };
    await phone.client.syncNow();
    expect(raced).toBe(true);
    net.fault = null;
    expectOk(tab.a.deleteProfile(B));
    await settleAll([phone, tab], 3);
    expect(phone.save.profiles[B]).toBeUndefined();
    expect(phone.save.cloud!.outbox).toEqual([]);
    expect(net.commandCount()).toBe(0);
  });
});

/**
 * What public/sw.js does today with every API GET (see tests/app/sw_api.test.ts): answer from Cache
 * Storage when it has an answer for that URL, and refresh the stored answer from the network behind.
 */
function staleWhileRevalidate(d: Dev): void {
  const net = d.net;
  const inner = net.fetchFor(d.name, d.timers);
  const store = new Map<string, string>();
  const fetch: FetchLike = async (url, init) => {
    if (init.method !== 'GET') return inner(url, init);
    const fresh = inner(url, init).then(async res => {
      const text = await res.text();
      if (res.status === 200) store.set(url, text);
      return { status: res.status, text: async () => text };
    });
    const stored = store.get(url);
    if (stored === undefined) return fresh;
    await fresh.catch(() => undefined); // (the real worker does not wait; waiting keeps the test in order)
    return { status: 200, text: async () => stored };
  };
  d.client.stop();
  d.client = createCloudClient({ game: d.game, fetch, timers: d.timers, online: () => d.online, visible: () => d.visible });
  d.client.start();
}

describe('old answers served again (the service worker cache)', () => {
  it('a player fetched older than the listing is never taken: no false "played here", no junk parked progress', async () => {
    const { net, tab, phone, A } = await family();
    staleWhileRevalidate(phone);
    expectOk(tab.a.selectProfile(A));
    // the phone brings Ana; its first claim answer is lost, so it reads her row again (and the
    // cache now holds a row written by the phone)
    let lost = false;
    net.fault = r => {
      if (!lost && r.device === 'phone' && r.method === 'PUT' && r.path.endsWith(`/p/${A}`)) { lost = true; return 'lose'; }
      return undefined;
    };
    expectOk(await phone.client.bringHere(A));
    net.fault = null;
    await settleAll([phone, tab]);
    expectOk(phone.a.selectProfile(A));
    expectOk(phone.a.devGrant({ pearls: 5 }, A));
    await settleAll([phone, tab]);
    // the tablet brings her back; Ana plays on the tablet
    expectOk(await tab.client.bringHere(A));
    expectOk(tab.a.selectProfile(A));
    expectOk(tab.a.devGrant({ pearls: 3 }, A));
    await settleAll([tab, phone], 3);
    await settleAll([tab, phone], 3);
    expect(tab.save.cloud!.local).toContain(A);
    expect(phone.save.cloud!.local).not.toContain(A);
    expect(phone.save.cloud!.parked[A]).toBeUndefined();
    expect(phone.allEvents.filter(e => e.type === 'cloud_moved')).toHaveLength(1);
    expectAgreement([tab, phone], net);
    // the phone brings her once more: its cache still holds a row the phone wrote long ago; the
    // claim must really happen (never "already mine" from an old answer)
    const pearls = tab.save.profiles[A]!.wallet.pearls;
    expectOk(await phone.client.bringHere(A));
    expect(phone.save.profiles[A]!.wallet.pearls).toBe(pearls);
    await settleAll([tab, phone], 3);
    expect(tab.save.cloud!.local).not.toContain(A);
    expect(phone.save.cloud!.local).toContain(A);
    expect(tab.save.cloud!.parked[A]).toBeUndefined();
    expectAgreement([tab, phone], net);
  });
});
