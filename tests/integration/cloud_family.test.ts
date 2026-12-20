/**
 * The family cloud end to end, part 2: the situations of docs/FAMILY_CLOUD.md one by one, on real
 * games and the real server (tests/integration/cloud_sim.ts).
 */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import * as sel from '../../src/core/selectors';
import { SAVE_VERSION, type LifeQuest, type ProfileId } from '../../src/core/types';
import { packText, unpackText } from '../../src/core/util/codec';
import { unpackPlayer } from '../../src/core/cloud';
import { CONFIG } from '../../src/core/config';
import { expectOk, localMs } from './helpers';
import { AV, Device, lifeQuests, passHours, Server } from './cloud_sim';
import { CATALOGS } from '../../src/data';

const T0 = localMs(2026, 12, 21, 8, 0);

async function family(opts: { approval?: boolean } = {}) {
  const srv = new Server(T0 - 3 * 60_000);
  const tab = new Device('tablet', T0);
  const A = expectOk(tab.a.createProfile({ name: 'Ana', avatar: AV }));
  const B = expectOk(tab.a.createProfile({ name: 'Beto', avatar: { ...AV, species: 'panda' } }));
  expectOk(tab.a.addTask({ title: 'Tender la cama', icon: 'star', category: 'hogar', effort: 2, schedule: { kind: 'daily' }, needsApproval: opts.approval ?? true }));
  const code = await srv.createFamily();
  expectOk(tab.a.cloudLink(code));
  await tab.settle(srv);
  const phone = new Device('phone', T0 + 60_000);
  expectOk(await phone.join(srv, code));
  await phone.settle(srv);
  tab.take(); phone.take();
  return { srv, tab, phone, A, B, code };
}

const quest = (d: Device, pid: ProfileId, title: string) => lifeQuests(d, pid).find(q => q.title === title) as LifeQuest | undefined;
const titles = (d: Device) => Object.values(d.save.family.tasks).map(t => t.title).sort();
async function rounds(srv: Server, devices: Device[], n = 2) {
  for (let i = 0; i < n; i++) for (const d of devices) await d.settle(srv);
}

describe('approvals and premios from the phone', () => {
  it('"aún no" sends the quest back on the tablet; done again, then approved, it pays once', async () => {
    const { srv, tab, phone, A } = await family();
    expectOk(tab.a.selectProfile(A));
    const q = quest(tab, A, 'Tender la cama')!;
    expectOk(tab.a.completeQuest(q.id));
    await rounds(srv, [tab, phone], 1);
    expectOk(phone.a.approveQuest(A, q.id, false));
    expect(quest(phone, A, 'Tender la cama')!.status).not.toBe('pending');
    await rounds(srv, [phone, tab], 1);
    const back = quest(tab, A, 'Tender la cama')!;
    expect(back.status).not.toBe('pending');
    expect(back.status).not.toBe('done');
    const pearls = tab.save.profiles[A].wallet.pearls;
    if (back.status === 'open') {
      expectOk(tab.a.completeQuest(q.id));
      await rounds(srv, [tab, phone], 1);
      expectOk(phone.a.approveQuest(A, q.id, true));
      await rounds(srv, [phone, tab, phone, tab], 1);
      expect(tab.save.profiles[A].wallet.pearls - pearls).toBe(q.reward.pearls ?? 0);
    }
  });

  it('a premio bought on the tablet is delivered from the phone', async () => {
    const { srv, tab, phone, A } = await family();
    const coupon = expectOk(phone.a.addCoupon({ title: 'Helado', icon: 'gift', price: 10, active: true, weeklyLimit: 0 }));
    await rounds(srv, [phone, tab], 1);
    expectOk(tab.a.devGrant({ pearls: 50 }, A));
    expectOk(tab.a.selectProfile(A));
    const bought = expectOk(tab.a.buyCoupon(coupon.id));
    await rounds(srv, [tab, phone], 1);
    expect(sel.premiosToDeliver(phone.save).map(x => x.coupon.id)).toEqual([bought.id]);
    expectOk(phone.a.deliverCoupon(A, bought.id));
    expect(sel.premiosToDeliver(phone.save)).toEqual([]);
    await rounds(srv, [phone, tab, phone]);
    expect(tab.save.profiles[A].coupons.find(c => c.id === bought.id)!.status).toBe('delivered');
    expect(sel.premiosToDeliver(phone.save)).toEqual([]);
    expect(tab.save.profiles[A].wallet.pearls).toBe(phone.save.profiles[A].wallet.pearls);
  });
});

describe('the family document on two devices (§5.1)', () => {
  it('edits on the phone and on the tablet at the same time merge by the rules', async () => {
    const { srv, tab, phone } = await family();
    const keep = expectOk(tab.a.addTask({ title: 'Regar', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' } }));
    const gone = expectOk(tab.a.addTask({ title: 'Doblar ropa', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' } }));
    await rounds(srv, [tab, phone], 1);
    // offline edits on both
    expectOk(phone.a.addTask({ title: 'Del teléfono', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' } }));
    expectOk(tab.a.addTask({ title: 'De la tableta', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' } }));
    expectOk(phone.a.deleteTask(gone.id));
    expectOk(tab.a.updateTask(gone.id, { title: 'Doblar ropa (editada)' }));
    expectOk(phone.a.updateTask(keep.id, { effort: 3 }));
    expectOk(phone.a.setOptions({ dailyPasses: 3 }));
    expectOk(tab.a.setOptions({ dayStartHour: 5 }));
    expectOk(tab.a.setPin('4321'));
    await rounds(srv, [tab, phone]);
    for (const d of [tab, phone]) {
      expect(titles(d)).toEqual(['De la tableta', 'Del teléfono', 'Regar', 'Tender la cama']);
      expect(d.save.family.tasks[keep.id].effort).toBe(3);
      expect(d.save.family.options.dailyPasses).toBe(3);
      expect(d.save.family.options.dayStartHour).toBe(5);
      expect(d.save.family.pin).toBe('4321');
    }
    expect(sel.cloudDocPush(tab.save)).toBeNull();
    expect(sel.cloudDocPush(phone.save)).toBeNull();
  });

  it('Mis metas added on the tablet while the parent edits tasks on the phone: both survive', async () => {
    const { srv, tab, phone, A } = await family();
    expectOk(phone.a.setProfileStage(A, 'grande'));
    await rounds(srv, [phone, tab]);
    expect(tab.save.profiles[A].stage).toBe('grande');
    expectOk(tab.a.selectProfile(A));
    const goal = expectOk(tab.a.addOwnTask({ title: 'Practicar guitarra', effort: 2, repeat: 'daily' }));
    expectOk(phone.a.addTask({ title: 'Sacar la basura', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, assignees: [A] }));
    await rounds(srv, [tab, phone]);
    for (const d of [tab, phone]) {
      expect(d.save.family.tasks[goal.id]?.source).toBe('self');
      expect(titles(d)).toContain('Sacar la basura');
    }
    expect(quest(tab, A, 'Practicar guitarra')).toBeDefined();
    expect(quest(tab, A, 'Sacar la basura')).toBeDefined();
    expect(sel.ownTasks(phone.save, phone.env(), A).tasks.map(t => t.task.title)).toEqual(['Practicar guitarra']);
  });
});

describe('players deleted, moved, parked', () => {
  it('a player deleted on the phone leaves the tablet too, even while playing', async () => {
    const { srv, tab, phone, A, B } = await family();
    expectOk(tab.a.selectProfile(A));
    expectOk(phone.a.deleteProfile(A));
    await phone.round(srv);
    expect(srv.rows().find(r => r.id === A)!.deleted).toBe(1);
    await tab.round(srv);
    expect(tab.save.profiles[A]).toBeUndefined();
    expect(tab.save.activeProfile).toBeNull();
    expect(tab.take().filter(e => e.type === 'cloud_removed')).toEqual([{ type: 'cloud_removed', profile: A, name: 'Ana' }]);
    await rounds(srv, [tab, phone]);
    for (const d of [tab, phone]) expect(d.save.order).toEqual([B]);
  });

  it('moved away with changes never uploaded: parked, then "Usar este avance" brings them back', async () => {
    const { srv, tab, phone, A, code } = await family({ approval: false });
    expectOk(tab.a.selectProfile(A));
    // Ana plays on the tablet, which is offline: the cloud never hears about it
    const q = quest(tab, A, 'Tender la cama')!;
    expectOk(tab.a.completeQuest(q.id));
    const rich = tab.save.profiles[A].wallet.pearls;
    // a second tablet brings Ana over (the server's older version)
    const tab2 = new Device('tablet2', T0 + 5 * 60_000);
    expectOk(await tab2.join(srv, code));
    expectOk(await tab2.bring(srv, A));
    await tab2.settle(srv);
    const oldPearls = tab2.save.profiles[A].wallet.pearls;
    expect(oldPearls).toBeLessThan(rich);
    // the first tablet comes back online
    await tab.round(srv);
    expect(tab.save.activeProfile).toBeNull();
    expect(sel.profileList(tab.save).find(c => c.id === A)!.here).toBe(false);
    expect(tab.save.profiles[A].wallet.pearls).toBe(oldPearls); // the copy shows the server's version
    const parked = sel.cloudParked(tab.save, A)!;
    expect(parked.card!.name).toBe('Ana');
    expect(sel.cloudInfo(tab.save).players.find(p => p.card.id === A)!.parkedAt).not.toBeNull();
    expect(tab.a.cloudUnlink()).toEqual({ ok: false, error: 'not_allowed' });
    // the parent chooses the parked progress
    expectOk(await tab.bring(srv, A, { parked: true }));
    expect(sel.cloudParked(tab.save, A)).toBeNull();
    expect(tab.save.profiles[A].wallet.pearls).toBe(rich);
    expect(quest(tab, A, 'Tender la cama')!.status).toBe('done');
    await rounds(srv, [tab, tab2, phone]);
    expect(sel.profileList(tab2.save).find(c => c.id === A)!.here).toBe(false);
    expect(tab2.save.profiles[A].wallet.pearls).toBe(rich);
    expect(phone.save.profiles[A].wallet.pearls).toBe(rich);
  });

  it('a lost answer to an upload is recognised as our own write; nothing parked, nothing lost', async () => {
    const { srv, tab, A } = await family({ approval: false });
    expectOk(tab.a.selectProfile(A));
    expectOk(tab.a.completeQuest(quest(tab, A, 'Tender la cama')!.id));
    expect((await tab.round(srv, { step: 'upload', when: 'after' })).ok).toBe(false);
    const rev = srv.rows().find(r => r.id === A)!.rev;
    await tab.settle(srv);
    expect(tab.save.cloud!.parked).toEqual({});
    expect(sel.profileList(tab.save).find(c => c.id === A)!.here).toBe(true);
    expect(tab.save.cloud!.seen[A].rev).toBeGreaterThanOrEqual(rev);
    expect(sel.cloudUploads(tab.save)).toEqual([]);
  });
});

describe('Cariñito and visits across devices', () => {
  it('delivered once on the receiver device; the sender keeps the daily limits', async () => {
    const { srv, tab, phone, A, B, code } = await family();
    const tab2 = new Device('tablet2', T0 + 120_000);
    expectOk(await tab2.join(srv, code));
    expectOk(await tab2.bring(srv, B));
    await rounds(srv, [tab2, tab, phone]);
    expectOk(tab.a.selectProfile(A));
    expectOk(tab2.a.selectProfile(B));
    const xp = tab.save.profiles[A].xp;
    expectOk(tab.a.sendCarinito(B, 2));
    expect(tab.a.sendCarinito(B, 1)).toEqual({ ok: false, error: 'limit_reached' });
    expect(expectOk(tab.a.visitSibling(B)).first).toBe(true);
    expect(expectOk(tab.a.visitSibling(B)).first).toBe(false);
    expect(tab.save.profiles[A].xp).toBe(xp + CONFIG.carinito.senderXp + CONFIG.siblings.visitXp);
    expect(tab.take().filter(e => e.type === 'letter')).toEqual([]); // Beto's letters are not announced here
    await rounds(srv, [tab, tab2, tab, tab2]);
    const box = tab2.save.profiles[B].mailbox.filter(l => l.from.id === A);
    expect(box.map(l => l.title).sort()).toEqual(['¡Hola, hola!', '¡Tuviste visita!'].sort());
    expect(tab2.take().filter(e => e.type === 'letter').map(e => (e as { profile: string }).profile)).toEqual([B, B]);
    const gift = box.find(l => l.gift)!;
    const pearls = tab2.save.profiles[B].wallet.pearls;
    expectOk(tab2.a.claimLetter(gift.id));
    expect(tab2.save.profiles[B].wallet.pearls).toBe(pearls + CONFIG.carinito.receiverPearls);
    // next day the sender may send again
    passHours(srv, [tab, tab2, phone], 24);
    tab.a.tick();
    expectOk(tab.a.sendCarinito(B, 0));
  });
});

describe('versions, limits, joining', () => {
  it('a newer build wrote the document: problem update, nothing overwritten', async () => {
    const { srv, tab, phone, code } = await family();
    const cur = await srv.call('GET', `/api/v1/f/${code}`);
    const newer = JSON.stringify({ ...JSON.parse(cur.json.doc.body), v: SAVE_VERSION + 1, shiny: true });
    expect((await srv.call('PUT', `/api/v1/f/${code}/doc`, { rev: cur.json.doc.rev, body: newer })).status).toBe(200);
    expectOk(tab.a.addTask({ title: 'Algo nuevo', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' } }));
    await rounds(srv, [tab, phone]);
    expect(tab.save.cloud!.problem).toBe('update');
    expect(phone.save.cloud!.problem).toBe('update');
    expect(sel.cloudInfo(tab.save).problem).toBe('update');
    const after = await srv.call('GET', `/api/v1/f/${code}`);
    expect(after.json.doc.body).toBe(newer);
  });

  it('a newer build wrote a player: the copy keeps what it had', async () => {
    const { srv, tab, phone, A, code } = await family();
    const before = JSON.stringify(phone.save.profiles[A]);
    const row = (await srv.call('GET', `/api/v1/f/${code}/p/${A}`)).json;
    const data = packText(JSON.stringify({ v: SAVE_VERSION + 1, profile: { name: 'Futuro' } }));
    expect((await srv.call('PUT', `/api/v1/f/${code}/p/${A}`, { rev: row.rev, device: 'dev_future', card: row.card, data })).status).toBe(200);
    await phone.round(srv);
    expect(phone.save.cloud!.problem).toBe('update');
    expect(JSON.stringify(phone.save.profiles[A])).toBe(before);
    void tab;
  });

  it('joining would pass the family size: refused, nothing changes', async () => {
    const { srv, code } = await family();
    const other = new Device('other', T0);
    for (const n of ['Uno', 'Dos', 'Tres']) expectOk(other.a.createProfile({ name: n, avatar: AV }));
    const before = JSON.stringify(other.save);
    expect(await other.join(srv, code)).toEqual({ ok: false, error: 'limit_reached' });
    expect(JSON.stringify(other.save)).toBe(before);
  });

  it('joining with players of our own: the family settings win, our Mis metas come along', async () => {
    const { srv, tab, code } = await family();
    const other = new Device('other', T0);
    const C = expectOk(other.a.createProfile({ name: 'Cata', avatar: AV, stage: 'grande' }));
    expectOk(other.a.addTask({ title: 'Tarea de aquí', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' } }));
    const goal = expectOk(other.a.addOwnTask({ title: 'Leer un capítulo', effort: 1, repeat: 'daily' }));
    const res = expectOk(await other.join(srv, code));
    expect(res.local).toEqual([C]);
    expect(res.copies.length).toBe(2);
    expect(titles(other)).toEqual(['Leer un capítulo', 'Tender la cama']);
    expect(other.save.family.tasks[goal.id].assignees).toEqual([C]);
    expect(other.save.activeProfile).toBe(C);
    await rounds(srv, [other, tab]);
    expect(sel.profileList(tab.save).map(c => [c.name, c.here])).toEqual([['Ana', true], ['Beto', true], ['Cata', false]]);
    expect(titles(tab)).toEqual(['Leer un capítulo', 'Tender la cama']);
  });

  it('a parents-only phone: unlinking keeps nothing of the copies', async () => {
    const { phone } = await family();
    expectOk(phone.a.cloudUnlink());
    expect(phone.save.cloud).toBeUndefined();
    expect(phone.save.order).toEqual([]);
  });
});

describe('the remote feed with several devices', () => {
  const feed = {
    updated: '2026-12-21',
    tasks: [{ id: 'f1', title: 'Tarea del feed', icon: 'star', category: 'hogar', schedule: { kind: 'daily' }, effort: 1, needsApproval: false }],
    letters: [{ id: 'l1', from: 'Papá', title: 'Hola', body: '¡Feliz día!' }],
  };

  it('a feed task is added once per family; a feed letter reaches every player once, on their own device', async () => {
    const { srv, tab, phone, A, B, code } = await family();
    const tab2 = new Device('tablet2', T0 + 120_000);
    expectOk(await tab2.join(srv, code));
    expectOk(await tab2.bring(srv, B));
    await rounds(srv, [tab2, tab, phone]);
    // every device fetches the feed, some before they synced
    expectOk(tab.a.applyRemoteFeed(feed));
    expectOk(tab2.a.applyRemoteFeed(feed));
    expectOk(phone.a.applyRemoteFeed(feed));
    await rounds(srv, [tab, tab2, phone]);
    for (const d of [tab, tab2, phone]) {
      expectOk(d.a.applyRemoteFeed(feed));
      expect(Object.values(d.save.family.tasks).filter(t => t.title === 'Tarea del feed')).toHaveLength(1);
    }
    await rounds(srv, [tab, tab2, phone]);
    expect(tab.save.profiles[A].mailbox.filter(l => l.title === 'Hola')).toHaveLength(1);
    expect(tab2.save.profiles[B].mailbox.filter(l => l.title === 'Hola')).toHaveLength(1);
    for (const d of [tab, tab2, phone]) {
      expect(d.save.profiles[A].mailbox.filter(l => l.title === 'Hola')).toHaveLength(1);
      expect(d.save.profiles[B].mailbox.filter(l => l.title === 'Hola')).toHaveLength(1);
    }
    // a parent deletes the feed task; a late device does not bring it back
    const id = Object.values(phone.save.family.tasks).find(t => t.title === 'Tarea del feed')!.id;
    expectOk(phone.a.deleteTask(id));
    await rounds(srv, [phone, tab, tab2]);
    for (const d of [tab, tab2, phone]) {
      expectOk(d.a.applyRemoteFeed(feed));
      expect(d.save.family.tasks[id]).toBeUndefined();
    }
    // the letter, read and thrown away, never comes back
    expectOk(tab.a.selectProfile(A));
    const l = tab.save.profiles[A].mailbox.find(x => x.title === 'Hola')!;
    expectOk(tab.a.readLetter(l.id));
    expectOk(tab.a.deleteLetter(l.id));
    expectOk(tab.a.applyRemoteFeed(feed));
    expect(tab.save.profiles[A].mailbox.filter(x => x.title === 'Hola')).toHaveLength(0);
  });

  it('linking a device that already had feed letters does not send them again', async () => {
    const srv = new Server(T0);
    const tab = new Device('tablet', T0);
    const A = expectOk(tab.a.createProfile({ name: 'Ana', avatar: AV }));
    expectOk(tab.a.applyRemoteFeed(feed));
    expectOk(tab.a.selectProfile(A));
    const l = tab.save.profiles[A].mailbox.find(x => x.title === 'Hola')!;
    expectOk(tab.a.readLetter(l.id));
    expectOk(tab.a.deleteLetter(l.id));
    expectOk(tab.a.cloudLink(await srv.createFamily()));
    await tab.settle(srv);
    expectOk(tab.a.applyRemoteFeed(feed));
    expect(tab.save.profiles[A].mailbox.filter(x => x.title === 'Hola')).toHaveLength(0);
  });
});

describe('reloads and unlinked games', () => {
  it('the app restarting after every step of every round changes nothing', async () => {
    const { srv, tab, phone, A } = await family();
    expectOk(tab.a.selectProfile(A));
    const q = quest(tab, A, 'Tender la cama')!;
    expectOk(tab.a.completeQuest(q.id));
    const pearls = tab.save.profiles[A].wallet.pearls;
    for (const d of [tab, phone]) await d.round(srv, undefined, true);
    expectOk(phone.a.approveQuest(A, q.id, true));
    expectOk(phone.a.grantBonusStars(A, 2));
    for (let i = 0; i < 3; i++) for (const d of [phone, tab]) await d.round(srv, undefined, true);
    expect(tab.save.profiles[A].wallet.pearls - pearls).toBe(q.reward.pearls ?? 0);
    expect(srv.commandCount()).toBe(0);
    expect(phone.save.profiles[A].wallet).toEqual(tab.save.profiles[A].wallet);
  });

  it('an unlinked game makes no cloud move and refuses cloud answers', () => {
    const d = new Device('solo', T0);
    const A = expectOk(d.a.createProfile({ name: 'Ana', avatar: AV }));
    const before = JSON.stringify(d.save);
    expect(sel.cloudRequest(d.save)).toBeNull();
    expect(sel.cloudUploads(d.save)).toEqual([]);
    expect(sel.cloudOutbox(d.save)).toEqual([]);
    expect(d.a.cloudPull({ now: 1, doc: { rev: 0 }, profiles: [], commands: [] })).toEqual({ ok: false, error: 'not_found' });
    expect(d.a.cloudPushed(A, 1, 'x')).toEqual({ ok: false, error: 'not_found' });
    expect(d.a.cloudAdopt({ id: A, rev: 1, data: 'x' })).toEqual({ ok: false, error: 'not_found' });
    expect(d.a.cloudSent([])).toEqual({ ok: false, error: 'not_found' });
    expect(d.a.cloudUnlink()).toEqual({ ok: false, error: 'not_found' });
    expect(JSON.stringify(d.save)).toBe(before);
  });
});

describe('Mi mascota travels with its player', () => {
  it('a pet uploaded from the tablet arrives on the phone unchanged; moved to another device it plays on and comes back', async () => {
    const { srv, tab, phone, A, code } = await family({ approval: false });
    for (const title of ['Regar', 'Leer']) {
      expectOk(tab.a.addTask({ title, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, needsApproval: false }));
    }
    expectOk(tab.a.selectProfile(A));
    expectOk(tab.a.petChoose('dragoncito'));
    for (const title of ['Tender la cama', 'Regar', 'Leer']) expectOk(tab.a.completeQuest(quest(tab, A, title)!.id));
    expectOk(tab.a.petHatch());
    expectOk(tab.a.petName('Chispa'));
    const hat = Object.values(CATALOGS.items).find(d => d.kind === 'outfit' && d.outfit?.slot === 'head')!.id;
    expectOk(tab.a.devGrant({ items: [{ item: hat, qty: 1 }] }, A));
    expectOk(tab.a.petDress('head', hat));
    expectOk(tab.a.petPat());
    const mine = JSON.parse(JSON.stringify(tab.save.profiles[A].pet));
    expect(mine).toMatchObject({ species: 'dragoncito', stage: 'pet', name: 'Chispa', outfit: { head: hat }, bond: 1 });
    await rounds(srv, [tab, phone]);
    // the phone shows Ana as a copy, with her pet exactly as the tablet has it
    expect(sel.profileList(phone.save).find(c => c.id === A)!.here).toBe(false);
    expect(phone.save.profiles[A].pet).toEqual(mine);
    expect(sel.pet(phone.save, phone.env(), A)).toMatchObject({ state: 'pet', name: 'Chispa', outfit: { head: hat } });
    // a second tablet brings Ana over: the pet comes along and plays there
    const tab2 = new Device('tablet2', T0 + 10 * 60_000);
    expectOk(await tab2.join(srv, code));
    expectOk(await tab2.bring(srv, A));
    expect(tab2.save.profiles[A].pet).toEqual(mine);
    expectOk(tab2.a.selectProfile(A));
    expectOk(tab2.a.petPat());
    await rounds(srv, [tab2, tab, phone]);
    expect(tab.save.profiles[A].pet).toEqual(tab2.save.profiles[A].pet);
    expect(phone.save.profiles[A].pet!.bond).toBe(2);
  });

  it('an out-of-date device forces its old progress over a player with a pet: the pet is kept aside and comes back', async () => {
    const { srv, tab, phone, A, code } = await family({ approval: false });
    for (const title of ['Regar', 'Leer']) {
      expectOk(tab.a.addTask({ title, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, needsApproval: false }));
    }
    expectOk(tab.a.selectProfile(A));
    expectOk(tab.a.petChoose('pinguinito'));
    for (const title of ['Tender la cama', 'Regar', 'Leer']) expectOk(tab.a.completeQuest(quest(tab, A, title)!.id));
    expectOk(tab.a.petHatch());
    expectOk(tab.a.petName('Copo'));
    await rounds(srv, [tab, phone]);
    const mine = JSON.parse(JSON.stringify(tab.save.profiles[A].pet));
    expect(tab.save.cloud!.parked).toEqual({});

    /** Another device writes Ana's row with force ("Usar este avance" there): her data without the pet, as save version `v`. */
    const forceWithoutPet = async (v: number, device: string) => {
      const row = (await srv.call('GET', `/api/v1/f/${code}/p/${A}`)).json;
      const text = JSON.parse(unpackText(row.data)!);
      delete text.profile.pet;
      const data = packText(JSON.stringify({ ...text, v }));
      expect((await srv.call('PUT', `/api/v1/f/${code}/p/${A}`, { rev: row.rev, device, card: row.card, data, force: true })).status).toBe(200);
    };

    // a device that still runs the previous version knows nothing about pets and cannot show what it erases
    await forceWithoutPet(SAVE_VERSION - 1, 'dev_old');
    await rounds(srv, [tab, phone]);
    expect(sel.profileList(tab.save).find(c => c.id === A)!.here).toBe(false);
    expect(tab.save.profiles[A].pet).toBeUndefined(); // the copy shows what the family has now
    const parked = sel.cloudParked(tab.save, A)!;
    expect(parked).not.toBeNull();
    const kept = unpackPlayer(parked.data, A);
    expect(kept.ok && kept.value.pet).toEqual(mine);
    expect(sel.cloudInfo(tab.save).players.find(pl => pl.card.id === A)!.parkedAt).not.toBeNull();
    // the phone only ever had a copy that was the same as the family's: it parks too (it held the pet), harmlessly
    // the parent brings the kept progress back on the tablet: the pet is there again, everywhere
    expectOk(await tab.bring(srv, A, { parked: true }));
    expect(sel.cloudParked(tab.save, A)).toBeNull();
    expect(tab.save.profiles[A].pet).toEqual(mine);
    await rounds(srv, [tab, phone]);
    expect(phone.save.profiles[A].pet).toEqual(mine);
    expect(sel.pet(phone.save, phone.env(), A)).toMatchObject({ state: 'pet', name: 'Copo' });

    // between two devices of this version it stays the parent's own choice: nothing is kept aside
    if (sel.cloudParked(phone.save, A)) expectOk(phone.a.cloudDropParked(A));
    await forceWithoutPet(SAVE_VERSION, 'dev_same');
    await rounds(srv, [tab, phone]);
    expect(tab.save.profiles[A].pet).toBeUndefined();
    expect(sel.cloudParked(tab.save, A)).toBeNull();
    expect(sel.cloudParked(phone.save, A)).toBeNull();
  });
});
