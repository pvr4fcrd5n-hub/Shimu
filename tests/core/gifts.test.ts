/**
 * Regalos (docs/GAME_DESIGN.md "Regalos"): the money, the limits, the wrapping, opening and thanking,
 * and the whole trip between two devices with the real server.
 */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import { CATALOGS, itemEnglish } from '../../src/data';
import { GIFT_EMBLEMS, giftBow, giftPaper, giftRibbon } from '../../src/data/gifts';
import { CONFIG } from '../../src/core/config';
import { carriesPresent, cloudLink, cloudUnlink, packPlayer, pruneOutbox, routeSendGift, settleOutbox, unpackPlayer } from '../../src/core/cloud';
import { canGift, giftShelf, giftable, giftsWaiting, openGift, sendGift, thankGift, thanked, type GiftInput } from '../../src/core/gifts';
import { claimLetterGift, deleteLetter, deliverLetter, receiveLetter, thanksKey } from '../../src/core/mail';
import { migrate, normalizeLetter } from '../../src/core/save/migrations';
import { exportCode, importCode } from '../../src/core/save/persist';
import { deleteProfile } from '../../src/core/family';
import { placeFurniture } from '../../src/core/home';
import { equip } from '../../src/core/wardrobe';
import { isWished, setWish } from '../../src/core/wishes';
import * as sel from '../../src/core/selectors';
import type { CloudCommand, ItemDef, Profile } from '../../src/core/types';
import { createHarness, prof, type Harness } from './fixtures';
import { AV, Device, Server, passHours } from '../integration/cloud_sim';
import { expectOk, localMs } from '../integration/helpers';

const WRAP = { paper: 'mar', ribbon: 'oro', bow: 'rizos', card: 1 };
const gift = (item: string, extra: Partial<GiftInput> = {}): GiftInput => ({ item, ...WRAP, ...extra });
const def = (id: string): ItemDef => CATALOGS.items[id]!;
const SWEATER = CATALOGS.itemList.find(d => d.name === 'Suéter Galleta')!.id;
const FANCY = CATALOGS.itemList.find(d => giftable(d) && d.kind === 'outfit' && !d.season && (d.minLevel ?? 1) >= 9)!.id;
const LAMP = CATALOGS.itemList.find(d => giftable(d) && d.kind === 'furniture' && d.furniture!.kind === 'floor' && !d.furniture!.outdoor && !d.season && (d.minLevel ?? 1) === 1)!.id;

/** Two (or more) players of one device; the first one, rich and grown, gives; the second one wishes. */
function family(n = 2, wishes: string[] = [SWEATER]): Harness {
  const h = createHarness({ profiles: n, data: CATALOGS, now: localMs(2027, 3, 10, 10) });
  h.run((s, ctx) => {
    s.profiles[h.pid()].wallet.pearls = 5000;
    s.profiles[h.pid()].level = 20;
    for (const w of wishes) if (!setWish(s, ctx, s.order[1], w, true).ok) throw new Error(`wish ${w}`);
  });
  h.clearEvents();
  return h;
}
const send = (h: Harness, input: GiftInput, from = 0, to = 1) => h.run((s, ctx) => sendGift(s, ctx, h.pid(from), h.pid(to), input));
const later = (h: Harness): void => { h.now += 60_000; };

describe('the catalogue of the wrapping table', () => {
  it('eight papers, six ribbons, three bows, eight cards and four thanks, short and all different', () => {
    const g = CATALOGS.gifts!;
    const papers = g.papers.filter(p => !p.parents);
    expect([papers, g.ribbons, g.bows, g.cards, g.thanks].map(x => x.length)).toEqual([8, 6, 3, 8, 4]);
    expect(new Set(g.papers.map(p => p.pattern)).size).toBe(g.papers.length);
    for (const list of [g.papers, g.ribbons, g.bows]) {
      expect(new Set(list.map(x => x.id)).size).toBe(list.length);
      for (const x of list) expect(x.id).toMatch(/^[a-z0-9_]{1,24}$/); // what a saved wrapping keeps (normalizeLetter)
    }
    expect(new Set([...g.cards, ...g.thanks]).size).toBe(12);
    for (const t of [...g.cards, ...g.thanks]) expect(t.length).toBeLessThanOrEqual(60);
    expect(new Set(GIFT_EMBLEMS).size).toBe(g.cards.length); // one drawing for each card
    expect([giftPaper('?').id, giftRibbon('?').id, giftBow('?').id]).toEqual([g.papers[0]!.id, g.ribbons[0]!.id, g.bows[0]!.id]);
  });

  it('everything that can be a present has its English word', () => {
    expect(CATALOGS.itemList.filter(d => giftable(d) && !itemEnglish(d.id)).map(d => d.id)).toEqual([]);
  });
});

describe('sending', () => {
  it('the giver pays the price once, the sibling finds it wrapped, and the first one of the day gives XP', () => {
    const h = family(2, [SWEATER, LAMP]);
    const price = def(SWEATER).price!;
    const r = send(h, gift(SWEATER));
    expect(r.ok && r.value.spent).toBe(price);
    expect(prof(h).wallet.pearls).toBe(5000 - price);
    expect(prof(h).stats).toMatchObject({ pearlsSpent: price, 'gift:sent': 1 });
    expect(prof(h).xp).toBe(CONFIG.gifts.xp);
    const l = prof(h, 1).mailbox.at(-1)!;
    expect(l).toMatchObject({ from: { kind: 'twin', id: h.pid(), name: 'Uno' }, title: '¡Un regalo de Uno!', body: CATALOGS.gifts!.cards[1], gift: { items: [{ item: SWEATER, qty: 1 }] }, wrap: WRAP, claimed: false });
    expect(prof(h, 1).inventory[SWEATER]).toBeUndefined();
    // it does not touch their wishes
    expect(isWished(prof(h, 1), h.ctx(), SWEATER)).toBe(true);
    expect(send(h, gift(LAMP)).ok).toBe(true);
    expect(prof(h).xp).toBe(CONFIG.gifts.xp);
  });

  it('nothing is paid when it fails, and a double touch is one present', () => {
    const h = family(2, [SWEATER, FANCY, LAMP]);
    const pearls = () => prof(h).wallet.pearls;
    const [a, b] = [h.pid(), h.pid(1)];
    expect(h.run((s, ctx) => sendGift(s, ctx, a, a, gift(SWEATER)))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => sendGift(s, ctx, a, 'ghost', gift(SWEATER)))).toEqual({ ok: false, error: 'not_found' });
    expect(send(h, gift('nada'))).toEqual({ ok: false, error: 'not_found' });
    expect(send(h, null as never)).toEqual({ ok: false, error: 'invalid' });
    const ride = CATALOGS.itemList.find(d => d.outfit?.slot === 'ride')!.id;
    for (const id of [ride, 'st_none', CATALOGS.itemList.find(d => d.kind === 'find')!.id, CATALOGS.levelGifts![0]!]) expect(send(h, gift(id)).ok).toBe(false);
    // not wished for and not on the giver's shelves today
    const shelf = giftShelf(h.save, h.ctx(), a, b);
    const elsewhere = CATALOGS.itemList.find(d => giftable(d) && !d.season && ![...shelf.wishes, ...shelf.today].some(r => r.item === d.id))!.id;
    expect(send(h, gift(elsewhere))).toEqual({ ok: false, error: 'not_found' });
    expect(pearls()).toBe(5000);
    // the giver's level counts, not the receiver's
    h.run(s => { s.profiles[a].level = 1; });
    expect(send(h, gift(FANCY))).toEqual({ ok: false, error: 'locked' });
    h.run(s => { s.profiles[a].level = 20; s.profiles[a].wallet.pearls = def(SWEATER).price! - 1; });
    expect(send(h, gift(SWEATER))).toEqual({ ok: false, error: 'not_enough_pearls' });
    expect(pearls()).toBe(def(SWEATER).price! - 1);
    expect(prof(h, 1).mailbox.some(l => l.wrap)).toBe(false);
    // a double touch, with furniture (that can be given again) and with clothes (that cannot)
    h.run(s => { s.profiles[a].wallet.pearls = 5000; });
    expect(send(h, gift(LAMP)).ok).toBe(true);
    h.now += 400;
    expect(send(h, gift(LAMP))).toEqual({ ok: false, error: 'already_done' });
    expect(pearls()).toBe(5000 - def(LAMP).price!);
    later(h);
    expect(send(h, gift(LAMP)).ok).toBe(true);
    expect(send(h, gift(SWEATER)).ok).toBe(true);
    h.advanceDays(1);
    expect(send(h, gift(SWEATER))).toEqual({ ok: false, error: 'already_done' });
    expect(pearls()).toBe(5000 - 2 * def(LAMP).price! - def(SWEATER).price!);
    expect(giftsWaiting(h.save, b)).toHaveLength(3);
  });

  it('three a day for each giver; five waiting at one door', () => {
    const h = family(4, [LAMP]);
    h.run(s => { s.profiles[h.pid(2)].wallet.pearls = 5000; });
    const give = (from: number, to = 1) => { later(h); return send(h, gift(LAMP), from, to); };
    for (let i = 0; i < CONFIG.gifts.perDay; i++) expect(give(0).ok).toBe(true);
    expect(give(0)).toEqual({ ok: false, error: 'limit_reached' });
    expect(give(2).ok && give(2).ok).toBe(true);
    expect(sel.gifts(h.save, h.ctx(), h.pid(2))).toMatchObject({ left: 1, siblings: [{ full: false }, { waiting: 5, full: true }, { full: false }] });
    expect(give(2)).toEqual({ ok: false, error: 'limit_reached' });
    h.advanceDays(1);
    expect(give(0)).toEqual({ ok: false, error: 'limit_reached' }); // the door is still full
    h.run((s, ctx) => openGift(s, ctx, h.pid(1), giftsWaiting(s, h.pid(1))[0]!.letterId));
    h.run((s, ctx) => setWish(s, ctx, h.pid(1), LAMP, true)); // (opening one made that wish come true)
    expect(give(0).ok).toBe(true);
    // the island draws three at most, at the right house
    expect(sel.doorGifts(h.save, h.ctx()).map(x => x.length)).toEqual([0, CONFIG.gifts.atDoor, 0, 0]);
  });

  it('the shelf: the wishes first and never twice, with what stops each one', () => {
    const h = family(3, [FANCY, SWEATER]);
    const shelf = () => giftShelf(h.save, h.ctx(), h.pid(), h.pid(1));
    expect(shelf().wishes.map(r => r.item)).toEqual([FANCY, SWEATER]);
    const today = shelf().today;
    expect(today.length).toBeGreaterThan(5);
    expect(today.some(r => r.clothes) && today.some(r => !r.clothes)).toBe(true);
    expect(today.some(r => r.item === FANCY || r.item === SWEATER)).toBe(false);
    for (const r of today) expect(canGift(h.save, h.ctx(), h.pid(), h.pid(1), r.item).ok).toBe(r.canBuy);
    // a piece they have already
    const has = today.find(r => r.clothes)!.item;
    h.run(s => { s.profiles[h.pid(1)].inventory[has] = 1; s.profiles[h.pid()].level = 1; s.profiles[h.pid()].wallet.pearls = 10; });
    const again = giftShelf(h.save, h.ctx(), h.pid(), h.pid(1));
    expect(again.wishes[0]).toMatchObject({ canBuy: false, why: 'level', level: def(FANCY).minLevel });
    expect(again.wishes[1]).toMatchObject({ canBuy: false, why: 'pearls', missing: def(SWEATER).price! - 10 });
    h.run(s => { s.profiles[h.pid()].level = 20; s.profiles[h.pid()].wallet.pearls = 5000; });
    expect(shelf().today.find(r => r.item === has)).toMatchObject({ owned: true, canBuy: false, why: 'owned' });
    expect(send(h, gift(has))).toEqual({ ok: false, error: 'already_done' });
  });

  it('a wish of another season waits for its season', () => {
    const COAT = CATALOGS.itemList.find(d => giftable(d) && d.season)!;
    const h = family(2, [COAT.id]);
    const days = Array.from({ length: 12 }, (_, m) => m + 1).map(m => {
      h.at(2027, m, 25);
      const row = giftShelf(h.save, h.ctx(), h.pid(), h.pid(1)).wishes[0]!;
      expect(canGift(h.save, h.ctx(), h.pid(), h.pid(1), COAT.id)).toEqual(row.canBuy ? { ok: true, value: undefined } : { ok: false, error: 'out_of_season' });
      return row.why ?? 'yes';
    });
    expect(new Set(days)).toEqual(new Set(['season', 'yes']));
  });
});

it('clothes that wait in a letter without its wrapping (her device is on an older version) are not sold again', () => {
  const h = family();
  expectOk(send(h, gift(SWEATER)));
  h.run(s => { delete s.profiles[h.pid(1)].mailbox.at(-1)!.wrap; });
  later(h);
  expect(giftShelf(h.save, h.ctx(), h.pid(), h.pid(1)).wishes[0]).toMatchObject({ coming: true, canBuy: false });
  expect(send(h, gift(SWEATER))).toEqual({ ok: false, error: 'already_done' });
});

describe('opening', () => {
  it('the thing is theirs whatever their level: it can be worn, or stood in the casita; the wish came true', () => {
    const h = family(2, [FANCY, LAMP]);
    const b = h.pid(1);
    expect(prof(h, 1).level).toBe(1);
    expectOk(send(h, gift(FANCY)));
    expectOk(send(h, gift(LAMP)));
    const [first, second] = giftsWaiting(h.save, b, CATALOGS);
    expect(sel.present(h.save, h.ctx(), b, first!.letterId)).toMatchObject({ item: FANCY, opened: false, duplicate: false, canThank: false, phrase: CATALOGS.gifts!.cards[1] });
    expect(h.run((s, ctx) => openGift(s, ctx, b, first!.letterId))).toEqual({ ok: true, value: { item: FANCY, pearls: 0 } });
    expect(h.run((s, ctx) => openGift(s, ctx, b, first!.letterId))).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h, 1).inventory[FANCY]).toBe(1);
    expect(h.run((s, ctx) => equip(s, ctx, b, FANCY)).ok).toBe(true);
    expectOk(h.run((s, ctx) => openGift(s, ctx, b, second!.letterId)));
    expect(h.run((s, ctx) => placeFurniture(s, ctx, b, LAMP)).ok).toBe(true);
    expect(isWished(prof(h, 1), h.ctx(), LAMP)).toBe(false);
    expect(prof(h, 1).stats['gift:opened']).toBe(2);
    expect(giftsWaiting(h.save, b)).toEqual([]);
  });

  it('a piece they already had becomes its price in pearls, also with the old "Abrir regalo"', () => {
    const h = family(3);
    const b = h.pid(1), price = def(SWEATER).price!;
    h.run(s => { s.profiles[h.pid(2)].wallet.pearls = 1000; });
    expectOk(send(h, gift(SWEATER)));
    const { letterId } = giftsWaiting(h.save, b)[0]!;
    h.run(s => { s.profiles[b].inventory[SWEATER] = 1; });
    const before = prof(h, 1).wallet.pearls;
    expect(sel.present(h.save, h.ctx(), b, letterId)!.duplicate).toBe(true);
    expect(h.run((s, ctx) => openGift(s, ctx, b, letterId))).toEqual({ ok: true, value: { item: SWEATER, pearls: price } });
    expect([prof(h, 1).inventory[SWEATER], prof(h, 1).wallet.pearls]).toEqual([1, before + price]);
    // any letter: the first copy is kept, the others are pearls; furniture is simply more furniture
    const l = expectOk(h.run((s, ctx) => deliverLetter(s, ctx, h.pid(2), { from: { kind: 'parent', name: 'Mamá' }, title: 'x', body: 'y', gift: { pearls: 3, items: [{ item: SWEATER, qty: 2 }, { item: LAMP, qty: 2 }] } })));
    const p2 = prof(h, 2).wallet.pearls;
    expect(expectOk(h.run((s, ctx) => claimLetterGift(s, ctx, h.pid(2), l.id)))).toEqual({ pearls: 3 + price, items: [{ item: SWEATER, qty: 1 }, { item: LAMP, qty: 2 }] });
    expect(prof(h, 2).wallet.pearls).toBe(p2 + 3 + price);
  });

  it('thanks: one letter back for each present, after opening it; the mark goes with the letter', () => {
    const h = family();
    const [a, b] = [h.pid(), h.pid(1)];
    expectOk(send(h, gift(SWEATER)));
    const id = giftsWaiting(h.save, b)[0]!.letterId;
    const thank = (n: number) => h.run((s, ctx) => thankGift(s, ctx, b, id, n));
    expect(thank(1)).toEqual({ ok: false, error: 'not_allowed' });
    h.run((s, ctx) => openGift(s, ctx, b, id));
    expect(sel.present(h.save, h.ctx(), b, id)).toMatchObject({ opened: true, canThank: true, thanked: false });
    expect(expectOk(thank(1))!.body).toContain(def(SWEATER).name);
    expect(prof(h).mailbox.at(-1)).toMatchObject({ from: { kind: 'twin', id: b }, title: '¡Gracias por tu regalo!', claimed: true });
    expect(thank(0)).toEqual({ ok: false, error: 'already_done' });
    expect(thanked(h.save, b, id)).toBe(true);
    h.run((s, ctx) => deleteLetter(s, ctx, b, id));
    expect(prof(h, 1).stats[thanksKey(id)]).toBeUndefined();
  });
});

describe('a present is never lost', () => {
  it('not by a full mailbox, by deleting the letter or by the giver leaving the family', () => {
    const h = family();
    const b = h.pid(1);
    expectOk(send(h, gift(SWEATER)));
    const id = giftsWaiting(h.save, b)[0]!.letterId;
    h.run((s, ctx) => {
      for (let i = 0; i < CONFIG.limits.mailboxMax + 20; i++) {
        deliverLetter(s, ctx, b, { from: { kind: 'system', name: 'Lumi' }, title: 'x', body: 'y', id: `l${i}` });
        s.profiles[b].mailbox.at(-1)!.read = true;
      }
    });
    expect(prof(h, 1).mailbox).toHaveLength(CONFIG.limits.mailboxMax);
    expect(h.run((s, ctx) => deleteLetter(s, ctx, b, id))).toEqual({ ok: false, error: 'not_allowed' });
    h.run((s, ctx) => deleteProfile(s, ctx, h.pid()));
    expect(giftsWaiting(h.save, b)).toMatchObject([{ letterId: id, from: { name: 'Uno' } }]);
    expectOk(h.run((s, ctx) => openGift(s, ctx, b, id)));
    expect(sel.present(h.save, h.ctx(), b, id)!.canThank).toBe(false);
    expect(h.run((s, ctx) => thankGift(s, ctx, b, id, 0))).toEqual({ ok: false, error: 'not_found' });
  });

  it('a backup, a reload and a move keep the wrapping; one this build does not know shows as the first', () => {
    const h = family();
    const b = h.pid(1);
    expectOk(send(h, gift(SWEATER)));
    const letter = prof(h, 1).mailbox.at(-1)!;
    expect(migrate(JSON.parse(JSON.stringify(h.save)), h.now)!.profiles[b].mailbox).toEqual(prof(h, 1).mailbox);
    const back = importCode(exportCode(h.save), h.now);
    expect(back.ok && giftsWaiting(back.value, b)).toEqual(giftsWaiting(h.save, b));
    const moved = unpackPlayer(packPlayer(prof(h, 1)), b);
    expect(moved.ok && moved.value.mailbox.at(-1)).toEqual(letter);
    // from a newer build: unknown ids are kept in the save and drawn as the first ones; junk is no wrapping at all
    const odd = { ...letter, id: 'odd', wrap: { paper: 'neon', ribbon: 7, bow: 'mono', card: 40 } };
    expectOk(h.run((s, ctx) => receiveLetter(s, ctx, b, odd)));
    expect(prof(h, 1).mailbox.at(-1)!.wrap).toEqual({ paper: 'neon', ribbon: '', bow: 'mono', card: 40 });
    const g = CATALOGS.gifts!;
    expect(giftsWaiting(h.save, b, CATALOGS).at(-1)!.wrap).toEqual({ paper: g.papers[0]!.id, ribbon: g.ribbons[0]!.id, bow: 'mono', card: 0 });
    expect(normalizeLetter({ ...letter, wrap: 'x' })!.wrap).toBeUndefined();
    expect(normalizeLetter({ ...letter, gift: { pearls: 5 } })!.wrap).toBeUndefined();
    expect(send(h, gift(SWEATER, { paper: 'neon' })).ok).toBe(false); // (one waits already)
  });

  it('messages: never dropped for age or number, sent again when the server had to forget it; unsent when leaving the family, the pearls return', () => {
    const h = family();
    const [a, b] = [h.pid(), h.pid(1)];
    h.run((s, ctx) => cloudLink(s, ctx, 'ABCDEFGHJK'));
    h.run(s => { s.cloud!.local = [a]; });
    const pearls = prof(h).wallet.pearls;
    expectOk(h.run((s, ctx) => routeSendGift(s, ctx, a, b, gift(SWEATER))));
    const cmd = h.save.cloud!.outbox[0]!;
    expect(carriesPresent(cmd)).toBe(true);
    const day = 86_400_000, max = CONFIG.cloud.outboxMax, old = h.now + 61 * day;
    const others = Array.from({ length: max + 5 }, (_, i): CloudCommand => ({ id: `c${i}`, to: b, at: old, sent: false, body: { t: 'bonus', stars: 1 } }));
    const kept = pruneOutbox([cmd, ...others], old);
    expect([kept.length, kept[0]!.id, kept[1]!.id]).toEqual([max, cmd.id, 'c6']);
    const sent = [{ ...cmd, sent: true }, { ...others[0]!, sent: true }];
    expect(settleOutbox(sent, new Set(), h.now + day)).toEqual([]); // confirmed
    expect(settleOutbox(sent, new Set(), old)).toEqual([{ ...cmd, at: old, sent: false }]);
    expect(settleOutbox([{ ...cmd, sent: true, at: old }], new Set(), h.now)).toHaveLength(1); // written with the clock months ahead
    // unlinked before it left
    expect(h.run((s, ctx) => cloudUnlink(s, ctx)).ok).toBe(true);
    const l = prof(h).mailbox.at(-1)!;
    expectOk(h.run((s, ctx) => claimLetterGift(s, ctx, a, l.id)));
    expect(prof(h).wallet.pearls).toBe(pearls);
  });
});

describe('two devices', () => {
  const T0 = localMs(2027, 3, 10, 9);
  async function devices() {
    const srv = new Server(T0);
    const one = new Device('uno', T0), two = new Device('dos', T0);
    const A = expectOk(one.a.createProfile({ name: 'Sol', avatar: AV }));
    expectOk(one.a.devGrant({ pearls: 1000 }, A));
    const code = await srv.createFamily();
    expectOk(one.a.cloudLink(code));
    await one.settle(srv);
    expectOk(await two.join(srv, code));
    const B = expectOk(two.a.createProfile({ name: 'Luna', avatar: AV }));
    expectOk(two.a.selectProfile(B));
    expectOk(two.a.wish(SWEATER, true));
    await two.settle(srv); await one.settle(srv); await two.settle(srv);
    one.take(); two.take();
    return { srv, one, two, A, B };
  }
  const boxOf = (d: Device, pid: string): Profile['mailbox'] => d.save.profiles[pid].mailbox;

  it('sent offline, delivered twice, opened there, and the thanks come back', async () => {
    const { srv, one, two, A, B } = await devices();
    const price = def(SWEATER).price!, pearls = one.save.profiles[A].wallet.pearls;
    expect(sel.gifts(one.save, one.env(), A).siblings[0]!.wishes.map(r => r.item)).toEqual([SWEATER]);
    expectOk(one.a.sendGift(B, gift(SWEATER)));
    expect(one.a.sendGift(B, gift(SWEATER)).ok).toBe(false);
    // shown at the door here at once, silently, and still there after closing the app offline
    one.reload();
    expect(sel.doorGifts(one.save, one.env())[1]).toMatchObject([{ from: { name: 'Sol' }, wrap: WRAP }]);
    // the answer of the first send is lost: it goes twice
    expect((await one.round(srv, { step: 'send', when: 'after' })).ok).toBe(false);
    await one.settle(srv);
    expect((await two.round(srv, { step: 'ack', when: 'before' })).ok).toBe(false);
    two.reload();
    await two.settle(srv); await one.settle(srv); await two.settle(srv);
    expect(boxOf(two, B).filter(l => l.wrap)).toHaveLength(1);
    expect(one.save.cloud!.outbox).toEqual([]);
    expect(sel.doorGifts(one.save, one.env())).toEqual(sel.doorGifts(two.save, two.env()));
    expect(one.save.profiles[A].wallet.pearls).toBe(pearls - price);
    // opened and thanked on her device
    const { letterId } = giftsWaiting(two.save, B)[0]!;
    expect(expectOk(two.a.openGift(letterId))).toEqual({ item: SWEATER, pearls: 0 });
    expectOk(two.a.equip(SWEATER));
    expectOk(two.a.thankGift(letterId, 2));
    expect(two.a.thankGift(letterId, 2).ok).toBe(false);
    await two.settle(srv); await one.settle(srv); await two.settle(srv); await one.settle(srv);
    expect(sel.doorGifts(one.save, one.env())[1]).toEqual([]);
    expect(one.save.profiles[B].inventory[SWEATER]).toBe(1);
    expect(isWished(one.save.profiles[B], one.env(), SWEATER)).toBe(false);
    expect(boxOf(one, A).filter(l => l.title === '¡Gracias por tu regalo!')).toHaveLength(1);
    expect(srv.commandCount()).toBe(0);
  });

  /** The pearls of a player once every letter is opened. */
  const allPearls = (d: Device, pid: string): number => {
    expectOk(d.a.selectProfile(pid));
    for (const l of boxOf(d, pid).filter(x => !x.claimed)) expectOk(d.a.claimLetter(l.id));
    return d.save.profiles[pid].wallet.pearls;
  };
  const settleAll = async (srv: Server, ds: Device[]) => { for (let i = 0; i < 2; i++) for (const d of ds) await d.settle(srv); };

  it('given to a player who had moved away while this device was offline: it goes after them, once', async () => {
    const { srv, one, two, A, B } = await devices();
    expectOk(await one.bring(srv, B)); await settleAll(srv, [one, two]);
    expectOk(await two.bring(srv, B)); await two.settle(srv); // `one` has not heard it
    passHours(srv, [one, two], 1);
    expectOk(one.a.selectProfile(A));
    expectOk(one.a.sendGift(B, gift(SWEATER)));
    await settleAll(srv, [one, two]);
    expect(giftsWaiting(two.save, B)).toHaveLength(1);
    // the progress that was set aside is used after all: still one
    expectOk(await one.bring(srv, B, { parked: true })); await settleAll(srv, [one, two]);
    expect(boxOf(one, B).filter(l => l.wrap)).toHaveLength(1);
  });

  it('one the other device already had is not sent after them, even opened and thrown away there', async () => {
    const { srv, one, two, A, B } = await devices();
    expectOk(await one.bring(srv, B)); await settleAll(srv, [one, two]);
    expectOk(one.a.selectProfile(A));
    passHours(srv, [one, two], 1);
    expectOk(one.a.sendGift(B, gift(SWEATER)));
    passHours(srv, [one, two], 0.001);
    await settleAll(srv, [one, two]);
    expectOk(await two.bring(srv, B));
    expectOk(two.a.selectProfile(B));
    const { letterId } = giftsWaiting(two.save, B)[0]!;
    expectOk(two.a.openGift(letterId)); expectOk(two.a.deleteLetter(letterId));
    await settleAll(srv, [two, one]); await two.settle(srv);
    expect(giftsWaiting(two.save, B)).toEqual([]);
  });

  it('a player deleted with a present unopened, on either device, or a family gone from the server: the pearls return, once', async () => {
    for (const how of ['there, before it left', 'here', 'gone'] as const) {
      const { srv, one, two, A, B } = await devices();
      const pearls = one.save.profiles[A].wallet.pearls;
      expectOk(one.a.sendGift(B, gift(SWEATER)));
      if (how !== 'there, before it left') await one.settle(srv);
      if (how === 'gone') {
        await srv.call('DELETE', `/api/v1/f/${sel.cloudRequest(one.save)!.code}`);
        await one.settle(srv);
        expectOk(one.a.cloudLink(await srv.createFamily()));
      } else expectOk((how === 'here' ? one : two).a.deleteProfile(B));
      if (how !== 'gone') await settleAll(srv, [two, one]);
      expect(allPearls(one, A)).toBe(pearls);
      expect(boxOf(one, A).filter(l => l.title === 'Tu regalo regresó')).toHaveLength(1);
    }
  });

  it('she was away longer than the server keeps messages, and the clock here is wrong: it is still delivered', async () => {
    const { srv, one, two, B } = await devices();
    expectOk(one.a.sendGift(B, gift(SWEATER))); await one.settle(srv);
    passHours(srv, [one, two], 61 * 24);
    one.clock.advance(3 * 86_400_000);
    expectOk(one.a.sendCarinito(B)); // (the server sweeps when a message comes in)
    await settleAll(srv, [one, two]);
    expect(giftsWaiting(two.save, B)).toHaveLength(1);
  });

  it('she moves to another device before it arrives: it reaches her there, once; the same piece from two sides is pearls', async () => {
    const { srv, one, two, A, B } = await devices();
    expectOk(one.a.sendGift(B, gift(SWEATER)));
    // meanwhile she bought it herself
    expectOk(two.a.devGrant({ items: [{ item: SWEATER, qty: 1 }] }, B));
    await two.settle(srv);
    // the parent brings her to the giver's device, with the message still unsent
    expectOk(await one.bring(srv, B));
    await one.settle(srv); await two.settle(srv); await one.settle(srv);
    expect(boxOf(one, B).filter(l => l.wrap)).toHaveLength(1);
    expectOk(one.a.selectProfile(B));
    const before = one.save.profiles[B].wallet.pearls;
    expect(expectOk(one.a.openGift(giftsWaiting(one.save, B)[0]!.letterId)).pearls).toBe(def(SWEATER).price);
    expect(one.save.profiles[B].wallet.pearls).toBe(before + def(SWEATER).price!);
    await one.settle(srv); await two.settle(srv);
    expect(giftsWaiting(two.save, B)).toEqual([]);
    expect(boxOf(two, A).length).toBe(boxOf(one, A).length);
  });
});
