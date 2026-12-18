/**
 * The family cloud end to end: real games on several devices, the real server, and a client made
 * only of the façade's cloud actions and selectors (tests/integration/cloud_sim.ts).
 */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import * as sel from '../../src/core/selectors';
import type { LifeQuest, ProfileId } from '../../src/core/types';
import { expectOk, localMs } from './helpers';
import { AV, Device, lifeQuests, passHours, Server, STEPS, type Step } from './cloud_sim';

const T0 = localMs(2026, 12, 21, 8, 0);
const SERVER_SKEW = 7 * 60_000; // the server clock is 7 minutes ahead of the devices

/** A tablet with two players (A, B) and one approval task, linked to a new family; a parent's phone joined. */
async function family() {
  const srv = new Server(T0 + SERVER_SKEW);
  const tab = new Device('tablet', T0);
  const A = expectOk(tab.a.createProfile({ name: 'Ana', avatar: AV }));
  const B = expectOk(tab.a.createProfile({ name: 'Beto', avatar: { ...AV, species: 'panda' } }));
  expectOk(tab.a.setPin('1234'));
  expectOk(tab.a.addTask({ title: 'Tender la cama', icon: 'star', category: 'hogar', effort: 2, schedule: { kind: 'daily' }, needsApproval: true }));
  const code = await srv.createFamily();
  expectOk(tab.a.cloudLink(code));
  await tab.settle(srv);
  const phone = new Device('phone', T0 + 60_000);
  expectOk(await phone.join(srv, code));
  await phone.settle(srv);
  tab.take(); phone.take();
  return { srv, tab, phone, A, B, code };
}

const wallet = (d: Device, pid: ProfileId) => ({ ...d.save.profiles[pid].wallet, xp: d.save.profiles[pid].xp });
const quest = (d: Device, pid: ProfileId, title: string) => lifeQuests(d, pid).find(q => q.title === title) as LifeQuest | undefined;

describe('create, join, bring a player', () => {
  it('the phone sees the tablet players as copies; the family settings arrive', async () => {
    const { srv, tab, phone, A, B } = await family();
    expect(sel.profileList(phone.save).map(c => [c.name, c.here])).toEqual([['Ana', false], ['Beto', false]]);
    expect(sel.profileList(tab.save).map(c => [c.name, c.here])).toEqual([['Ana', true], ['Beto', true]]);
    expect(phone.save.family.pin).toBe('1234');
    expect(Object.values(phone.save.family.tasks).map(t => t.title)).toEqual(['Tender la cama']);
    expect(phone.save.activeProfile).toBeNull();
    expect(phone.a.selectProfile(A)).toEqual({ ok: false, error: 'not_allowed' });
    expect(sel.errorText('not_allowed', 'selectProfile')).toBe('Ese jugador juega en otro dispositivo.');
    // seenAt is on the phone's clock: the server's 7-minute skew is taken out
    const card = sel.profileList(phone.save).find(c => c.id === A)!;
    expect(card.seenAt).not.toBeNull();
    expect(Math.abs(card.seenAt! - phone.clock.now())).toBeLessThan(10 * 60_000);
    expect(card.seenAt!).toBeLessThanOrEqual(phone.clock.now());
    const info = sel.cloudInfo(phone.save, phone.env());
    expect(info.linked).toBe(true);
    expect(info.codeText).toMatch(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/);
    expect(info.players.map(p => p.here)).toEqual([false, false]);
    expect(srv.rows().map(r => r.id).sort()).toEqual([A, B].sort());
  });

  it('a second tablet brings Beto over; the first tablet lets go of him (nothing parked: nothing new)', async () => {
    const { srv, tab, phone, A, B, code } = await family();
    const tab2 = new Device('tablet2', T0 + 120_000);
    expectOk(await tab2.join(srv, code));
    expectOk(await tab2.bring(srv, B));
    expect(sel.profileList(tab2.save).find(c => c.id === B)!.here).toBe(true);
    expectOk(tab2.a.selectProfile(B));
    tab.a.selectProfile(B);
    await tab2.settle(srv);
    await tab.settle(srv);
    expect(sel.profileList(tab.save).map(c => [c.id, c.here])).toEqual([[A, true], [B, false]]);
    expect(tab.save.activeProfile).toBeNull(); // Beto was playing here: back to the title screen
    expect(tab.take().filter(e => e.type === 'cloud_moved')).toEqual([{ type: 'cloud_moved', profile: B, name: 'Beto' }]);
    expect(tab.save.cloud!.parked).toEqual({});
    await phone.settle(srv);
    expect(srv.rows().find(r => r.id === B)!.device).toBe(sel.cloudRequest(tab2.save)!.device);
  });
});

describe('a parent on the phone', () => {
  it('adds a task: it reaches the child on the tablet', async () => {
    const { srv, tab, phone, A } = await family();
    expectOk(phone.a.addTask({ title: 'Leer 10 minutos', icon: 'book', category: 'lectura', effort: 1, schedule: { kind: 'daily' }, assignees: [A] }));
    expect(quest(phone, A, 'Leer 10 minutos')).toBeDefined(); // the copy shows it at once
    await phone.round(srv);
    await tab.round(srv);
    expect(quest(tab, A, 'Leer 10 minutos')?.status).toBe('open');
  });

  it('approves a quest: the tablet pays exactly once, the phone sees it approved now and later', async () => {
    const { srv, tab, phone, A } = await family();
    expectOk(tab.a.selectProfile(A));
    const q = quest(tab, A, 'Tender la cama')!;
    expect(expectOk(tab.a.completeQuest(q.id)).status).toBe('pending');
    await tab.round(srv);
    await phone.round(srv);
    expect(sel.approvals(phone.save).map(x => x.quest.id)).toEqual([q.id]);
    const before = wallet(tab, A);
    phone.take();
    expectOk(phone.a.approveQuest(A, q.id, true));
    expect(quest(phone, A, 'Tender la cama')!.status).toBe('done');
    expect(sel.approvals(phone.save)).toEqual([]);
    expect(phone.take().filter(e => e.type !== 'toast')).toEqual([]); // the copy's reward is silent
    await phone.round(srv);
    expect(srv.commandCount()).toBe(1);
    tab.take();
    await tab.round(srv);
    const paid = wallet(tab, A);
    expect(paid.pearls).toBeGreaterThan(before.pearls);
    expect(quest(tab, A, 'Tender la cama')!.status).toBe('done');
    expect(tab.take().filter(e => e.type === 'quest_done')).toHaveLength(1);
    expect(srv.commandCount()).toBe(0); // confirmed after the upload that holds it
    for (let i = 0; i < 3; i++) { await phone.round(srv); await tab.round(srv); }
    expect(wallet(tab, A)).toEqual(paid);
    expect(quest(phone, A, 'Tender la cama')!.status).toBe('done');
    expect(phone.save.profiles[A].wallet).toEqual(tab.save.profiles[A].wallet);
    expect(phone.save.cloud!.outbox).toEqual([]);
  });
});

/** family() plus a second tablet that plays Beto, and a third player (Cata) on the first tablet. */
async function bigFamily() {
  const f = await family();
  const C = expectOk(f.tab.a.createProfile({ name: 'Cata', avatar: { ...AV, species: 'osito' } }));
  await f.tab.settle(f.srv);
  const tab2 = new Device('tablet2', T0 + 120_000);
  expectOk(await tab2.join(f.srv, f.code));
  expectOk(await tab2.bring(f.srv, f.B));
  for (const d of [tab2, f.tab, f.phone, tab2]) await d.settle(f.srv);
  for (const d of [f.tab, tab2, f.phone]) d.take();
  return { ...f, tab2, C };
}

describe('every step of a round failing in turn', () => {
  for (const step of STEPS) {
    for (const when of ['before', 'after'] as const) {
      it(`${step} ${when}: nothing lost, nothing twice`, async () => {
        const { srv, tab, tab2, phone, A, B, C } = await bigFamily();
        const all = [tab, tab2, phone];
        expectOk(tab.a.selectProfile(A));
        expectOk(tab2.a.selectProfile(B));
        const q = quest(tab, A, 'Tender la cama')!;
        expectOk(tab.a.completeQuest(q.id));
        for (const d of all) await d.settle(srv);
        const a0 = wallet(tab, A);
        const b0 = wallet(tab2, B);
        // the parent on the phone: approve, a letter with a gift, delete Cata; Ana sends Beto a Cariñito and visits him
        expectOk(phone.a.approveQuest(A, q.id, true));
        expectOk(phone.a.sendLetter(A, { title: 'Bien hecho', body: '¡Qué orden!', pearls: 5 }));
        expectOk(phone.a.deleteProfile(C));
        expect(expectOk(phone.a.grantBonusStars(A, 3, 'Por ayudar'))).toBe(3);
        expectOk(tab.a.sendCarinito(B, 1));
        expect(expectOk(tab.a.visitSibling(B)).first).toBe(true);
        let cuts = 0;
        for (const d of all) {
          const r = await d.round(srv, { step: step as Step, when });
          if (!r.ok) cuts++;
          d.reload();
          await d.settle(srv);
        }
        if (step !== 'pull' || when !== 'after') expect(cuts).toBeGreaterThan(0);
        for (let i = 0; i < 2; i++) for (const d of all) await d.settle(srv);
        const pa = tab.save.profiles[A];
        const pb = tab2.save.profiles[B];
        expect(quest(tab, A, 'Tender la cama')!.status).toBe('done');
        expect(pa.mailbox.filter(l => l.title === 'Bien hecho')).toHaveLength(1);
        expect(wallet(tab, A).pearls - a0.pearls).toBe(q.reward.pearls ?? 0);
        expect(wallet(tab, A).stars - a0.stars).toBe((q.reward.stars ?? 0) + 3);
        expect(pb.mailbox.filter(l => l.from.kind === 'twin' && l.from.id === A)).toHaveLength(2); // the Cariñito and the visit note
        expect(wallet(tab2, B)).toEqual(b0); // gifts wait in the Buzón
        for (const d of all) {
          expect(d.save.order).toEqual([A, B]);
          expect(d.save.profiles[C]).toBeUndefined();
          expect(d.save.cloud!.outbox).toEqual([]);
          expect(d.save.cloud!.removed).toEqual([]);
          expect(d.save.profiles[A].wallet).toEqual(pa.wallet);
          expect(d.save.profiles[B].mailbox.length).toBe(pb.mailbox.length);
        }
        expect(srv.commandCount()).toBe(0);
        expect(srv.rows().find(r => r.id === C)!.deleted).toBe(1);
      });
    }
  }
});
