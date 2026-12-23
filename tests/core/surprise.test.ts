/**
 * Regalo sorpresa (docs/GAME_DESIGN.md): the secret before its day in everything that reads a mailbox, its arrival, what can be
 * given, the thanks, and the trip from the parents' phone to the child's tablet with the real server.
 */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import { CATALOGS, itemEnglish } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { commandText, isNewerCommand, packPlayer, parseCommandBody, unpackPlayer } from '../../src/core/cloud';
import { canGift, giftShelf, giftsWaiting, openGift, sendGift, thankGift } from '../../src/core/gifts';
import { claimLetterGift, deliverLetter, readLetter, receiveLetter, thanksKey, unreadCount } from '../../src/core/mail';
import { ensureDay } from '../../src/core/quests';
import { giverOf, giverOfSeason, sendSurprise, surprisable, surpriseDays, surpriseShelf, surprisesSent, usualDay, type SurpriseInput } from '../../src/core/surprise';
import { normalizeLetter } from '../../src/core/save/migrations';
import { exportCode, importCode } from '../../src/core/save/persist';
import { setWish } from '../../src/core/wishes';
import { addDays } from '../../src/core/util/time';
import * as sel from '../../src/core/selectors';
import type { ProfileId } from '../../src/core/types';
import { createHarness, prof, type Harness } from './fixtures';
import { AV, Device, Server, passHours } from '../integration/cloud_sim';
import { expectOk, localMs } from '../integration/helpers';

const def = (id: string) => CATALOGS.items[id]!;
const pickItem = (f: (d: (typeof CATALOGS.itemList)[number]) => boolean): string => CATALOGS.itemList.find(d => surprisable(d) && f(d))!.id;
const SWEATER = pickItem(d => d.name === 'Suéter Galleta');
const RIDE = pickItem(d => d.outfit?.slot === 'ride');
const LAMP = pickItem(d => d.kind === 'furniture' && !d.furniture!.outdoor);
const GARDEN = pickItem(d => !!d.furniture?.outdoor);
const EVE = '2026-12-24', XMAS = '2026-12-25';

/** Two players at ten in the morning of the 24th. */
function family(n = 2): Harness {
  const h = createHarness({ profiles: n, data: CATALOGS, now: localMs(2026, 12, 24, 10) });
  h.run((s, ctx) => { for (const id of s.order) ensureDay(s, ctx, id); s.profiles[s.order[0]].wallet.pearls = 9000; s.profiles[s.order[0]].level = 25; });
  h.clearEvents();
  return h;
}
const leave = (h: Harness, input: Partial<SurpriseInput> = {}, to: ProfileId | 'all' = h.pid(1)) =>
  h.run((s, ctx) => sendSurprise(s, ctx, to, { item: SWEATER, giver: 'santa', day: XMAS, ...input }));
const turn = (h: Harness, i = 1) => h.run((s, ctx) => ensureDay(s, ctx, h.pid(i)));
const letters = (h: Harness) => h.events.filter(e => e.type === 'letter');

describe('the secret', () => {
  it('before its day nothing that reads a mailbox tells it, not even to a sibling who chooses the same', () => {
    const h = family(), [a, b] = [h.pid(), h.pid(1)];
    h.run((s, ctx) => setWish(s, ctx, b, SWEATER, true));
    const seen = () => {
      const s = h.save, env = h.ctx();
      return JSON.stringify([sel.mailbox(s, b), unreadCount(s, b), giftsWaiting(s, b), sel.doorGifts(s, env), sel.gifts(s, env, a), giftShelf(s, env, a, b), sel.nextStep(s, env, b), sel.hud(s, env, b), canGift(s, env, a, b, SWEATER)]);
    };
    const before = seen();
    const [l] = expectOk(leave(h));
    expect(l).toMatchObject({ day: XMAS, from: { kind: 'parent', id: 'santa', name: 'Santa' }, title: '¡Un regalo de Santa!' });
    expect(seen()).toBe(before);
    expect(h.events).toEqual([]);
    expect(sel.present(h.save, h.ctx(), b, l!.id)).toBeNull();
    for (const f of [openGift, claimLetterGift, readLetter]) expect(h.run((s, ctx) => f(s, ctx, b, l!.id)).ok).toBe(false);
    // (the parent does see it)
    expect(surprisesSent(h.save, h.ctx(), b)).toMatchObject([{ state: 'coming', day: XMAS, giver: 'santa', name: 'Suéter Galleta' }]);
    // turning the same day again changes nothing
    turn(h); expect(seen()).toBe(before);
    // a sibling who gives the same is not told; the second one becomes its pearls
    expectOk(h.run((s, ctx) => sendGift(s, ctx, a, b, { item: SWEATER, paper: 'mar', ribbon: 'oro', bow: 'mono', card: 0 })));
    h.now += 86_400_000; turn(h);
    const pearls = giftsWaiting(h.save, b).map(g => expectOk(h.run((s, ctx) => openGift(s, ctx, b, g.letterId))).pearls);
    expect(pearls).toEqual([0, def(SWEATER).price]);
  });

  it('it arrives when that day starts, as a new letter, once', () => {
    const h = family(), b = h.pid(1);
    expectOk(leave(h));
    h.now = localMs(2026, 12, 25, 3); turn(h); // (the family's day starts at four)
    expect(giftsWaiting(h.save, b)).toEqual([]);
    h.now = localMs(2026, 12, 25, 8); turn(h); turn(h);
    expect(letters(h)).toHaveLength(1);
    const l = prof(h, 1).mailbox.at(-1)!;
    expect([l.day, l.sentAt, l.read, l.claimed]).toEqual([undefined, h.now, false, false]);
    expect(sel.doorGifts(h.save, h.ctx())[1]).toMatchObject([{ giver: 'santa', wrap: { paper: 'copos', ribbon: 'oro' } }]);
    expect(unreadCount(h.save, b)).toBe(1);
    expect(surprisesSent(h.save, h.ctx(), b)[0]).toMatchObject({ state: 'waiting' });
  });

  it('received before its day it waits; received on it, or late, it arrives at once', () => {
    const h = family(), b = h.pid(1);
    const [l] = expectOk(leave(h, {}, h.pid()));
    expectOk(h.run((s, ctx) => receiveLetter(s, ctx, b, l)));
    expect(h.events).toEqual([]);
    expect(unreadCount(h.save, b)).toBe(0);
    h.now = localMs(2026, 12, 27, 9);
    expectOk(h.run((s, ctx) => receiveLetter(s, ctx, b, { ...l, id: 'late' })));
    expect(prof(h, 1).mailbox.find(x => x.id === 'late')).toMatchObject({ sentAt: h.now, read: false });
    expect(giftsWaiting(h.save, b).map(g => g.letterId)).toEqual(['late']);
    expect(letters(h)).toHaveLength(1);
  });

  it('a full Buzón never drops one that has not arrived', () => {
    const h = family(), b = h.pid(1);
    const [l] = expectOk(leave(h));
    h.run((s, ctx) => {
      for (let i = 0; i < CONFIG.limits.mailboxMax + 5; i++) deliverLetter(s, ctx, b, { from: { kind: 'system', name: 'Lumi' }, title: `C${i}`, body: 'x' });
      for (const x of s.profiles[b].mailbox) x.read = true;
      deliverLetter(s, ctx, b, { from: { kind: 'system', name: 'Lumi' }, title: 'última', body: 'x' });
    });
    expect(prof(h, 1).mailbox.length).toBe(CONFIG.limits.mailboxMax);
    expect(prof(h, 1).mailbox.some(x => x.id === l!.id)).toBe(true);
  });

  it('a saved letter keeps a real day and loses anything else; the backup carries it', () => {
    const h = family(), b = h.pid(1);
    const [l] = expectOk(leave(h));
    expect(normalizeLetter(l)).toEqual(l);
    for (const day of ['2026-02-31', 'mañana', 20261225, null, {}]) expect(normalizeLetter({ ...l, day })).not.toHaveProperty('day');
    const back = importCode(exportCode(h.save));
    if (!back.ok) throw new Error('backup');
    expect(back.value.profiles[b].mailbox).toEqual(prof(h, 1).mailbox);
    const trip = unpackPlayer(packPlayer(prof(h, 1)), b);
    expect(trip.ok && trip.value.mailbox).toEqual(prof(h, 1).mailbox);
  });

  it('a device on a version from before it leaves the message waiting: it would have shown it at once', () => {
    const h = family(), [l] = expectOk(leave(h)), [now] = expectOk(leave(h, { item: LAMP, day: undefined }));
    const v = (x: typeof l) => (JSON.parse(commandText({ t: 'letter', letter: x! })) as { v: number }).v;
    expect(v(l)).toBeGreaterThan(v(now)); // (`v > SAVE_VERSION` waits, in every version so far)
    expect(isNewerCommand(commandText({ t: 'letter', letter: l! }))).toBe(false);
    expect(parseCommandBody(commandText({ t: 'letter', letter: l! }))).toEqual({ t: 'letter', letter: l });
  });
});

describe('what a parent can leave', () => {
  it('the shelf: hearts first, everything of the shops from the dearest, nothing they have or will get', () => {
    const h = family(), b = h.pid(1), env = h.ctx();
    h.run((s, ctx) => { setWish(s, ctx, b, SWEATER, true); });
    const shelf = surpriseShelf(h.save, env, b), all = Object.values(shelf.groups).flat();
    expect(shelf.wishes.map(r => r.item)).toEqual([SWEATER]);
    expect(all.map(r => r.item).sort()).toEqual(CATALOGS.itemList.filter(surprisable).map(d => d.id).sort());
    for (const g of Object.values(shelf.groups)) { expect(g.length).toBeGreaterThan(3); expect(g.map(r => r.price)).toEqual(g.map(r => r.price).sort((x, y) => y - x)); }
    expect([shelf.groups.rides, shelf.groups.garden].map(g => g.some(r => [RIDE, GARDEN].includes(r.item)))).toEqual([true, true]);
    expect(CATALOGS.itemList.filter(d => surprisable(d) && !itemEnglish(d.id)).map(d => d.id)).toEqual([]);
    // the ride they own, and the sweater on its way
    h.run(s => { s.profiles[b].inventory[RIDE] = 1; });
    expectOk(leave(h));
    const after = surpriseShelf(h.save, env, b);
    expect(after.wishes).toEqual([]);
    expect(after.hearts).toBe(true);
    expect(Object.values(after.groups).flat().filter(r => [RIDE, SWEATER].includes(r.item))).toEqual([]);
    // for everybody: the wishes of any of them, but only what nobody has
    h.run((s, ctx) => { setWish(s, ctx, h.pid(), LAMP, true); });
    const both = surpriseShelf(h.save, env, 'all');
    expect(both.wishes.map(r => r.item)).toEqual([LAMP]);
    expect(both.groups.rides.some(r => r.item === RIDE)).toBe(false);
  });

  it('refuses what it must, and leaves nothing half done', () => {
    const h = family(), b = h.pid(1), sticker = CATALOGS.itemList.find(d => d.kind === 'sticker')!.id;
    const no = (input: Partial<SurpriseInput>, to?: ProfileId | 'all') => { const r = leave(h, input, to); return r.ok ? 'ok' : r.error; };
    expect(no({}, 'ghost')).toBe('not_found');
    expect(no({ item: 'nope' })).toBe('not_found');
    expect(no({ item: sticker })).toBe('not_allowed');
    expect(no({ giver: 'nadie' as never })).toBe('invalid');
    expect(no({ giver: 'otro', name: '  ' })).toBe('invalid');
    for (const day of ['2026-12-23', addDays(EVE, CONFIG.gifts.surprise.daysAhead + 1), 'x']) expect(no({ day })).toBe('invalid');
    h.run(s => { s.profiles[h.pid()].inventory[SWEATER] = 1; });
    expect(no({}, 'all')).toBe('already_done');
    expect(prof(h, 1).mailbox.filter(l => l.wrap)).toEqual([]);
    expect(no({})).toBe('ok');
    expect(no({})).toBe('already_done');
    for (let i = 1; i < CONFIG.gifts.surprise.onTheWay; i++) expect(no({ item: LAMP })).toBe('ok');
    expect(no({ item: LAMP }, 'all')).toBe('limit_reached');
    // a parent's presents do not fill the door for a sibling
    h.now += 86_400_000; turn(h);
    expect(giftsWaiting(h.save, b)).toHaveLength(CONFIG.gifts.surprise.onTheWay);
    h.run((s, ctx) => { setWish(s, ctx, b, GARDEN, true); });
    expect(canGift(h.save, h.ctx(), h.pid(), b, GARDEN).ok).toBe(true);
  });

  it('stands in front of the siblings\' presents, however many wait', () => {
    const h = family(), a = h.pid(0), b = h.pid(1);
    for (const item of [SWEATER, LAMP, GARDEN]) { h.run((s, ctx) => { setWish(s, ctx, b, item, true); }); h.now += 1000; expectOk(h.run((s, ctx) => sendGift(s, ctx, a, b, { item, paper: 'mar', ribbon: 'oro', bow: 'mono', card: 0 }))); }
    expectOk(leave(h, { item: RIDE })); h.now += 2 * 86_400_000; turn(h);
    const door = sel.doorGifts(h.save, h.ctx())[1]!;
    expect(door.map(g => g.giver ?? 'sibling')).toEqual(['santa', 'sibling', 'sibling']);
    expect(door.map(g => g.item)).toEqual([RIDE, SWEATER, LAMP]);
  });

  it('for everybody: a letter each, wrapped as the giver does or as the parent chose; today arrives now', () => {
    const h = family(3);
    const all = expectOk(leave(h, { giver: 'reyes', day: undefined, paper: 'mar', ribbon: '?', note: '  ' }, 'all'));
    expect(new Set(all.map(l => l.id)).size).toBe(3);
    expect(all[0]).toMatchObject({ title: '¡Un regalo de los Reyes Magos!', wrap: { paper: 'mar', ribbon: 'oro', bow: 'rosa', card: 2 }, body: CATALOGS.gifts!.givers.find(g => g.id === 'reyes')!.note });
    expect(all[0]).not.toHaveProperty('day');
    expect(letters(h)).toHaveLength(3);
    const [mine] = expectOk(leave(h, { giver: 'otro', name: ' Madrina ', item: LAMP, day: EVE, note: 'x'.repeat(400) }));
    expect(mine).toMatchObject({ from: { id: 'otro', name: 'Madrina' }, title: '¡Un regalo de Madrina!' });
    expect(mine!.body).toHaveLength(CONFIG.gifts.surprise.noteMax);
    expect(giverOf(CATALOGS, mine!.from)).toMatchObject({ name: 'Madrina', of: 'Madrina' });
  });

  it('children cannot use the papers of the parents', () => {
    const h = family(), [a, b] = [h.pid(), h.pid(1)];
    h.run((s, ctx) => setWish(s, ctx, b, SWEATER, true));
    const r = expectOk(h.run((s, ctx) => sendGift(s, ctx, a, b, { item: SWEATER, paper: 'copos', ribbon: 'oro', bow: 'mono', card: 0 })));
    expect(r.letter.wrap!.paper).toBe(CATALOGS.gifts!.papers[0]!.id);
  });

  it('the days a form offers', () => {
    const g = (id: string) => CATALOGS.gifts!.givers.find(x => x.id === id)!;
    expect([usualDay(g('santa'), '2026-12-02'), usualDay(g('santa'), XMAS), usualDay(g('santa'), '2026-12-26'), usualDay(g('reyes'), '2026-12-23'), usualDay(g('papas'), EVE)]).toEqual([XMAS, XMAS, null, '2027-01-06', null]);
    expect(surpriseDays(g('santa'), '2026-12-10')).toEqual([EVE, XMAS]);
    expect(surpriseDays(g('santa'), '2026-12-23')).toEqual([XMAS]); // ("Mañana" is Christmas Eve)
    expect(surpriseDays(g('papas'), '2026-07-01')).toEqual([]);
    expect(['2026-07-01', '2026-12-01', XMAS, '2026-12-26', '2027-01-06', '2027-01-07'].map(giverOfSeason)).toEqual(['papas', 'santa', 'santa', 'reyes', 'reyes', 'papas']);
  });
});

describe('opening and thanking', () => {
  it('opened like any other; the thanks send no letter and the parent reads them', () => {
    const h = family(), b = h.pid(1), before = prof(h).mailbox.length;
    const [l] = expectOk(leave(h, { item: RIDE, day: undefined }));
    expect(sel.present(h.save, h.ctx(), b, l!.id)).toMatchObject({ by: { of: 'Santa' }, opened: false, canThank: false });
    expect(expectOk(h.run((s, ctx) => openGift(s, ctx, b, l!.id)))).toEqual({ item: RIDE, pearls: 0 });
    expect(prof(h, 1).stats['gift:opened']).toBe(1);
    expect(sel.present(h.save, h.ctx(), b, l!.id)).toMatchObject({ canThank: true });
    expect(expectOk(h.run((s, ctx) => thankGift(s, ctx, b, l!.id, 1)))).toBeNull();
    expect(h.run((s, ctx) => thankGift(s, ctx, b, l!.id, 1)).ok).toBe(false);
    expect(prof(h, 1).stats[thanksKey(l!.id)]).toBe(2);
    expect(prof(h).mailbox).toHaveLength(before);
    expect(surprisesSent(h.save, h.ctx(), b)[0]).toMatchObject({ state: 'open', thanks: sel.present(h.save, h.ctx(), b, l!.id)!.thanks[1] });
  });
});

describe('a family of devices', () => {
  const T0 = localMs(2026, 12, 23, 20);
  /** The children's tablet (Luna and Sol) and the parents' phone, where nobody plays. */
  async function devices() {
    const srv = new Server(T0), tablet = new Device('tableta', T0), phone = new Device('telefono', T0);
    const A = expectOk(tablet.a.createProfile({ name: 'Luna', avatar: AV })), B = expectOk(tablet.a.createProfile({ name: 'Sol', avatar: AV }));
    expectOk(tablet.a.selectProfile(A));
    const code = await srv.createFamily();
    expectOk(tablet.a.cloudLink(code)); await tablet.settle(srv);
    expectOk(await phone.join(srv, code));
    tablet.take(); phone.take();
    expect(phone.save.cloud!.local).toEqual([]);
    return { srv, tablet, phone, A, B };
  }

  it('the phone leaves them, the tablet hears of it before and says nothing until the day; the phone then reads the thanks', async () => {
    const { srv, tablet, phone, A, B } = await devices();
    expectOk(phone.a.sendSurprise('all', { item: SWEATER, giver: 'santa', day: XMAS }));
    await phone.settle(srv); await tablet.settle(srv); await phone.settle(srv);
    for (const id of [A, B]) {
      expect(tablet.save.profiles[id].mailbox.filter(l => l.day === XMAS)).toHaveLength(1);
      expect(sel.mailbox(tablet.save, id).letters.some(l => l.wrap)).toBe(false);
      expect(surprisesSent(phone.save, phone.env(), id)).toMatchObject([{ state: 'coming' }]);
    }
    expect(sel.doorGifts(tablet.save, tablet.env()).flat()).toEqual([]);
    expect(tablet.take().filter(e => e.type === 'letter')).toEqual([]);
    expect(srv.commandCount()).toBe(0);
    // Christmas morning, with no network: the game is opened
    passHours(srv, [tablet, phone], 36);
    tablet.reload();
    expect(tablet.take().filter(e => e.type === 'letter')).toHaveLength(2);
    const [g] = giftsWaiting(tablet.save, A);
    expectOk(tablet.a.openGift(g!.letterId)); expectOk(tablet.a.thankGift(g!.letterId, 0));
    await tablet.settle(srv); await phone.settle(srv);
    expect(surprisesSent(phone.save, phone.env(), A)).toMatchObject([{ state: 'open', thanks: CATALOGS.gifts!.thanks[0] }]);
    expect(surprisesSent(phone.save, phone.env(), B)).toMatchObject([{ state: 'waiting' }]);
    expect(phone.take().filter(e => e.type === 'letter')).toEqual([]);
  });

  it('left while the tablet was off until after the day: it arrives when it comes back, once', async () => {
    const { srv, tablet, phone, A } = await devices();
    expectOk(phone.a.sendSurprise(A, { item: RIDE, giver: 'papas', day: EVE }));
    expect((await phone.round(srv, { step: 'send', when: 'after' })).ok).toBe(false); // (its answer is lost: it goes twice)
    await phone.settle(srv);
    passHours(srv, [tablet, phone], 5 * 24);
    await tablet.settle(srv); await phone.settle(srv); await tablet.settle(srv);
    expect(giftsWaiting(tablet.save, A).map(g => g.item)).toEqual([RIDE]);
    expect(tablet.take().filter(e => e.type === 'letter')).toHaveLength(1);
  });

  it('the child moves to another device before the day: the present goes with them', async () => {
    const { srv, tablet, phone, A } = await devices();
    // left on the tablet itself, offline, while the child had already been taken to the phone
    expectOk(await phone.bring(srv, A)); await phone.settle(srv);
    passHours(srv, [tablet, phone], 0.1);
    expectOk(tablet.a.sendSurprise(A, { item: SWEATER, giver: 'reyes', day: '2027-01-06' }));
    await tablet.settle(srv); await phone.settle(srv);
    expect(phone.save.profiles[A].mailbox.filter(l => l.day)).toHaveLength(1);
    expect(giftsWaiting(phone.save, A)).toEqual([]);
    passHours(srv, [tablet, phone], 14 * 24);
    phone.a.tick();
    expect(giftsWaiting(phone.save, A)).toHaveLength(1);
  });

  it('the day turns with the game open; until the tablet has taken it, the phone still holds the message', async () => {
    const { srv, tablet, phone, A } = await devices();
    const [l] = expectOk(phone.a.sendSurprise(A, { item: SWEATER, giver: 'santa', day: EVE }));
    const held = () => phone.save.cloud!.outbox.some(c => c.body.t === 'letter' && c.body.letter.id === l!.id);
    await phone.settle(srv); expect(held()).toBe(true);
    await tablet.settle(srv); await phone.settle(srv); expect(held()).toBe(false);
    passHours(srv, [tablet, phone], 7.9); tablet.a.tick(); // (ten to four)
    expect(giftsWaiting(tablet.save, A)).toEqual([]);
    passHours(srv, [tablet, phone], 0.2); tablet.a.tick(); tablet.a.tick();
    expect(giftsWaiting(tablet.save, A)).toHaveLength(1);
    expect(tablet.take().filter(e => e.type === 'letter')).toHaveLength(1);
  });

  it('a backup made before the day and restored before it keeps the secret; restored after it, the present is there', async () => {
    const { srv, tablet, phone, A } = await devices();
    expectOk(phone.a.sendSurprise(A, { item: SWEATER, giver: 'santa', day: XMAS }));
    await phone.settle(srv); await tablet.settle(srv);
    const code = tablet.a.exportCode();
    expectOk(tablet.a.importCode(code)); tablet.a.tick();
    expect(giftsWaiting(tablet.save, A)).toEqual([]);
    expect(tablet.save.profiles[A].mailbox.filter(l => l.day === XMAS)).toHaveLength(1);
    passHours(srv, [tablet, phone], 5 * 24);
    expectOk(tablet.a.importCode(code)); tablet.a.tick();
    expect(giftsWaiting(tablet.save, A).map(g => g.item)).toEqual([SWEATER]);
    // back in the family with that backup: still one
    const srvCode = phone.save.cloud!.code;
    await tablet.join(srv, srvCode); await tablet.settle(srv);
    expect(tablet.save.profiles[A].mailbox.filter(l => l.wrap)).toHaveLength(1);
  });
});
