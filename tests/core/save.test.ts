import { describe, expect, it } from 'vitest';
import { migrate } from '../../src/core/save/migrations';
import { exportCode, importCode, loadSave, writeSave, type StorageLike } from '../../src/core/save/persist';
import { newSave } from '../../src/core/save/defaults';
import { packText, unpackText } from '../../src/core/util/codec';
import { CONFIG } from '../../src/core/config';
import { SAVE_VERSION, type SaveFile } from '../../src/core/types';
import { addRoutine } from '../../src/core/family';
import { completeLifeQuest } from '../../src/core/quests';
import { createHarness, prof } from './fixtures';

const NOW = 1_800_000_000_000;

class MemStorage implements StorageLike {
  map = new Map<string, string>();
  quota = Infinity;
  failGet = false;
  getItem(k: string) { if (this.failGet) throw new Error('denied'); return this.map.has(k) ? this.map.get(k)! : null; }
  setItem(k: string, v: string) {
    let size = v.length;
    for (const [key, val] of this.map) if (key !== k) size += val.length;
    if (size > this.quota) throw new Error('QuotaExceededError');
    this.map.set(k, v);
  }
  removeItem(k: string) { this.map.delete(k); }
}

function playedSave(): SaveFile {
  const h = createHarness({ profiles: 2 });
  h.run((s, ctx) => addRoutine(s, ctx, 'vacaciones'));
  const q = prof(h).day.quests.find(x => x.kind === 'life')!;
  h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(), q.id));
  return JSON.parse(JSON.stringify(h.save)) as SaveFile;
}

describe('migrate', () => {
  it('returns a valid current save unchanged in content', () => {
    const s = playedSave();
    const m = migrate(JSON.parse(JSON.stringify(s)), NOW);
    expect(m).toEqual(s);
  });

  it('rejects things that are not saves, never throws', () => {
    for (const bad of [null, undefined, 42, 'not json', '[]', [], { hello: 'world' }, '{"a":', Symbol.for('x') as unknown]) {
      expect(() => migrate(bad, NOW)).not.toThrow();
      expect(migrate(bad, NOW)).toBeNull();
    }
  });

  it('fills a partial save with defaults', () => {
    const m = migrate({ v: 1, profiles: { p1: { name: 'Ana', wallet: { pearls: 120 } } } }, NOW)!;
    expect(m.v).toBe(SAVE_VERSION);
    expect(m.order).toEqual(['p1']);
    expect(m.activeProfile).toBe('p1');
    expect(m.family.options).toEqual(CONFIG.familyOptions);
    const p = m.profiles.p1;
    expect(p.id).toBe('p1');
    expect(p.wallet).toEqual({ pearls: 120, stars: 0 });
    expect(p.level).toBe(1);
    expect(p.streak.freezes).toBe(1);
    expect(p.islands.unlocked).toEqual(['shimu']);
    expect(p.day.day).toBe('');
    expect(p.stage).toBe('peque');
    expect(p.world.room).toEqual({ size: CONFIG.room.sizes[0], wall: null, floor: null, placed: [] });
    expect(m.settings).toEqual(CONFIG.settings);
  });

  it('repairs corrupt fields without losing readable progress', () => {
    const s = playedSave();
    const raw = JSON.parse(JSON.stringify(s));
    const pid = s.order[0];
    const p = raw.profiles[pid];
    const before = { pearls: p.wallet.pearls, stars: p.wallet.stars, inv: { ...p.inventory } };
    p.wallet.pearls = String(p.wallet.pearls); // wrong type → 0? no: never below… but unreadable
    p.wallet.stars = -4;
    p.inventory.bad = -3;
    p.inventory.half = 2.7;
    p.boxes.push({ id: 'b', tier: 'giant' }, 'junk');
    p.day.quests.push({ id: 'x', kind: 'life', status: 'weird' }, null);
    p.history['not-a-day'] = { stars: 1 };
    p.friends.tula = { points: 'lots' };
    p.mailbox.push({ id: 'l1', gift: { pearls: 5 } });
    raw.order = [pid, pid, 'ghost', 7];
    raw.family.tasks.broken = { title: '' };
    raw.family.options.dailyPasses = 99;
    raw.family.pin = 1234;
    const m = migrate(raw, NOW)!;
    const q = m.profiles[pid];
    expect(q.wallet).toEqual({ pearls: 0, stars: 0 });
    expect(q.inventory.bad).toBeUndefined();
    expect(q.inventory.half).toBe(2);
    for (const [k, v] of Object.entries(before.inv)) expect(q.inventory[k]).toBe(v);
    expect(q.boxes.every(b => ['small', 'medium', 'big'].includes(b.tier))).toBe(true);
    expect(q.day.quests.every(x => x && x.id !== 'x')).toBe(true);
    expect(q.day.quests.length).toBe(s.profiles[pid].day.quests.length);
    expect(q.history['not-a-day']).toBeUndefined();
    expect(q.friends.tula.points).toBe(0);
    expect(q.mailbox.at(-1)).toMatchObject({ id: 'l1', gift: { pearls: 5 }, claimed: false, read: false });
    expect(m.order).toEqual(s.order);
    expect(m.family.tasks.broken).toBeUndefined();
    expect(m.family.options.dailyPasses).toBe(3);
    expect(m.family.pin).toBeNull();
    expect(before.stars).toBeGreaterThan(0);
  });

  it('keeps unknown fields from a newer version (forward compatible)', () => {
    const s = playedSave();
    const raw = JSON.parse(JSON.stringify(s));
    raw.v = SAVE_VERSION + 3;
    raw.futureThing = { a: 1 };
    raw.profiles[s.order[0]].pets = ['gato'];
    const m = migrate(raw, NOW)! as SaveFile & { futureThing?: unknown };
    expect(m.futureThing).toEqual({ a: 1 });
    expect((m.profiles[s.order[0]] as unknown as { pets: string[] }).pets).toEqual(['gato']);
  });

  it('upgrades an unversioned (v0) save', () => {
    const m = migrate({ profiles: {}, family: { pin: '9999' } }, NOW)!;
    expect(m.v).toBe(SAVE_VERSION);
    expect(m.family.pin).toBe('9999');
  });

  it('a stored level is never lowered; missing level comes from XP', () => {
    expect(migrate({ v: 1, profiles: { a: { xp: 130 } } }, NOW)!.profiles.a.level).toBe(3);
    expect(migrate({ v: 1, profiles: { a: { xp: 0, level: 7 } } }, NOW)!.profiles.a.level).toBe(7);
  });
});

/** A version-1 save as the game wrote it before play styles, room sizes and Mis metas existed. */
function v1Save(): Record<string, any> {
  const s = JSON.parse(JSON.stringify(playedSave()));
  s.v = 1;
  delete s.family.options.selfTasksNeedApproval;
  for (const p of Object.values<any>(s.profiles)) {
    delete p.stage;
    delete p.world.room.size;
  }
  return s;
}

describe('migrate v1 → v2', () => {
  it('loads a version-1 save with progress: nothing is lost and the new fields are there', () => {
    const old = v1Save();
    const pid = old.order[0];
    old.profiles[pid].world.room.placed = [{ uid: 'f1', item: 'bed_x', x: 1, z: 2, rot: 1 }];
    old.profiles[pid].world.room.wall = 'wp_x';
    const m = migrate(JSON.parse(JSON.stringify(old)), NOW)!;
    expect(m.v).toBe(SAVE_VERSION);
    expect(m.family.options.selfTasksNeedApproval).toBe(true);
    for (const id of m.order) {
      const before = old.profiles[id];
      const after = m.profiles[id];
      expect(after.stage).toBe('peque');
      expect(after.world.room.size).toBe(CONFIG.room.sizes[0]);
      expect(after.wallet).toEqual(before.wallet);
      expect(after.xp).toBe(before.xp);
      expect(after.level).toBe(before.level);
      expect(after.inventory).toEqual(before.inventory);
      expect(after.boxes).toEqual(before.boxes);
      expect(after.streak).toEqual(before.streak);
      expect(after.history).toEqual(before.history);
      expect(after.day).toEqual(before.day);
      expect(after.mailbox).toEqual(before.mailbox);
    }
    expect(m.profiles[pid].world.room).toEqual({ size: 8, wall: 'wp_x', floor: null, placed: [{ uid: 'f1', item: 'bed_x', x: 1, z: 2, rot: 1 }] });
    expect(m.family.tasks).toEqual(old.family.tasks);
    expect(m.order).toEqual(old.order);
    // a migrated save migrates to itself
    expect(migrate(JSON.parse(JSON.stringify(m)), NOW)).toEqual(m);
  });

  it('keeps a version-1 option the parent had already set', () => {
    const old = v1Save();
    old.family.options.selfTasksNeedApproval = false;
    expect(migrate(old, NOW)!.family.options.selfTasksNeedApproval).toBe(false);
  });

  it('normalizes play style, room size and placed pieces', () => {
    const s = JSON.parse(JSON.stringify(playedSave()));
    const [a, b] = s.order;
    s.profiles[a].stage = 'grande';
    s.profiles[b].stage = 'adulto';
    s.profiles[a].world.room = {
      size: 12, wall: 7, floor: 'fl_x',
      placed: [
        { uid: 'w1', item: 'frame', x: 2, z: 0, rot: 0, wall: 1 },
        { uid: 'w2', item: 'frame', x: 3.4, z: 1.6, rot: 9, wall: 2 },
        { uid: 'w1', item: 'dupe', x: 0, z: 0, rot: 0 },
        { item: 'no_uid', x: 0, z: 0, rot: 0 },
        'junk',
      ],
    };
    s.profiles[b].world.room = { size: 11, wall: null, floor: null, placed: [] };
    const m = migrate(s, NOW)!;
    expect(m.profiles[a].stage).toBe('grande');
    expect(m.profiles[b].stage).toBe('peque');
    expect(m.profiles[a].world.room).toEqual({
      size: 12, wall: null, floor: 'fl_x',
      placed: [{ uid: 'w1', item: 'frame', x: 2, z: 0, rot: 0, wall: 1 }, { uid: 'w2', item: 'frame', x: 3, z: 2, rot: 0 }],
    });
    // an unknown size is never made smaller than a size the game knows below it
    expect(m.profiles[b].world.room.size).toBe(10);
    const sizeOf = (room: unknown, v = 2) => migrate({ v, profiles: { p: { world: { room } } } }, NOW)!.profiles.p.world.room.size;
    expect(sizeOf({ size: 'big' })).toBe(8);
    expect(sizeOf({ size: 3 })).toBe(8);
    expect(sizeOf({ size: 99 })).toBe(12);
    expect(sizeOf({})).toBe(8);
    // a missing or broken size grows to reach the pieces already standing there
    expect(sizeOf({ placed: [{ uid: 'u', item: 'i', x: 9, z: 0, rot: 0 }] })).toBe(10);
    expect(sizeOf({ size: 'x', placed: [{ uid: 'u', item: 'i', x: 0, z: 11, rot: 0 }] })).toBe(12);
    // a version-1 room (nothing could be placed yet) starts at the starting size
    expect(sizeOf({ wall: null }, 1)).toBe(8);
    // a listed size is kept as it is
    expect(sizeOf({ size: 10 })).toBe(10);
  });

  it("accepts the players' own goals and drops the ones whose player is gone", () => {
    const s = JSON.parse(JSON.stringify(playedSave()));
    const [a] = s.order;
    const base = { icon: 'star', category: 'otro', schedule: { kind: 'daily' }, effort: 2, needsApproval: true, active: true, createdAt: 1 };
    s.family.tasks.m1 = { ...base, id: 'm1', title: 'Leer un capítulo', assignees: [a], source: 'self' };
    s.family.tasks.m2 = { ...base, id: 'm2', title: 'De alguien que ya no está', assignees: ['ghost'], source: 'self' };
    s.family.tasks.m3 = { ...base, id: 'm3', title: 'De papás', assignees: ['ghost'], source: 'parent' };
    const m = migrate(s, NOW)!;
    expect(m.family.tasks.m1).toMatchObject({ source: 'self', assignees: [a] });
    expect(m.family.tasks.m2).toBeUndefined();
    expect(m.family.tasks.m3).toMatchObject({ source: 'parent', assignees: 'all' });
  });
});

describe('persist', () => {
  it('new → write → load round trip', () => {
    const st = new MemStorage();
    const first = loadSave(st, NOW);
    expect(first.status).toBe('new');
    expect(writeSave(st, first.save, NOW)).toBe(true);
    const again = loadSave(st, NOW + 1);
    expect(again.status).toBe('loaded');
    expect(again.save).toEqual(first.save);
  });

  it('corrupt main → backup is used and the corrupt value kept aside', () => {
    const st = new MemStorage();
    const s = playedSave();
    writeSave(st, s, NOW); // no previous main: no backup yet
    writeSave(st, { ...s, updatedAt: NOW + 1 }, NOW + CONFIG.persist.backupEveryMs); // rotates the first into backup
    expect(st.map.get(CONFIG.persist.backupKey)).toBeDefined();
    st.map.set(CONFIG.persist.mainKey, '{"v":1,"profiles":');
    const r = loadSave(st, NOW + 10);
    expect(r.status).toBe('recovered');
    expect(r.save.order).toEqual(s.order);
    expect(st.map.get(CONFIG.persist.corruptKey)).toBe('{"v":1,"profiles":');
  });

  it('backup rotates at most every few minutes', () => {
    const st = new MemStorage();
    const s = newSave(NOW, 'd');
    writeSave(st, s, NOW);
    writeSave(st, { ...s, updatedAt: 1 }, NOW + 60_000);
    expect(st.map.get(CONFIG.persist.backupKey)).toBeUndefined();
    writeSave(st, { ...s, updatedAt: 2 }, NOW + CONFIG.persist.backupEveryMs);
    expect(JSON.parse(st.map.get(CONFIG.persist.backupKey)!).updatedAt).toBe(1);
    writeSave(st, { ...s, updatedAt: 3 }, NOW + CONFIG.persist.backupEveryMs + 1000);
    expect(JSON.parse(st.map.get(CONFIG.persist.backupKey)!).updatedAt).toBe(1);
  });

  it('storage that throws → memory mode; quota errors survive by dropping the backup', () => {
    const st = new MemStorage();
    st.failGet = true;
    expect(loadSave(st, NOW).status).toBe('memory');
    expect(loadSave(null, NOW).status).toBe('memory');
    const q = new MemStorage();
    const s = playedSave();
    const size = JSON.stringify(s).length;
    q.map.set(CONFIG.persist.backupKey, 'x'.repeat(size));
    q.quota = size * 1.5;
    expect(writeSave(q, s, NOW)).toBe(true);
    expect(q.map.get(CONFIG.persist.backupKey)).toBeUndefined();
    q.quota = 10;
    expect(writeSave(q, s, NOW)).toBe(false);
    expect(writeSave(null, s, NOW)).toBe(false);
  });
});

describe('backup codes', () => {
  it('round trip with accents, ñ and emoji; compact', () => {
    const s = playedSave();
    s.profiles[s.order[0]].name = 'Peña 🌟';
    const code = exportCode(s);
    expect(code.startsWith('SHIMU1.')).toBe(true);
    expect(code.length).toBeLessThan(JSON.stringify(s).length * 0.7); // ~0.5 on a 3-week save
    const back = importCode(code, NOW);
    expect(back.ok && back.value).toEqual(s);
    // line breaks and spaces from copy/paste are fine
    const wrapped = code.replace(/(.{60})/g, '$1\n  ');
    expect(importCode(wrapped, NOW).ok).toBe(true);
  });

  it('round trip keeps play style, room size, wall pieces, the family option and own goals', () => {
    const s = playedSave();
    const [a, b] = s.order;
    s.profiles[a].stage = 'grande';
    s.profiles[a].world.room = { size: 10, wall: 'wp', floor: null, placed: [{ uid: 'u1', item: 'frame', x: 2, z: 0, rot: 0, wall: 1 }] };
    s.profiles[a].world.flags.readAloud = true;
    s.family.options.selfTasksNeedApproval = false;
    s.family.tasks.m1 = {
      id: 'm1', title: 'Practicar guitarra', icon: 'piano', category: 'creatividad', assignees: [a], schedule: { kind: 'daily' },
      effort: 2, needsApproval: false, active: true, createdAt: 5, source: 'self',
    };
    const back = importCode(exportCode(s), NOW);
    expect(back.ok && back.value).toEqual(s);
    if (!back.ok) return;
    expect(back.value.profiles[a]).toMatchObject({ stage: 'grande', world: { room: { size: 10 }, flags: { readAloud: true } } });
    expect(back.value.profiles[b].stage).toBe('peque');
  });

  it('rejects garbage and tampered codes with an error, never throws', () => {
    const code = exportCode(playedSave());
    const tampered = code.slice(0, 20) + (code[20] === 'A' ? 'B' : 'A') + code.slice(21);
    for (const bad of ['', 'hola', 'SHIMU1..', 'SHIMU1.abc.def', tampered, code.slice(0, -3), 'SHIMU2' + code.slice(6), null as unknown as string]) {
      expect(() => importCode(bad, NOW)).not.toThrow();
      expect(importCode(bad, NOW)).toEqual({ ok: false, error: 'invalid' });
    }
  });

  it('codec handles edge strings', () => {
    for (const t of ['', 'a', 'aaaaaaaaaaaaaaaaaaaaaaaa', 'ñandú', '😀😀😀', 'x'.repeat(5000)]) expect(unpackText(packText(t))).toBe(t);
    expect(unpackText('!!!')).toBeNull();
  });
});
