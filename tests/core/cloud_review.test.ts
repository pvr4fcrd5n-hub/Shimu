/**
 * Family cloud, adversarial review: histories and answers built to lose progress, pay twice or
 * crash the pure rules. Each test here failed before the fix it guards.
 */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { cloudJoin, cloudLink, cloudPull, cloudPushed, profileSum, queueCommand, unpackDoc } from '../../src/core/cloud';
import { addTask } from '../../src/core/family';
import * as sel from '../../src/core/selectors';
import { migrate } from '../../src/core/save/migrations';
import { SAVE_VERSION } from '../../src/core/types';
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
    const cmds: { id: string; to: string; body: unknown }[] = Array.from({ length: n }, (_, i) => ({ id: `cmd_${String(i).padStart(4, '0')}`, to: pid, body: { t: 'profile', stage: i % 2 ? 'peque' : 'grande' } }));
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

describe('messages from a newer version of the game', () => {
  it('are kept waiting (never consumed nor confirmed) and ask to update; ours carry our version', () => {
    const h = linked(2);
    const [a, b] = h.save.order;
    const newer = { id: 'cmd_newer', to: a, body: JSON.stringify({ t: 'gift', v: SAVE_VERSION + 1, box: 'big' }) };
    const known = { id: 'cmd_known', to: a, body: JSON.stringify({ t: 'bonus', stars: 1, v: SAVE_VERSION }) };
    const r = h.run((s, ctx) => cloudPull(s, ctx, listing(h, [newer, known])));
    expect(r.ok && r.value.applied).toBe(1);
    expect(r.ok && r.value.problem).toBe('update');
    expect(prof(h).received).toEqual(['cmd_known']);
    uploadAll(h);
    expect(sel.cloudAcks(h.save, listing(h, [newer, known]).commands)).toEqual(['cmd_known']);
    // what this build sends says which version wrote it
    h.run(s => { s.cloud!.local = [a]; });
    h.run((s, ctx) => queueCommand(s, ctx, b, { t: 'bonus', stars: 2 }));
    expect(JSON.parse(sel.cloudOutbox(h.save)[0]!.body)).toEqual({ t: 'bonus', stars: 2, v: SAVE_VERSION });
  });
});

describe('joining a family that once deleted a player with the same id', () => {
  it('our player is kept (under a fresh id), never deleted by the first round', () => {
    const h = createHarness({ profiles: 2 });
    const [a, b] = h.save.order;
    // Ana (a) kept playing on this tablet after it was unlinked; meanwhile a parent deleted her copy
    // from the family on the phone (a tombstone). Now the tablet joins again.
    h.run((s, ctx) => addTask(s, ctx, { title: 'Leer', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, assignees: [a] }));
    h.run(s => { s.activeProfile = a; s.profiles[a].wallet.pearls = 777; s.family.team.claimed[a] = ['m1']; });
    const before = JSON.parse(JSON.stringify(h.save.profiles[a]));
    const snap = { now: h.now, doc: { rev: 0, body: '' }, profiles: [{ id: a, rev: 5, at: h.now, device: 'dev_phone', deleted: true }], commands: [] };
    const j = h.run((s, ctx) => cloudJoin(s, ctx, CODE, snap));
    expect(j.ok).toBe(true);
    const r = h.run((s, ctx) => cloudPull(s, ctx, snap));
    expect(r.ok && r.value.removed).toEqual([]);
    const ana = Object.values(h.save.profiles).find(p => p.name === before.name && p.id !== b)!;
    expect(ana).toBeDefined();
    expect(ana.id).not.toBe(a);
    expect(ana.wallet.pearls).toBe(777);
    expect({ ...ana, id: a }).toEqual({ ...before, received: ana.received });
    expect(h.save.order).toEqual([ana.id, b]);
    expect(h.save.activeProfile).toBe(ana.id);
    expect([...h.save.cloud!.local].sort()).toEqual([ana.id, b].sort());
    expect(Object.values(h.save.family.tasks).find(t => t.title === 'Leer')!.assignees).toEqual([ana.id]);
    expect(h.save.family.team.claimed[ana.id]).toEqual(['m1']);
    expect(sel.cloudUploads(h.save).map(u => u.id)).toContain(ana.id);
    expect(j.ok && j.value.local).toContain(ana.id);
  });
});

describe('a family document naming thousands of players', () => {
  it('is read quickly (a broken or hostile text cannot freeze the game)', () => {
    const ids = Array.from({ length: 18000 }, (_, i) => `p${i.toString(36)}`);
    const body = JSON.stringify({
      v: SAVE_VERSION, pin: null, setupDone: true, options: {}, coupons: {}, team: { claimed: {} }, feed: [], order: ids.slice(0, 5000),
      tasks: { t1: { id: 't1', title: 'x', icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' }, assignees: ids } },
    });
    const t = performance.now();
    const r = unpackDoc(body);
    expect(r.ok).toBe(true);
    expect(performance.now() - t).toBeLessThan(150);
  });
});
