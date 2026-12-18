/**
 * Family cloud, adversarial review: histories and answers built to lose progress, pay twice or
 * crash the pure rules. Each test here failed before the fix it guards.
 */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { cloudLink, cloudPull, cloudPushed, profileSum, queueCommand } from '../../src/core/cloud';
import * as sel from '../../src/core/selectors';
import { migrate } from '../../src/core/save/migrations';
import { createHarness, prof, type Harness } from './fixtures';

const CODE = 'ABCDEFGHJK';

/** A harness with `n` players, linked, every player local. */
function linked(n = 1): Harness {
  const h = createHarness({ profiles: n });
  h.run((s, ctx) => cloudLink(s, ctx, CODE));
  return h;
}

/** A listing in the server's shape. */
function listing(h: Harness, commands: { id: string; to: string; body: unknown }[], extra: Record<string, unknown> = {}) {
  return {
    now: h.now,
    doc: { rev: h.save.cloud!.docRev },
    profiles: [],
    commands: commands.map((c, i) => ({ id: c.id, to: c.to, at: h.now - 1000 + i, body: typeof c.body === 'string' ? c.body : JSON.stringify(c.body) })),
    ...extra,
  };
}

/** The upload step answered 200 for every local player (what the client does after the pull). */
function uploadAll(h: Harness, rev = 1): void {
  for (const u of sel.cloudUploads(h.save)) h.run((s, ctx) => cloudPushed(s, ctx, u.id, rev, u.sum));
}

describe('commands: at most once even with a long queue', () => {
  it('more messages waiting for one player than received keeps: none is applied twice, all are confirmed', () => {
    const h = linked(1);
    const pid = h.pid();
    // the tablet was away for weeks; the parents' phone kept sending (the server keeps up to 400)
    const n = CONFIG.cloud.receivedMax + 20;
    const cmds = Array.from({ length: n }, (_, i) => ({ id: `cmd_${String(i).padStart(4, '0')}`, to: pid, body: { t: 'profile', stage: i % 2 ? 'peque' : 'grande' } }));
    // one bonus among the oldest: it must be paid once
    cmds[3] = { id: cmds[3].id, to: pid, body: { t: 'bonus', stars: 2 } };
    const stars0 = prof(h).wallet.stars;
    const r1 = h.run((s, ctx) => cloudPull(s, ctx, listing(h, cmds)));
    expect(r1.ok && r1.value.applied).toBe(n);
    expect(prof(h).wallet.stars).toBe(stars0 + 2);
    // the app restarts before the upload (the save is loaded again)
    h.save = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!;
    uploadAll(h);
    const acks = sel.cloudAcks(h.save, listing(h, cmds).commands);
    // every applied message is confirmed (or it stays on the server and comes back)
    expect(acks).toHaveLength(n);
    // the next listing: whatever the server still lists is never applied again
    h.advanceDays(1);
    const left = cmds.filter(c => !acks.includes(c.id));
    const r2 = h.run((s, ctx) => cloudPull(s, ctx, listing(h, left.length ? left : cmds)));
    expect(r2.ok && r2.value.applied).toBe(0);
    expect(prof(h).wallet.stars).toBe(stars0 + 2);
    expect(profileSum(prof(h))).toBeTruthy();
  });
});

describe('hostile or broken listings', () => {
  it('a row of a local player without a usable device id never turns the player into a copy', () => {
    const h = linked(1);
    const pid = h.pid();
    uploadAll(h, 3);
    h.run(s => { s.activeProfile = pid; });
    for (const device of [undefined, '', 42, null, 'x'.repeat(65), 'bad device!']) {
      const row: Record<string, unknown> = { id: pid, rev: 4, at: h.now, deleted: false, card: '{}' };
      if (device !== undefined) row.device = device;
      const r = h.run((s, ctx) => cloudPull(s, ctx, listing(h, [], { profiles: [row] })));
      expect(r.ok && r.value.moved).toEqual([]);
      expect(h.save.cloud!.local).toEqual([pid]);
      expect(h.save.activeProfile).toBe(pid);
      expect(sel.cloudNeeds(h.save, listing(h, [], { profiles: [row] }))).toEqual([]);
    }
  });
});

describe('documents and ids that are not what they look like', () => {
  it('a document whose order names Object keys (constructor, toString, __proto__) changes nothing and never crashes', () => {
    const h = linked(1);
    const pid = h.pid();
    const body = JSON.stringify({
      v: 3, pin: null, setupDone: true, options: h.save.family.options, tasks: {}, coupons: {}, team: { claimed: { toString: ['x'] } }, feed: [],
      order: ['constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf', pid],
    });
    const r = h.run((s, ctx) => cloudPull(s, ctx, listing(h, [], { doc: { rev: 2, body } })));
    expect(r.ok).toBe(true);
    expect(h.save.order).toEqual([pid]);
    expect(Object.keys(h.save.profiles)).toEqual([pid]);
    // the shared order never carries them back to the server either
    expect(JSON.parse(sel.cloudDocPush(h.save)?.body ?? JSON.stringify({ order: [pid] })).order).toEqual([pid]);
    expect(() => sel.cloudInfo(h.save)).not.toThrow();
    expect(() => sel.profileList(h.save)).not.toThrow();
  });
});

describe('a device clock moved by months (a child "travelling in time" to grow plants)', () => {
  const DAY = 86_400_000;
  it('parked progress and queued messages survive; ages count only while the clock agrees with the server', () => {
    const h = linked(2);
    const [a, b] = h.save.order;
    // Beto is a copy (another device plays him); Ana has parked progress from a move
    h.run(s => {
      s.cloud!.local = [a];
      s.cloud!.parked[b] = { at: h.now, data: 'x' };
    });
    const serverNow = h.now;
    h.run((s, ctx) => queueCommand(s, ctx, b, { t: 'bonus', stars: 2 }));
    // the tablet's date is set 70 days ahead; a parent queues another message; a round runs
    h.now += 70 * DAY;
    h.run((s, ctx) => queueCommand(s, ctx, b, { t: 'bonus', stars: 1 }));
    const r = h.run((s, ctx) => cloudPull(s, ctx, { ...listing(h, []), now: serverNow + 60_000 }));
    expect(r.ok).toBe(true);
    expect(h.save.cloud!.parked[b]).toBeDefined();
    expect(h.save.cloud!.outbox).toHaveLength(2);
    expect(sel.cloudOutbox(h.save)).toHaveLength(2);
    // with the clock right again, nothing was lost; real ages still expire later
    h.now = serverNow + 61 * DAY;
    h.run((s, ctx) => cloudPull(s, ctx, { ...listing(h, []), now: h.now }));
    expect(h.save.cloud!.parked[b]).toBeUndefined();
  });
});
