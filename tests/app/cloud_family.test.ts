/**
 * The whole family through the network client: a parents' phone without players, the twins on a
 * tablet each, the older sibling on their own device. Tasks from the phone, done on the tablets,
 * approved on the phone; Cariñitos, visits, premios, Mis metas with approval; long offline play;
 * devices restarted from storage at random moments.
 */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import * as sel from '../../src/core/selectors';
import type { ProfileId } from '../../src/core/types';
import { localMs } from '../integration/helpers';
import { AV, Dev, Net, expectAgreement, expectOk, lifeQuests, quest, questPayouts, settleAll } from './cloud_rig';

const T0 = localMs(2026, 12, 21, 7, 30);
const HOUR = 3_600_000;

function passHours(devs: Dev[], h: number): void {
  for (const d of devs) { d.clock.advance(h * HOUR); d.a.tick(); }
}

/** The phone makes the family; each child joins on their own device and creates their player there. */
async function wholeFamily() {
  const net = new Net();
  const phone = new Dev('phone', net, T0);
  expectOk(phone.a.setPin('2468'));
  expectOk(phone.a.completeSetup());
  const made = expectOk(await phone.client.create());
  expect(phone.save.order).toEqual([]);
  const kid = async (name: string, dev: string, stage: 'peque' | 'grande', species: string) => {
    const d = new Dev(dev, net, T0 + 60_000);
    expectOk(await d.client.join(made.codeText));
    const id = expectOk(d.a.createProfile({ name, avatar: { ...AV, species: species as never }, stage }));
    expectOk(d.a.selectProfile(id));
    expect(d.save.cloud!.local).toEqual([id]);
    await d.settle();
    return { d, id };
  };
  const ana = await kid('Ana', 'tablet-ana', 'peque', 'gatito');
  const beto = await kid('Beto', 'tablet-beto', 'peque', 'panda');
  const dani = await kid('Dani', 'phone-dani', 'grande', 'osito');
  const all = [phone, ana.d, beto.d, dani.d];
  await settleAll(all);
  for (const d of all) d.take();
  return { net, phone, ana, beto, dani, all, code: made.code };
}

describe('the family story', () => {
  it('a day in the family, on four devices', async () => {
    const { net, phone, ana, beto, dani, all } = await wholeFamily();
    // everyone sees everyone, in the same order; the PIN came along
    for (const d of all) {
      expect(d.save.order).toEqual([ana.id, beto.id, dani.id]);
      expect(d.save.family.pin).toBe(phone.save.family.pin);
    }
    expect(sel.cloudInfo(ana.d.save).players.map(p => p.here)).toEqual([true, false, false]);

    // the parents add today's chores and a premio from the phone
    expectOk(phone.a.addTask({ title: 'Tender la cama', icon: 'star', category: 'hogar', effort: 2, schedule: { kind: 'daily' }, needsApproval: true } as never));
    expectOk(phone.a.addTask({ title: 'Leer 15 minutos', icon: 'star', category: 'escuela', effort: 3, schedule: { kind: 'daily' }, needsApproval: false, assignees: [ana.id, beto.id] } as never));
    const helado = expectOk(phone.a.addCoupon({ title: 'Helado', icon: 'gift', price: 20, active: true, weeklyLimit: 0 }));
    await phone.wait(3_000); // the client sends it 3 s after the change
    for (const k of [ana, beto, dani]) await k.d.settle();
    expect(lifeQuests(ana.d, ana.id).map(q => q.title).sort()).toEqual(['Leer 15 minutos', 'Tender la cama']);
    expect(lifeQuests(dani.d, dani.id).map(q => q.title)).toEqual(['Tender la cama']);

    // the children do them on their tablets
    const cama = (k: { d: Dev; id: ProfileId }) => quest(k.d, k.id, 'Tender la cama')!;
    const before = { ana: { ...ana.d.save.profiles[ana.id]!.wallet }, beto: { ...beto.d.save.profiles[beto.id]!.wallet } };
    expectOk(ana.d.a.completeQuest(cama(ana).id));
    expectOk(ana.d.a.completeQuest(quest(ana.d, ana.id, 'Leer 15 minutos')!.id)); // pays at once
    expectOk(beto.d.a.completeQuest(cama(beto).id));
    // Mis metas: the older sibling adds their own goal; it needs a parent's OK
    const goal = expectOk(dani.d.a.addOwnTask({ title: 'Practicar guitarra', effort: 2, repeat: 'daily' }));
    expectOk(dani.d.a.completeQuest(quest(dani.d, dani.id, 'Practicar guitarra')!.id));
    // siblings: Cariñitos and a visit
    expectOk(ana.d.a.sendCarinito(beto.id, 0));
    expectOk(beto.d.a.sendCarinito(ana.id, 2));
    expect(expectOk(dani.d.a.visitSibling(ana.id)).first).toBe(true);
    for (const k of [ana, beto, dani]) await k.d.wait(3_000);
    await phone.settle();
    const waiting = sel.approvals(phone.save).map(x => `${x.profileName}:${x.quest.title}`).sort();
    expect(waiting).toEqual(['Ana:Tender la cama', 'Beto:Tender la cama', 'Dani:Practicar guitarra']);
    expect(sel.ownTasks(phone.save, phone.game.env(), dani.id).tasks.map(t => t.task.id)).toEqual([goal.id]);

    // the phone approves everything; the copies show it at once
    expect(expectOk(phone.a.approveAll())).toBe(3);
    expect(sel.approvals(phone.save)).toEqual([]);
    await phone.wait(3_000);
    for (const k of [ana, beto, dani]) await k.d.settle();
    await settleAll(all);
    expect(cama(ana).status).toBe('done');
    expect(cama(beto).status).toBe('done');
    expect(quest(dani.d, dani.id, 'Practicar guitarra')!.status).toBe('done');
    expect(ana.d.save.profiles[ana.id]!.mailbox.filter(l => l.from.kind === 'twin').map(l => l.from.id).sort()).toEqual([beto.id, dani.id].sort());
    expect(beto.d.save.profiles[beto.id]!.mailbox.filter(l => l.from.kind === 'twin').map(l => l.from.id)).toEqual([ana.id]);

    // a premio: Ana buys it on her tablet, the parents deliver it from the phone
    expectOk(ana.d.a.devGrant({ pearls: 40 }, ana.id));
    const bought = expectOk(ana.d.a.buyCoupon(helado.id));
    await ana.d.wait(3_000);
    await phone.settle();
    expect(sel.premiosToDeliver(phone.save).map(x => x.coupon.id)).toEqual([bought.id]);
    expectOk(phone.a.deliverCoupon(ana.id, bought.id));
    await phone.wait(3_000);
    await settleAll(all);
    expect(ana.d.save.profiles[ana.id]!.coupons.find(c => c.id === bought.id)!.status).toBe('delivered');
    expect(sel.premiosToDeliver(phone.save)).toEqual([]);

    // a new day: the lists come back, the parents' tasks stay
    passHours(all, 24);
    await settleAll(all);
    expect(cama(ana).status).toBe('open');
    expect(lifeQuests(dani.d, dani.id).map(q => q.title).sort()).toEqual(['Practicar guitarra', 'Tender la cama']);

    const paid = questPayouts(all);
    expect([...paid.values()].every(v => v === 1)).toBe(true);
    expect([...paid.keys()].filter(k => k.includes(':life:')).length).toBe(4); // Ana ×2, Beto, Dani (the day's Aventuras may pay too: Dani visited)
    expect(beto.d.save.profiles[beto.id]!.wallet.pearls).toBeGreaterThan(before.beto.pearls);
    expectAgreement(all, net);
  });

  it('a tablet offline for three days: everything played there and approved meanwhile arrives once', async () => {
    const { net, phone, ana, beto, all } = await wholeFamily();
    expectOk(phone.a.addTask({ title: 'Tender la cama', icon: 'star', category: 'hogar', effort: 2, schedule: { kind: 'daily' }, needsApproval: true } as never));
    await settleAll(all);
    ana.d.online = false;
    const asked = net.requests('tablet-ana');
    const starsSeen: number[] = [];
    const titles: string[] = [];
    for (let day = 0; day < 3; day++) {
      const q = lifeQuests(ana.d, ana.id).find(x => x.title === 'Tender la cama' && x.status === 'open')!;
      expectOk(ana.d.a.completeQuest(q.id));
      expectOk(ana.d.a.devGrant({ pearls: 10, xp: 25 }, ana.id)); // island play
      await ana.d.wait(130_000); // rounds try and find no network
      expect(ana.d.client.status.get().state).toBe('offline');
      const t = `Carta ${day}`;
      titles.push(t);
      expectOk(phone.a.sendLetter(ana.id, { title: t, body: '¡Te extrañamos!', pearls: 2 }));
      expectOk(phone.a.grantBonusStars(ana.id, 1, 'Por portarte bien'));
      await phone.wait(3_000);
      await beto.d.settle();
      starsSeen.push(ana.d.save.profiles[ana.id]!.wallet.stars);
      passHours(all, 24);
    }
    expect(net.requests('tablet-ana')).toBe(asked);
    // back online
    ana.d.online = true;
    ana.d.client.wake('online');
    await ana.d.client.idle();
    await settleAll(all);
    const p = ana.d.save.profiles[ana.id]!;
    for (const t of titles) expect(p.mailbox.filter(l => l.title === t)).toHaveLength(1);
    expect(p.wallet.stars).toBeGreaterThanOrEqual(starsSeen[starsSeen.length - 1]! + 3);
    // the three chores waited for approval while the tablet was away (auto-approved after 3 days or approved now)
    const pending = sel.approvals(phone.save).filter(x => x.profileId === ana.id);
    if (pending.length) {
      expectOk(phone.a.approveAll());
      await settleAll(all);
    }
    expect(sel.approvals(phone.save)).toEqual([]);
    expect([...questPayouts(all).values()].every(v => v === 1)).toBe(true);
    expectAgreement(all, net);
  });

  it('devices restarted from storage at random moments, with lost answers, lose nothing', async () => {
    const { net, phone, ana, beto, dani, all } = await wholeFamily();
    expectOk(phone.a.addTask({ title: 'Regar', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, needsApproval: true } as never));
    await settleAll(all);
    let seed = 7;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    let letters = 0;
    for (let i = 0; i < 40; i++) {
      const kid = [ana, beto, dani][Math.floor(rnd() * 3)]!;
      const q = lifeQuests(kid.d, kid.id).find(x => x.title === 'Regar' && x.status === 'open');
      if (q) expectOk(kid.d.a.completeQuest(q.id));
      if (rnd() < 0.5) { expectOk(phone.a.sendLetter(kid.id, { title: `C${letters++}`, body: 'Hola' })); }
      if (rnd() < 0.3) phone.a.approveAll();
      // each request fails with a lost answer now and then
      net.fault = () => (rnd() < 0.15 ? 'lose' : undefined);
      const d = all[Math.floor(rnd() * all.length)]!;
      await d.client.syncNow();
      if (rnd() < 0.4) d.reload();
      if (rnd() < 0.1) passHours(all, 6);
    }
    net.fault = null;
    phone.a.approveAll();
    await settleAll(all, 4);
    for (let n = 0; n < letters; n++) {
      const owners = [ana, beto, dani].filter(k => k.d.save.profiles[k.id]!.mailbox.some(l => l.title === `C${n}`));
      expect(owners).toHaveLength(1);
      expect(owners[0]!.d.save.profiles[owners[0]!.id]!.mailbox.filter(l => l.title === `C${n}`)).toHaveLength(1);
    }
    expect([...questPayouts(all).values()].every(v => v === 1)).toBe(true);
    expectAgreement(all, net);
  });
});
