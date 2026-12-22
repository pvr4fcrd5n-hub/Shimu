/**
 * Seeded random soak of the family cloud: thousands of random game actions, sync rounds, timers,
 * network failures (every kind), devices going offline, restarts from storage, days passing and
 * the occasional move, across three devices on the real server. After settling: every device
 * agrees, no quest paid twice, no message applied twice, stars and XP never went down on the
 * device that plays a player, outboxes are empty and the server holds no waiting messages.
 */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import * as sel from '../../src/core/selectors';
import type { ProfileId } from '../../src/core/types';
import { localMs } from '../integration/helpers';
import { AV, Dev, Net, expectAgreement, expectOk, lifeQuests, questPayouts, settleAll, type Fault } from './cloud_rig';

const T0 = localMs(2026, 12, 21, 7, 0);
const HOUR = 3_600_000;

function rng(seed: number) {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (n: number): number => Math.floor(next() * n),
    pick: <T>(xs: readonly T[]): T | undefined => (xs.length ? xs[Math.floor(next() * xs.length)] : undefined),
    chance: (p: number): boolean => next() < p,
  };
}

const FAULTS: Fault[] = ['offline', 'lose', 'timeout', 'lose_timeout', 'garbage',
  { status: 429, body: { error: 'rate_limited' } }, { status: 500, body: { error: 'server' } }, { status: 503, body: { error: 'unavailable' } }];

async function soak(seed: number, steps: number) {
  const r = rng(seed);
  const net = new Net();
  // tablet A: Ana · tablet B: Beto and Dani (the older sibling) · phone: the parents, no player
  const tabA = new Dev('tabA', net, T0);
  const ana = expectOk(tabA.a.createProfile({ name: 'Ana', avatar: AV }));
  const beto = expectOk(tabA.a.createProfile({ name: 'Beto', avatar: { ...AV, species: 'panda' } }));
  const dani = expectOk(tabA.a.createProfile({ name: 'Dani', avatar: { ...AV, species: 'osito' }, stage: 'grande' }));
  for (const [title, approval] of [['Tender la cama', true], ['Leer', false], ['Regar', true]] as const) {
    expectOk(tabA.a.addTask({ title, icon: 'star', category: 'hogar', effort: 2, schedule: { kind: 'daily' }, needsApproval: approval } as never));
  }
  expectOk(tabA.a.addCoupon({ title: 'Helado', icon: 'gift', price: 15, active: true, weeklyLimit: 0 }));
  const { code } = expectOk(await tabA.client.create());
  const tabB = new Dev('tabB', net, T0);
  expectOk(await tabB.client.join(code));
  expectOk(await tabB.client.bringHere(beto));
  expectOk(await tabB.client.bringHere(dani));
  const phone = new Dev('phone', net, T0);
  expectOk(await phone.client.join(code));
  const all = [tabA, tabB, phone];
  const players: ProfileId[] = [ana, beto, dani];
  await settleAll(all);
  for (const d of all) expect(d.save.order).toEqual(players);

  const owner = (pid: ProfileId): Dev | undefined => all.find(d => d.save.cloud?.local.includes(pid));
  const best = new Map<ProfileId, { stars: number; xp: number }>();
  const checkMonotonic = (): void => {
    for (const pid of players) {
      const d = owner(pid);
      const p = d?.save.profiles[pid];
      if (!p) continue;
      const b = best.get(pid) ?? { stars: 0, xp: 0 };
      if (p.wallet.stars < b.stars || p.xp < b.xp) throw new Error(`${pid} went down on ${d!.name}: stars ${b.stars}→${p.wallet.stars}, xp ${b.xp}→${p.xp}`);
      best.set(pid, { stars: p.wallet.stars, xp: p.xp });
    }
  };
  let faultP = 0;
  net.fault = () => (faultP > 0 && r.chance(faultP) ? r.pick(FAULTS) : undefined);
  const letters = new Map<string, ProfileId>();
  const sentTo = new Map<ProfileId, number>();
  const presents = new Map<string, ProfileId>();
  let thanks = 0;
  let n = 0;
  const stats: Record<string, number> = {};
  const count = (k: string) => { stats[k] = (stats[k] ?? 0) + 1; };

  for (let step = 0; step < steps; step++) {
    const roll = r.next();
    if (roll < 0.45) {
      // a child plays on their device
      const d = r.pick([tabA, tabB])!;
      const pid = r.pick(d.save.cloud!.local.filter(id => d.save.profiles[id]));
      if (!pid) continue;
      if (d.save.activeProfile !== pid) d.a.selectProfile(pid);
      const others = players.filter(x => x !== pid && d.save.profiles[x]);
      const k = r.int(9);
      if (k <= 2) {
        const q = r.pick(lifeQuests(d, pid).filter(x => x.status === 'open'));
        if (q && d.a.completeQuest(q.id).ok) count('done');
      } else if (k === 3) { if (d.a.claimDayComplete().ok) count('dayComplete'); }
      else if (k === 4) {
        const l = r.pick(d.save.profiles[pid]!.mailbox.filter(x => x.gift && !x.claimed));
        if (l?.wrap ? d.a.openGift(l.id).ok : l && d.a.claimLetter(l.id).ok) count(l!.wrap ? 'open' : 'claim');
        if (l?.wrap && d.a.thankGift(l.id, 1).ok) thanks++;
      } else if (k === 5) {
        const to = r.pick(others);
        if (to && d.a.sendCarinito(to, r.int(3)).ok) count('carinito');
        const row = sel.gifts(d.save, d.game.env(), pid).siblings.find(x => x.card.id === to)?.today.find(x => x.canBuy);
        const sent = to && row ? d.a.sendGift(to, { item: row.item, paper: 'mar', ribbon: 'oro', bow: 'mono', card: 0 }) : null;
        if (sent?.ok) { presents.set(sent.value.letter.id, to!); count('present'); }
      }
      else if (k === 6) { const to = r.pick(others); if (to && d.a.visitSibling(to).ok) count('visit'); }
      else if (k === 7) {
        const c = r.pick(Object.values(d.save.family.coupons).filter(x => x.active));
        if (c && d.a.buyCoupon(c.id).ok) count('buy');
      } else {
        d.a.devGrant({ pearls: 5 + r.int(20), xp: 5 + r.int(15) }, pid); // island play
        if (pid === dani && r.chance(0.2)) {
          const own = Object.values(d.save.family.tasks).filter(t => t.source === 'self').length;
          if (own < 3 && d.a.addOwnTask({ title: `Meta ${n++}`, effort: 1, repeat: 'daily' }).ok) count('goal');
        }
      }
    } else if (roll < 0.7) {
      // a parent, mostly on the phone
      const d = r.chance(0.8) ? phone : r.pick(all)!;
      const k = r.int(9);
      const pid = r.pick(players.filter(x => d.save.profiles[x]));
      if (!pid) continue;
      if (k <= 1) {
        const item = r.pick(sel.approvals(d.save));
        if (item && d.a.approveQuest(item.profileId, item.quest.id, r.chance(0.85)).ok) count('approve');
      } else if (k === 2) { if ((d.a.approveAll() as { ok: boolean; value?: number }).ok) count('approveAll'); }
      else if (k === 3) {
        if ((sentTo.get(pid) ?? 0) < 25) {
          const title = `L${n++}`;
          if (d.a.sendLetter(pid, { title, body: '¡Hola!', ...(r.chance(0.5) ? { pearls: 3 } : {}) }).ok) {
            letters.set(title, pid);
            sentTo.set(pid, (sentTo.get(pid) ?? 0) + 1);
            count('letter');
          }
        }
      } else if (k === 4) { if (d.a.grantBonusStars(pid, 1 + r.int(3), 'Bien').ok) count('bonus'); }
      else if (k === 5) {
        const tasks = Object.values(d.save.family.tasks).filter(t => t.source !== 'self');
        if (tasks.length < 6 && r.chance(0.5)) d.a.addTask({ title: `Tarea ${n++}`, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, needsApproval: r.chance(0.5) } as never);
        else { const t = r.pick(tasks); if (t) { if (r.chance(0.3) && tasks.length > 2) d.a.deleteTask(t.id); else d.a.updateTask(t.id, { effort: (1 + r.int(3)) as 1 | 2 | 3 }); } }
        count('tasks');
      } else if (k === 6) {
        const x = r.pick(sel.premiosToDeliver(d.save));
        if (x && d.a.deliverCoupon(x.profileId, x.coupon.id).ok) count('deliver');
      } else if (k === 7) { d.a.setOptions({ dailyPasses: 1 + r.int(3) }); count('options'); }
      else { if (d.a.renameProfile(pid, r.pick(['Ana', 'Anita', 'Beto', 'Betito', 'Dani', 'Daniela'])!).ok) count('rename'); }
    } else {
      // the network, the clock, the app
      const d = r.pick(all)!;
      const k = r.int(10);
      if (k <= 3) { await d.client.syncNow(); count('sync'); }
      else if (k === 4) { await d.wait(r.pick([1_000, 3_000, 15_000, 120_000, 300_000])!); count('wait'); }
      else if (k === 5) { d.online = !d.online; if (d.online) { d.client.wake('online'); await d.client.idle(); } count('online'); }
      else if (k === 6) { faultP = r.pick([0, 0, 0.05, 0.15, 0.4])!; }
      else if (k === 7) { await d.client.idle(); d.reload(); count('reload'); }
      else if (k === 8) { const h = 1 + r.int(8); for (const x of all) { x.clock.advance(h * HOUR); x.a.tick(); } count('hours'); }
      else if (r.chance(0.15)) {
        // a parent moves the older sibling between tablet B and the phone, after everything settled
        faultP = 0;
        for (const x of all) x.online = true;
        await settleAll(all, 2);
        const from = owner(dani);
        const to = from === tabB ? phone : tabB;
        const res = await to.client.bringHere(dani);
        if (res.ok) { count('move'); await settleAll(all, 2); }
      } else { await d.client.hidden(); count('hidden'); }
    }
    checkMonotonic();
  }

  // settle: the network heals, everyone online, a parent approves what still waits
  faultP = 0;
  net.fault = null;
  for (const d of all) { d.online = true; d.client.wake('online'); await d.client.idle(); }
  await settleAll(all, 4);
  phone.a.approveAll();
  await settleAll(all, 4);
  checkMonotonic();
  expectAgreement(all, net);
  const paid = questPayouts(all);
  const twice = [...paid.entries()].filter(([, v]) => v > 1);
  expect(twice).toEqual([]);
  for (const [title, pid] of letters) {
    const d = owner(pid)!;
    expect(d.save.profiles[pid]!.mailbox.filter(l => l.title === title)).toHaveLength(1);
  }
  // every present that was paid for is with the player it was for, once; every thank-you too
  for (const [id, pid] of presents) expect(owner(pid)!.save.profiles[pid]!.mailbox.filter(l => l.id === id && l.wrap)).toHaveLength(1);
  expect(players.flatMap(pid => owner(pid)!.save.profiles[pid]!.mailbox.filter(l => l.title === '¡Gracias por tu regalo!'))).toHaveLength(thanks);
  return { stats, paid: paid.size };
}

describe('seeded random soak across three devices', () => {
  for (const seed of [1, 2, 3]) {
    it(`seed ${seed}`, async () => {
      const { stats, paid } = await soak(seed, 1500);
      // the soak really did things
      expect(stats.sync ?? 0).toBeGreaterThan(50);
      expect(stats.present ?? 0).toBeGreaterThan(3);
      expect(stats.approve ?? 0).toBeGreaterThan(5);
      expect(stats.letter ?? 0).toBeGreaterThan(10);
      expect(stats.reload ?? 0).toBeGreaterThan(5);
      expect(paid).toBeGreaterThan(10);
    }, 240_000);
  }
});
