/**
 * Family cloud, pure rules (docs/FAMILY_CLOUD.md §2–§6): save version 3, text formats and
 * fingerprints, the document merge rules one by one, commands, copies, malformed answers.
 */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { migrate } from '../../src/core/save/migrations';
import { exportCode, importCode } from '../../src/core/save/persist';
import { addTask, createProfile, deleteProfile, setActiveProfile, setOptions } from '../../src/core/family';
import { completeLifeQuest, ensureDay } from '../../src/core/quests';
import {
  addReceived, applyCommand, cloudLink, cloudPull, cloudUnlink, routeApproveAll, routeRelookProfile, routeRenameProfile, docOfFamily, isCopy, isLinked, isLocal, mergeDocs,
  packCard, packDocText, packPlayer, parseCommandBody, profileSum, pruneOutbox, queueCommand, routeApproveQuest, stableStringify,
  unpackCard, unpackDoc, unpackPlayer, type FamilyDoc,
} from '../../src/core/cloud';
import * as sel from '../../src/core/selectors';
import { SAVE_VERSION, type CloudCommand, type LifeQuest, type SaveFile, type TaskDef } from '../../src/core/types';
import { packText } from '../../src/core/util/codec';
import { hashString } from '../../src/core/util/rng';
import { AVATAR, createHarness, prof, type Harness } from './fixtures';

const CODE = 'ABCDEFGHJK';

/** A harness with `n` players, linked, with the players from index `copies` on being copies. */
function linked(n = 2, copiesFrom = n): Harness {
  const h = createHarness({ profiles: n });
  h.run((s, ctx) => cloudLink(s, ctx, CODE));
  h.run(s => { s.cloud!.local = s.order.slice(0, copiesFrom); });
  return h;
}

function task(h: Harness, title: string, extra: Partial<TaskDef> = {}): TaskDef {
  const r = h.run((s, ctx) => addTask(s, ctx, { title, icon: 'star', category: 'hogar', effort: 2, schedule: { kind: 'daily' }, ...extra }));
  if (!r.ok) throw new Error('addTask');
  return r.value;
}

const life = (h: Harness, i = 0) => prof(h, i).day.quests.filter((q): q is LifeQuest => q.kind === 'life');

// ───────────── save version 3 ─────────────

describe('save version 3', () => {
  it('loads version 1 and 2 saves with every player given received: [] and nothing else changed', () => {
    const h = createHarness({ profiles: 2 });
    task(h, 'Barrer', { needsApproval: false });
    const q = life(h)[0];
    h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(), q.id));
    const now = JSON.parse(JSON.stringify(h.save)) as SaveFile;
    for (const v of [1, 2]) {
      const old = JSON.parse(JSON.stringify(now));
      old.v = v;
      for (const p of Object.values<any>(old.profiles)) delete p.received;
      const m = migrate(old, h.now)!;
      expect(m.v).toBe(SAVE_VERSION);
      expect(m.cloud).toBeUndefined();
      for (const id of m.order) {
        expect(m.profiles[id].received).toEqual([]);
        const { received: _r, ...rest } = m.profiles[id];
        const { received: _o, ...was } = now.profiles[id];
        expect(rest).toEqual(was);
      }
      expect(m.family).toEqual(now.family);
    }
  });

  it('a valid cloud survives a reload; a malformed one is dropped and the players stay', () => {
    const h = linked(3, 2);
    h.run((s, ctx) => queueCommand(s, ctx, s.order[2], { t: 'bonus', stars: 2 }));
    const m = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!;
    expect(m.cloud).toEqual(h.save.cloud);
    for (const bad of [{ code: 'nope', local: [] }, { code: CODE }, { code: CODE, local: 'all' }, { code: CODE, local: [1] }, 42, 'x']) {
      const raw = JSON.parse(JSON.stringify(h.save));
      raw.cloud = bad;
      const r = migrate(raw, h.now)!;
      expect(r.cloud).toBeUndefined();
      expect(r.order).toEqual(h.save.order);
      expect(Object.keys(r.profiles)).toHaveLength(3);
    }
    const raw = JSON.parse(JSON.stringify(h.save));
    raw.cloud.seen = { x: { rev: -1 } };
    raw.cloud.outbox = [null, { id: 'c1' }, raw.cloud.outbox[0]];
    raw.cloud.parked = { a: { at: 1 } };
    const r = migrate(raw, h.now)!;
    expect(r.cloud!.seen).toEqual({});
    expect(r.cloud!.outbox).toEqual(h.save.cloud!.outbox);
    expect(r.cloud!.parked).toEqual({});
  });

  it('a copy is never the active player after a reload', () => {
    const h = linked(2, 1);
    const raw = JSON.parse(JSON.stringify(h.save));
    raw.activeProfile = h.save.order[1];
    expect(migrate(raw, h.now)!.activeProfile).toBe(h.save.order[0]);
  });

  it('backup codes leave the cloud out; importing one gives an unlinked save', () => {
    const h = linked(2, 1);
    const code = exportCode(h.save);
    const back = importCode(code, h.now);
    expect(back.ok && back.value.cloud).toBeUndefined();
    expect(back.ok && back.value.order).toEqual(h.save.order); // copies stay as ordinary players
    // an old code that still carried a cloud is unlinked too
    const withCloud = `${CONFIG.persist.codePrefix}.${packText(JSON.stringify(h.save))}`;
    const payload = withCloud.split('.')[1];
    const r = importCode(`${withCloud}.${hashString(payload).toString(36).padStart(7, '0')}`, h.now);
    expect(r.ok && r.value.cloud).toBeUndefined();
  });
});

// ───────────── words ─────────────

describe('local players and copies', () => {
  it('unlinked: everybody is local, nobody is a copy', () => {
    const h = createHarness({ profiles: 2 });
    expect(isLinked(h.save)).toBe(false);
    expect(h.save.order.every(id => isLocal(h.save, id) && !isCopy(h.save, id))).toBe(true);
    expect(sel.profileList(h.save).every(c => c.here && c.seenAt === null)).toBe(true);
    expect(sel.cloudRequest(h.save)).toBeNull();
    expect(sel.cloudUploads(h.save)).toEqual([]);
    expect(sel.cloudDocPush(h.save)).toBeNull();
    expect(sel.cloudInfo(h.save).linked).toBe(false);
  });

  it('selecting a copy is refused; creating a player on a linked save makes a local one', () => {
    const h = linked(2, 1);
    const [a, b] = h.save.order;
    expect(h.run((s, ctx) => setActiveProfile(s, ctx, b))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => setActiveProfile(s, ctx, a)).ok).toBe(true);
    const r = h.run((s, ctx) => createProfile(s, ctx, { name: 'Nuevo', avatar: AVATAR }));
    expect(r.ok && isLocal(h.save, r.value)).toBe(true);
    expect(sel.profileList(h.save).map(c => c.here)).toEqual([true, false, true]);
  });

  it('deleting a player on a linked save remembers it for the server and cleans what the cloud kept', () => {
    const h = linked(3, 1);
    const [, b, c] = h.save.order;
    h.run((s, ctx) => queueCommand(s, ctx, b, { t: 'bonus', stars: 1 }));
    h.run(s => { s.cloud!.seen[b] = { rev: 3, at: 1, device: 'x' }; s.cloud!.parked[b] = { at: 1, data: 'x' }; });
    expect(h.run((s, ctx) => deleteProfile(s, ctx, b)).ok).toBe(true);
    const cloud = h.save.cloud!;
    expect(cloud.removed).toEqual([b]);
    expect(cloud.seen[b]).toBeUndefined();
    expect(cloud.parked[b]).toBeUndefined();
    expect(cloud.outbox).toEqual([]);
    expect(h.save.order).not.toContain(b);
    expect(h.save.order).toContain(c);
  });

  it('a copy rolls over to a new day silently; local players still celebrate', () => {
    const h = linked(2, 1);
    task(h, 'Barrer');
    h.clearEvents();
    h.advanceDays(1);
    h.run((s, ctx) => { for (const id of s.order) ensureDay(s, ctx, id); });
    const days = h.eventsOf('new_day').map(e => e.profile);
    expect(days).toEqual([h.pid(0)]);
    expect(prof(h, 1).day.day).toBe(prof(h, 0).day.day);
  });
});

// ───────────── texts ─────────────

describe('text formats', () => {
  it('player data and card round-trip and carry the save version', () => {
    const h = createHarness({ profiles: 1 });
    const p = prof(h);
    const data = packPlayer(p);
    const back = unpackPlayer(data, p.id);
    expect(back.ok && back.value).toEqual(p);
    const card = unpackCard(packCard(p));
    expect(card).toEqual({ ok: true, value: { name: p.name, stage: p.stage, avatar: p.avatar, outfit: p.outfit, level: p.level } });
    expect(JSON.parse(packCard(p)).v).toBe(SAVE_VERSION);
  });

  it('a player\'s story marks and premiere travel with them, and the story names with the family document', () => {
    const h = createHarness({ profiles: 1 });
    const read = { f1: { n: 1, last: '2027-03-01', right: 2, of: 2 } };
    const library = {
      read, caught: [], caughtDay: null, prizes: [], again: null, marks: { l: { page: 9, done: 2, right: 2, of: 3 } },
      premiere: { day: '2027-03-01', id: 'f1' }, rewatched: { day: '2027-03-01', ids: ['f1'] },
    };
    h.run(s => { s.profiles[h.pid()].library = library; });
    const p = unpackPlayer(packPlayer(prof(h)), h.pid());
    expect(p.ok && p.value.library).toEqual(library);
    // a player of another device this one has not heard of yet is kept
    const cast = { a: { id: h.pid() }, b: { id: 'p_far' }, c: { name: 'Sol' }, pa: 'Rio' };
    h.run((s, ctx) => setOptions(s, ctx, { storyFamily: cast }));
    const d = unpackDoc(packDocText(docOfFamily(h.save.family, h.save.order)));
    expect(d.ok && d.value!.options.storyFamily).toEqual(cast);
  });

  it('an older player text is migrated; a newer one is refused with update; junk is invalid', () => {
    const h = createHarness({ profiles: 1 });
    const p = JSON.parse(JSON.stringify(prof(h)));
    delete p.received;
    delete p.stage;
    const old = unpackPlayer(packText(JSON.stringify({ v: 1, profile: p })), p.id);
    expect(old.ok && old.value.received).toEqual([]);
    expect(old.ok && old.value.stage).toBe('peque');
    expect(unpackPlayer(packText(JSON.stringify({ v: SAVE_VERSION + 1, profile: p })), p.id)).toEqual({ ok: false, why: 'update' });
    for (const junk of [undefined, '', 'x', packText('{"v":1}'), packText('[1]'), packText('{"v":"3","profile":{}}'), 42]) {
      expect(unpackPlayer(junk, 'p1').ok).toBe(false);
    }
    expect(unpackCard(JSON.stringify({ v: SAVE_VERSION + 1, name: 'X' }))).toEqual({ ok: false, why: 'update' });
  });

  it('the family document round-trips, migrates old versions and refuses newer ones', () => {
    const h = createHarness({ profiles: 2 });
    task(h, 'Barrer', { assignees: [h.pid(1)] });
    const doc = docOfFamily(h.save.family, h.save.order);
    const text = packDocText(doc);
    expect(unpackDoc(text)).toEqual({ ok: true, value: doc });
    expect(unpackDoc('')).toEqual({ ok: true, value: null });
    const old = JSON.parse(text);
    old.v = 1;
    delete old.options.selfTasksNeedApproval;
    const m = unpackDoc(JSON.stringify(old));
    expect(m.ok && m.value!.options.selfTasksNeedApproval).toBe(CONFIG.familyOptions.selfTasksNeedApproval);
    expect(unpackDoc(JSON.stringify({ ...old, v: SAVE_VERSION + 1 }))).toEqual({ ok: false, why: 'update' });
    expect(unpackDoc('{').ok).toBe(false);
    expect(unpackDoc(null).ok).toBe(false);
  });

  it('the fingerprint changes with the player, not with key order or a reload', () => {
    const h = createHarness({ profiles: 1 });
    const p = prof(h);
    const sum = profileSum(p);
    const reordered = JSON.parse(stableStringify(p)) as typeof p; // keys sorted: another order than the original
    expect(Object.keys(reordered)).not.toEqual(Object.keys(p));
    expect(profileSum(reordered)).toBe(sum);
    const reloaded = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!;
    expect(profileSum(reloaded.profiles[p.id])).toBe(sum);
    expect(profileSum({ ...p, xp: p.xp + 1 })).not.toBe(sum);
    expect(stableStringify({ b: 1, a: [{ d: 1, c: undefined }] })).toBe('{"a":[{"d":1}],"b":1}');
  });
});

// ───────────── §5.1 merge, rule by rule ─────────────

function doc(over: Partial<FamilyDoc> = {}): FamilyDoc {
  const h = createHarness({ profiles: 0 });
  return { ...docOfFamily(h.save.family, []), ...over };
}
const T = (id: string, title = id): TaskDef => ({
  id, title, icon: 'star', category: 'hogar', assignees: 'all', schedule: { kind: 'daily' }, effort: 2, needsApproval: false, active: true, createdAt: 1, source: 'parent',
});

describe('family document merge (§5.1)', () => {
  it('tasks: added on either side are kept; added on both: theirs', () => {
    const base = doc({ tasks: {} });
    const m = mergeDocs(base, doc({ tasks: { a: T('a'), c: T('c', 'mine') } }), doc({ tasks: { b: T('b'), c: T('c', 'theirs') } }));
    expect(Object.keys(m.tasks).sort()).toEqual(['a', 'b', 'c']);
    expect(m.tasks.c.title).toBe('theirs');
  });

  it('tasks: deleted on one side → deleted, even when the other side changed it', () => {
    const base = doc({ tasks: { a: T('a'), b: T('b') } });
    const m = mergeDocs(base, doc({ tasks: { b: T('b', 'changed') } }), doc({ tasks: { a: T('a', 'changed') } }));
    expect(m.tasks).toEqual({});
  });

  it('tasks: changed on one side → that side; on both → theirs', () => {
    const base = doc({ tasks: { a: T('a'), b: T('b'), c: T('c') } });
    const m = mergeDocs(base,
      doc({ tasks: { a: T('a', 'mine'), b: T('b'), c: T('c', 'mine') } }),
      doc({ tasks: { a: T('a'), b: T('b', 'theirs'), c: T('c', 'theirs') } }));
    expect([m.tasks.a.title, m.tasks.b.title, m.tasks.c.title]).toEqual(['mine', 'theirs', 'theirs']);
  });

  it('coupons follow the same rules', () => {
    const C = (id: string, price: number) => ({ id, title: id, icon: 'gift', price, active: true, weeklyLimit: 0 });
    const base = doc({ coupons: { a: C('a', 10), b: C('b', 10) } });
    const m = mergeDocs(base, doc({ coupons: { a: C('a', 20), b: C('b', 10), n: C('n', 5) } }), doc({ coupons: { a: C('a', 10) } }));
    expect(m.coupons).toEqual({ a: C('a', 20), n: C('n', 5) });
  });

  it('options field by field, pin, setupDone: changed only here → mine, otherwise theirs', () => {
    const base = doc();
    const mine = doc({ pin: '1111', options: { ...base.options, dailyPasses: 3, showGradeToChild: !base.options.showGradeToChild } });
    const theirs = doc({ setupDone: !base.setupDone, options: { ...base.options, dayStartHour: 5, showGradeToChild: !base.options.showGradeToChild } });
    const m = mergeDocs(base, mine, theirs);
    expect(m.pin).toBe('1111');
    expect(m.setupDone).toBe(!base.setupDone);
    expect(m.options.dailyPasses).toBe(3);
    expect(m.options.dayStartHour).toBe(5);
    expect(m.options.showGradeToChild).toBe(!base.options.showGradeToChild);
    const both = mergeDocs(base, doc({ pin: '1111' }), doc({ pin: '2222' }));
    expect(both.pin).toBe('2222');
    // who is who in the stories is one option: the last change wins whole
    const with_ = (storyFamily: unknown) => doc({ options: { ...base.options, storyFamily } as never });
    const cast = { a: { id: 'p_luna' }, fox: 'Nube' };
    expect(mergeDocs(base, with_(cast), doc()).options.storyFamily).toEqual(cast);
    expect(mergeDocs(with_(cast), with_({ bro: 'Rio' }), with_({ ...cast, boy: 'Mar' })).options.storyFamily).toEqual({ ...cast, boy: 'Mar' });
    expect('storyFamily' in mergeDocs(with_(cast), doc(), with_(cast)).options).toBe(false); // cleared here
    // no base yet: theirs
    expect(mergeDocs(null, doc({ pin: '1111' }), doc({ pin: '2222' })).pin).toBe('2222');
  });

  it('an empty PIN never replaces a set PIN, whatever changed where (no device can take the PIN away from the family)', () => {
    const set = doc({ pin: '1357' });
    const empty = doc({ pin: null });
    // theirs cleared it (an old device, a tampered upload): ours stays
    expect(mergeDocs(set, set, empty).pin).toBe('1357');
    // we cleared it (a device that never had one, a restored backup): theirs stays
    expect(mergeDocs(set, empty, set).pin).toBe('1357');
    // no base (joining): the set one
    expect(mergeDocs(null, set, empty).pin).toBe('1357');
    expect(mergeDocs(null, empty, set).pin).toBe('1357');
    // a new PIN on one side still wins, an empty one on both stays empty
    expect(mergeDocs(set, doc({ pin: '2468' }), set).pin).toBe('2468');
    expect(mergeDocs(set, empty, doc({ pin: '2468' })).pin).toBe('2468');
    expect(mergeDocs(empty, empty, empty).pin).toBeNull();
    expect(mergeDocs(empty, set, empty).pin).toBe('1357');
  });

  it('team claims and the feed: union; order: theirs, then ours, minus deleted players', () => {
    const base = doc({ order: ['a', 'b'] });
    const m = mergeDocs(base,
      doc({ team: { claimed: { a: ['m1'], x: ['m1'] } }, feed: ['task:1'], order: ['a', 'b', 'c', 'x'] }),
      doc({ team: { claimed: { a: ['m2'] } }, feed: ['task:2'], order: ['b', 'a', 'd'] }),
      new Set(['x']));
    expect(m.team.claimed).toEqual({ a: ['m1', 'm2'] });
    expect(m.feed.sort()).toEqual(['task:1', 'task:2']);
    expect(m.order).toEqual(['b', 'a', 'd', 'c']);
  });

  it('a feed task the other side imported and then deleted is not brought back by a late import', () => {
    const base = doc({ feed: [] });
    const m = mergeDocs(base, doc({ tasks: { remote_x: T('remote_x') }, feed: ['task:x'] }), doc({ tasks: {}, feed: ['task:x'] }));
    expect(m.tasks).toEqual({});
  });
});

// ───────────── commands ─────────────

describe('commands (§6)', () => {
  it('parse: known bodies are made valid, everything else is null', () => {
    expect(parseCommandBody('{"t":"approve","quests":["q1","q1",3],"approve":true}')).toEqual({ t: 'approve', quests: ['q1'], approve: true });
    expect(parseCommandBody({ t: 'bonus', stars: 99 })).toEqual({ t: 'bonus', stars: CONFIG.parentBonus.maxStars });
    for (const bad of [null, '', '{', '[]', { t: 'nuke' }, { t: 'approve', quests: [] , approve: true }, { t: 'bonus', stars: 0 }, { t: 'letter', letter: {} },
      { t: 'coupon' }, { t: 'profile' }, { t: 'approve', quests: ['a'] }]) {
      expect(parseCommandBody(bad)).toBeNull();
    }
  });

  it('applyCommand: at most once, unknown and malformed bodies consumed, never throws', () => {
    const h = createHarness({ profiles: 1 });
    const pid = h.pid();
    const before = prof(h).wallet.stars;
    expect(h.run((s, ctx) => applyCommand(s, ctx, pid, 'c1', JSON.stringify({ t: 'bonus', stars: 2 })))).toBe(true);
    expect(h.run((s, ctx) => applyCommand(s, ctx, pid, 'c1', JSON.stringify({ t: 'bonus', stars: 2 })))).toBe(false);
    expect(prof(h).wallet.stars).toBe(before + 2);
    for (const [i, body] of ['junk', '{"t":"x"}', 42, null, '{"t":"approve","quests":["nope"],"approve":true}'].entries()) {
      expect(h.run((s, ctx) => applyCommand(s, ctx, pid, `bad${i}`, body))).toBe(true);
    }
    expect(prof(h).received).toEqual(['c1', 'bad0', 'bad1', 'bad2', 'bad3', 'bad4']);
    expect(h.run((s, ctx) => applyCommand(s, ctx, 'ghost', 'c9', '{}'))).toBe(false);
  });

  it('received and the outbox are capped; old outbox entries expire', () => {
    const h = createHarness({ profiles: 1 });
    const p = JSON.parse(JSON.stringify(prof(h)));
    for (let i = 0; i < CONFIG.cloud.receivedMax + 5; i++) addReceived(p, `c${i}`);
    expect(p.received).toHaveLength(CONFIG.cloud.receivedMax);
    expect(p.received[0]).toBe('c5');
    const day = 86_400_000;
    const now = 1000 * day;
    const box: CloudCommand[] = [];
    for (let i = 0; i < CONFIG.cloud.outboxMax + 10; i++) box.push({ id: `c${i}`, to: 'p', at: now - i, sent: false, body: { t: 'bonus', stars: 1 } });
    box.push({ id: 'old', to: 'p', at: now - (CONFIG.cloud.commandDays + 1) * day, sent: false, body: { t: 'bonus', stars: 1 } });
    const kept = pruneOutbox(box, now);
    expect(kept).toHaveLength(CONFIG.cloud.outboxMax);
    expect(kept.some(c => c.id === 'old')).toBe(false);
  });

  it('approving a copy: shown approved here silently, one command queued; a local player works as today', () => {
    const h = linked(2, 1);
    const [a, b] = h.save.order;
    task(h, 'Lavar platos', { needsApproval: true });
    const qa = life(h, 0)[0];
    const qb = life(h, 1)[0];
    h.run((s, ctx) => { completeLifeQuest(s, ctx, a, qa.id); completeLifeQuest(s, ctx, b, qb.id); });
    h.clearEvents();
    expect(h.run((s, ctx) => routeApproveQuest(s, ctx, b, qb.id, true)).ok).toBe(true);
    expect(life(h, 1)[0].status).toBe('done');
    expect(h.events.filter(e => (e as { profile?: string }).profile === b)).toEqual([]);
    expect(h.save.cloud!.outbox.map(c => [c.to, c.body])).toEqual([[b, { t: 'approve', quests: [qb.id], approve: true }]]);
    expect(h.run((s, ctx) => routeApproveQuest(s, ctx, a, qa.id, true)).ok).toBe(true);
    expect(h.eventsOf('quest_done').map(e => e.profile)).toEqual([a]);
    expect(h.save.cloud!.outbox).toHaveLength(1);
  });
});

// ───────────── pull on bad answers ─────────────

describe('malformed server answers', () => {
  it('never throw; a listing that cannot be read changes nothing', () => {
    const h = linked(2, 1);
    const before = JSON.stringify(h.save);
    const junk: unknown[] = [null, 42, 'x', [], {}, { doc: 1 }, { doc: { rev: -1 }, profiles: [], commands: [] }, { doc: { rev: 1 }, profiles: {}, commands: [] },
      { doc: { rev: 1 }, profiles: [], commands: null }];
    for (const j of junk) {
      expect(h.run((s, ctx) => cloudPull(s, ctx, j))).toEqual({ ok: false, error: 'invalid' });
    }
    expect(JSON.stringify(h.save)).toBe(before);
  });

  it('bad rows, bad data, bad documents and bad commands are skipped one by one', () => {
    const h = linked(2, 1);
    const [a, b] = h.save.order;
    const pB = JSON.stringify(h.save.profiles[b]);
    const r = h.run((s, ctx) => cloudPull(s, ctx, {
      now: 'soon',
      doc: { rev: 4, body: '{"v":1,' },
      profiles: [null, 7, { id: '__proto__', rev: 1 }, { id: 'p x', rev: 1 }, { id: b, rev: 2, device: 'd2', data: 'garbage' }, { id: 'new1', rev: 1, device: 'd3' },
        { id: b, rev: 9, deleted: true }],
      commands: [null, { id: 5 }, { id: 'cmd_1', to: a, body: 'nonsense' }, { id: 'cmd_2', to: '__proto__', body: '{}' }],
    }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.doc).toBe('invalid');
    expect(r.value.need).toEqual(['new1']);
    expect(r.value.applied).toBe(1); // the nonsense one, consumed
    expect(JSON.stringify(h.save.profiles[b])).toBe(pB); // garbage never replaced it
    expect(h.save.cloud!.docRev).toBe(0);
    expect(h.save.profiles[a].received).toEqual(['cmd_1']);
  });

  it('a newer version anywhere sets problem update and overwrites nothing', () => {
    const h = linked(2, 1);
    const [, b] = h.save.order;
    const pB = JSON.stringify(h.save.profiles[b]);
    const family = JSON.stringify(h.save.family);
    const newer = { v: SAVE_VERSION + 1 };
    const r = h.run((s, ctx) => cloudPull(s, ctx, {
      now: h.now, doc: { rev: 3, body: JSON.stringify(newer) },
      profiles: [{ id: b, rev: 5, at: 1, device: 'd2', deleted: false, data: packText(JSON.stringify({ v: SAVE_VERSION + 1, profile: {} })) }],
      commands: [],
    }));
    expect(r.ok && r.value.problem).toBe('update');
    expect(h.save.cloud!.problem).toBe('update');
    expect(JSON.stringify(h.save.profiles[b])).toBe(pB);
    expect(JSON.stringify(h.save.family)).toBe(family);
    expect(h.save.cloud!.docRev).toBe(0);
    expect(sel.cloudDocPush(h.save)).toBeNull(); // never overwrite the newer document
    // the next readable listing clears it
    h.run((s, ctx) => cloudPull(s, ctx, { now: h.now, doc: { rev: 0 }, profiles: [], commands: [] }));
    expect(h.save.cloud!.problem).toBeNull();
  });

  it('selectors never throw on junk listings', () => {
    const h = linked(2, 1);
    for (const j of [null, 1, {}, { profiles: 'x' }, { doc: { rev: 0 }, profiles: [{ id: 3 }], commands: [] }]) {
      expect(sel.cloudNeeds(h.save, j)).toEqual([]);
      expect(sel.cloudAcks(h.save, j)).toEqual([]);
    }
  });
});

describe('unlink', () => {
  it('copies go, local players stay; parked progress must be decided first', () => {
    const h = linked(3, 2);
    const [a, b, c] = h.save.order;
    h.run(s => { s.cloud!.parked[a] = { at: h.now, data: packPlayer(s.profiles[a]) }; });
    expect(h.run((s, ctx) => cloudUnlink(s, ctx))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => cloudUnlink(s, ctx, { discardParked: true })).ok).toBe(true);
    expect(h.save.cloud).toBeUndefined();
    expect(h.save.order).toEqual([a, b]);
    expect(h.save.profiles[c]).toBeUndefined();
    expect(h.run((s, ctx) => cloudUnlink(s, ctx))).toEqual({ ok: false, error: 'not_found' });
  });
});

describe('players whose data has not arrived yet', () => {
  it('keep their place in the shared roster order until it does', () => {
    const h = linked(1, 1);
    const [a] = h.save.order;
    const theirs = { ...docOfFamily(h.save.family, ['zz1', a]) };
    const body = packDocText(theirs);
    const r = h.run((s, ctx) => cloudPull(s, ctx, {
      now: h.now, doc: { rev: 1, body }, profiles: [{ id: 'zz1', rev: 1, at: h.now, device: 'd2', deleted: false }], commands: [],
    }));
    expect(r.ok && r.value.need).toEqual(['zz1']);
    expect(h.save.cloud!.pending).toEqual(['zz1']);
    expect(h.save.order).toEqual([a]);
    expect(sel.cloudDocPush(h.save)).toBeNull(); // our document is still theirs: zz1 keeps its place
    // the data arrives
    const other = createHarness({ profiles: 1 });
    const data = packPlayer({ ...prof(other), id: 'zz1', name: 'Zoe' });
    const r2 = h.run((s, ctx) => cloudPull(s, ctx, {
      now: h.now, doc: { rev: 1 }, profiles: [{ id: 'zz1', rev: 1, at: h.now, device: 'd2', deleted: false, data }], commands: [],
    }));
    expect(r2.ok && r2.value.refreshed).toEqual(['zz1']);
    expect(h.save.order).toEqual(['zz1', a]);
    expect(h.save.cloud!.pending).toBeUndefined();
    expect(isCopy(h.save, 'zz1')).toBe(true);
    expect(sel.cloudDocPush(h.save)).toBeNull();
  });
});

describe('routed parent actions', () => {
  it('approveAll: local players as today, one message per copy', () => {
    const h = linked(3, 1);
    const [a, b, c] = h.save.order;
    task(h, 'Uno', { needsApproval: true });
    task(h, 'Dos', { needsApproval: true });
    h.run((s, ctx) => { for (const pid of [a, b, c]) for (const q of life(h, s.order.indexOf(pid))) completeLifeQuest(s, ctx, pid, q.id); });
    h.clearEvents();
    expect(h.run((s, ctx) => routeApproveAll(s, ctx))).toBe(6);
    expect(h.eventsOf('quest_done').every(e => e.profile === a)).toBe(true);
    const out = h.save.cloud!.outbox;
    expect(out.map(x => x.to).sort()).toEqual([b, c].sort());
    expect(out.every(x => x.body.t === 'approve' && x.body.quests.length === 2)).toBe(true);
    expect(sel.approvals(h.save)).toEqual([]);
  });

  it('a profile edit on a copy is shown here and applied on the owner device', () => {
    const h = linked(2, 1);
    const [, b] = h.save.order;
    h.run((s, ctx) => routeRenameProfile(s, ctx, b, 'Bea'));
    h.run((s, ctx) => routeRelookProfile(s, ctx, b, { ...AVATAR, species: 'panda' }));
    expect(prof(h, 1).name).toBe('Bea');
    const owner = createHarness({ profiles: 1 });
    const pid = owner.pid();
    for (const c of h.save.cloud!.outbox) owner.run((s, ctx) => applyCommand(s, ctx, pid, c.id, JSON.stringify(c.body)));
    expect(prof(owner).name).toBe('Bea');
    expect(prof(owner).avatar.species).toBe('panda');
  });
});
