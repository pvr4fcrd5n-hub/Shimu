/**
 * Every single request of the family's rounds failing in turn, in every way a network fails (no
 * connection, timeout, the server did it but the answer was lost, garbage, 429/500/503), with the
 * failing device restarted from storage right after. Then everything settles and nothing may be
 * lost or applied twice.
 */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import type { ProfileId } from '../../src/core/types';
import { localMs } from '../integration/helpers';
import { AV, Dev, Net, expectAgreement, expectOk, quest, questPayouts, settleAll, type Fault } from './cloud_rig';

const T0 = localMs(2026, 12, 21, 8, 0);
const TASK = { title: 'Tender la cama', icon: 'star', category: 'hogar', effort: 2, schedule: { kind: 'daily' as const }, needsApproval: true };

/** Tablet: Ana and Cata. Tablet 2: Beto. Phone: the parents, no player. */
async function bigFamily() {
  const net = new Net();
  const tab = new Dev('tablet', net, T0);
  const A = expectOk(tab.a.createProfile({ name: 'Ana', avatar: AV }));
  const B = expectOk(tab.a.createProfile({ name: 'Beto', avatar: { ...AV, species: 'panda' } }));
  const C = expectOk(tab.a.createProfile({ name: 'Cata', avatar: { ...AV, species: 'osito' } }));
  expectOk(tab.a.addTask(TASK as never));
  const { code } = expectOk(await tab.client.create());
  const tab2 = new Dev('tablet2', net, T0 + 60_000);
  expectOk(await tab2.client.join(code));
  expectOk(await tab2.client.bringHere(B));
  const phone = new Dev('phone', net, T0 + 120_000);
  expectOk(await phone.client.join(code));
  const all = [tab, tab2, phone];
  await settleAll(all);
  // Ana did her chore; the phone sees it waiting
  expectOk(tab.a.selectProfile(A));
  expectOk(tab.a.completeQuest(quest(tab, A, 'Tender la cama')!.id));
  expectOk(tab2.a.selectProfile(B));
  await settleAll(all);
  for (const d of all) d.take();
  return { net, tab, tab2, phone, all, A, B, C };
}

const KINDS: [string, Fault][] = [
  ['no connection', 'offline'],
  ['answer lost', 'lose'],
  ['timeout', 'timeout'],
  ['answer lost by timeout', 'lose_timeout'],
  ['garbage after the work', 'garbage'],
  ['429', { status: 429, body: { error: 'rate_limited' } }],
  ['500', { status: 500, body: { error: 'server' } }],
  ['503', { status: 503, body: { error: 'unavailable' } }],
];

const wallet = (d: Dev, pid: ProfileId) => d.save.profiles[pid]!.wallet;

describe('every request of a round failing in turn, the device restarting right after', () => {
  for (const [name, fault] of KINDS) {
    it(name, async () => {
      let k = 0;
      for (;; k++) {
        const { net, tab, tab2, phone, all, A, B, C } = await bigFamily();
        const q = quest(tab, A, 'Tender la cama')!;
        const a0 = { ...wallet(tab, A) };
        const b0 = { ...wallet(tab2, B) };
        // the parent: approve, a letter with a gift, bonus stars, delete Cata, a new task;
        // Ana sends Beto a Cariñito and visits him
        expectOk(phone.a.approveQuest(A, q.id, true));
        expectOk(phone.a.sendLetter(A, { title: 'Bien hecho', body: '¡Qué orden!', pearls: 5 }));
        expect(expectOk(phone.a.grantBonusStars(A, 3, 'Por ayudar'))).toBe(3);
        expectOk(phone.a.deleteProfile(C));
        expectOk(phone.a.addTask({ ...TASK, title: 'Regar', needsApproval: false } as never));
        expectOk(tab.a.sendCarinito(B, 1));
        expect(expectOk(tab.a.visitSibling(B)).first).toBe(true);

        let n = 0;
        let hit: string | null = null;
        let current = '';
        net.fault = r => {
          if (n++ !== k) return undefined;
          hit = r.device;
          void current;
          return fault;
        };
        for (const d of [phone, tab, tab2, phone, tab]) {
          current = d.name;
          await d.client.syncNow();
          if (hit === d.name) { d.reload(); hit = 'done'; }
        }
        net.fault = null;
        await settleAll(all, 3);
        // after the work: nothing lost, nothing twice
        expect(quest(tab, A, 'Tender la cama')!.status).toBe('done');
        expect(tab.save.profiles[A]!.mailbox.filter(l => l.title === 'Bien hecho')).toHaveLength(1);
        expect(wallet(tab, A).pearls - a0.pearls).toBe(q.reward.pearls ?? 0);
        expect(wallet(tab, A).stars - a0.stars).toBe((q.reward.stars ?? 0) + 3);
        expect(tab2.save.profiles[B]!.mailbox.filter(l => l.from.kind === 'twin' && l.from.id === A)).toHaveLength(2);
        expect(wallet(tab2, B)).toEqual(b0);
        for (const d of all) {
          expect(d.save.order).toEqual([A, B]);
          expect(d.save.profiles[C]).toBeUndefined();
          expect(Object.values(d.save.family.tasks).map(t => t.title).sort()).toEqual(['Regar', 'Tender la cama']);
        }
        expect(questPayouts(all).get(`${A}:${q.id}`)).toBe(1);
        expect([...questPayouts(all).values()].every(v => v === 1)).toBe(true);
        expectAgreement(all, net);
        expect(net.rows().find(r => r.id === C)!.deleted).toBe(1);
        if (n <= k) break; // the fault was never reached: every request has had its turn
      }
      expect(k).toBeGreaterThan(10);
    }, 120_000);
  }
});
