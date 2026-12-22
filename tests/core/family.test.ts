import { describe, expect, it } from 'vitest';
import {
  addRoutine, addTask, applyRemoteFeed, approveAll, bonusStarsLeft, checkPin, createProfile, deleteProfile,
  grantBonusStars, pendingApprovals, pinChallenge, relookProfile, renameProfile, resetPin, seedCoupons,
  sendParentLetter, setOptions, setPin, updateSettings, completeSetup,
} from '../../src/core/family';
import { completeLifeQuest } from '../../src/core/quests';
import { CONFIG } from '../../src/core/config';
import { migrate } from '../../src/core/save/migrations';
import type { LifeQuest, RemoteFeed } from '../../src/core/types';
import { AVATAR, createHarness, prof } from './fixtures';

describe('PIN', () => {
  it('only 4 digits; check; reset by solving the multiplication', () => {
    const h = createHarness({ profiles: 1 });
    expect(checkPin(h.save, '')).toBe(false);
    expect(h.run((s, ctx) => setPin(s, ctx, '12a4'))).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => setPin(s, ctx, '12345'))).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => setPin(s, ctx, '0420')).ok).toBe(true);
    expect(checkPin(h.save, '0420')).toBe(true);
    expect(checkPin(h.save, '0421')).toBe(false);
    const ch = pinChallenge(h.ctx());
    expect(ch.a).toBeGreaterThanOrEqual(10); expect(ch.a).toBeLessThanOrEqual(99);
    expect(h.run((s, ctx) => resetPin(s, ctx, ch, ch.a * ch.b + 1))).toEqual({ ok: false, error: 'wrong_pin' });
    expect(h.save.family.pin).toBe('0420');
    expect(h.run((s, ctx) => resetPin(s, ctx, { a: 3, b: 4 }, 12))).toEqual({ ok: false, error: 'invalid' });
    // the right answer alone changes nothing; with a new PIN it replaces the old one in one step
    expect(h.run((s, ctx) => resetPin(s, ctx, ch, ch.a * ch.b)).ok).toBe(true);
    expect(h.save.family.pin).toBe('0420');
    expect(h.run((s, ctx) => resetPin(s, ctx, ch, ch.a * ch.b, '12x4'))).toEqual({ ok: false, error: 'invalid' });
    expect(h.save.family.pin).toBe('0420');
    expect(h.run((s, ctx) => resetPin(s, ctx, ch, ch.a * ch.b + 1, '8642'))).toEqual({ ok: false, error: 'wrong_pin' });
    expect(h.save.family.pin).toBe('0420');
    expect(h.run((s, ctx) => resetPin(s, ctx, ch, ch.a * ch.b, '8642')).ok).toBe(true);
    expect(h.save.family.pin).toBe('8642');
  });
});

describe('tasks and routines', () => {
  it('invalid input is refused; approval default applies', () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => addTask(s, ctx, { title: '   ' }))).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => addTask(s, ctx, { title: 'x', schedule: { kind: 'once', day: '2026-02-30' } }))).toEqual({ ok: false, error: 'invalid' });
    h.run((s, ctx) => setOptions(s, ctx, { approvalDefault: true }));
    const t = h.run((s, ctx) => addTask(s, ctx, { title: 'Barrer', effort: 7 as never, assignees: ['ghost'] }));
    expect(t.ok && t.value).toMatchObject({ needsApproval: true, effort: 1, assignees: 'all', category: 'otro', source: 'parent' });
  });

  it('adding the starter routine twice does not duplicate (two different tooth-brushing times stay)', () => {
    const h = createHarness({ profiles: 2 });
    expect(h.run((s, ctx) => addRoutine(s, ctx, 'vacaciones'))).toEqual({ ok: true, value: 6 });
    expect(h.run((s, ctx) => addRoutine(s, ctx, 'vacaciones'))).toEqual({ ok: true, value: 0 });
    expect(Object.keys(h.save.family.tasks)).toHaveLength(6);
    const titles = prof(h, 1).day.quests.filter(q => q.kind === 'life').map(q => q.title);
    expect(titles).toEqual(['Tender la cama', 'Lavarme los dientes', 'Leer 20 minutos', 'Recoger mi cuarto', 'Ayudar a poner la mesa', 'Lavarme los dientes']);
    expect(h.run((s, ctx) => addRoutine(s, ctx, 'nope'))).toEqual({ ok: false, error: 'not_found' });
  });
});

describe('options and settings', () => {
  it('clamps to the allowed ranges', () => {
    const h = createHarness({ profiles: 1 });
    const r = h.run((s, ctx) => setOptions(s, ctx, { dailyPasses: 9, dayStartHour: 12, maxStudyQuestsPerDay: -2, quietHours: { enabled: true, from: '25:00', to: '06:30' } }));
    expect(r.ok && r.value).toMatchObject({ dailyPasses: 3, dayStartHour: 6, maxStudyQuestsPerDay: 0, quietHours: { enabled: true, from: '21:00', to: '06:30' } });
    expect(r.ok && r.value.selfTasksNeedApproval).toBe(true);
    const o = h.run((s, ctx) => setOptions(s, ctx, { selfTasksNeedApproval: 'no' as never }));
    expect(o.ok && o.value.selfTasksNeedApproval).toBe(true);
    const off = h.run((s, ctx) => setOptions(s, ctx, { selfTasksNeedApproval: false }));
    expect(off.ok && off.value.selfTasksNeedApproval).toBe(false);
    const st = h.run(s => updateSettings(s, { sfxVolume: 4, voiceRate: 0.1, quality: 'ultra' as never }));
    expect(st).toMatchObject({ sfxVolume: 1, voiceRate: 0.7, quality: 'auto' });
  });

  it('who is who in the stories is stored clean, whole, and cleaned the same on load', () => {
    const h = createHarness({ profiles: 1 });
    const set = (storyFamily: unknown) => {
      const r = h.run((s, ctx) => setOptions(s, ctx, { storyFamily } as never));
      if (!r.ok) throw new Error(r.error);
      return r.value.storyFamily;
    };
    const dirty = {
      a: { id: h.pid() }, b: { id: 'p_far', name: 'Sol' }, c: { name: '  Mar\u202E \n  Azul ' }, bro: ' Rio\u0007 ', pa: '   ', ma: 7,
      fox: 'Nube de la mañana muy azul', boy: 'x'.repeat(40), other: 'no',
    };
    const clean = { a: { id: h.pid() }, b: { id: 'p_far' }, c: { name: 'Mar Azul' }, bro: 'Rio', fox: 'Nube de la mañana', boy: 'x'.repeat(CONFIG.limits.storyNameMax) };
    expect(set(dirty)).toEqual(clean);
    expect(set('broken')).toEqual(clean); // as the other options: what cannot be read changes nothing
    const load = (storyFamily: unknown) => {
      const raw = JSON.parse(JSON.stringify(h.save));
      raw.family.options.storyFamily = storyFamily;
      return migrate(raw, h.now)!.family.options;
    };
    expect(load(dirty).storyFamily).toEqual(clean);
    for (const nobody of [{}, { a: {}, b: { name: ' ' }, c: 'Luna', pa: '' }, 'broken', null]) expect('storyFamily' in load(nobody)).toBe(false);
    expect(set({ pa: 'Rio' })).toEqual({ pa: 'Rio' });
    for (const nobody of [undefined, null, {}]) { set({ pa: 'Rio' }); set(nobody); expect('storyFamily' in h.save.family.options).toBe(false); }
  });
});

describe('Premios seeding', () => {
  it('seeds suggested Premios inactive during setup only', () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => seedCoupons(s, ctx))).toBe(2);
    expect(Object.values(h.save.family.coupons).every(c => !c.active && c.weeklyLimit === 2)).toBe(true);
    expect(h.run((s, ctx) => seedCoupons(s, ctx))).toBe(0);
    h.run(s => { s.family.coupons = {}; completeSetup(s); });
    expect(h.run((s, ctx) => seedCoupons(s, ctx))).toBe(0);
  });
});

describe('parent letters and bonus stars', () => {
  it('letter gifts are capped at 100 pearls and one Cajita; "all" reaches every profile', () => {
    const h = createHarness({ profiles: 2 });
    const r = h.run((s, ctx) => sendParentLetter(s, ctx, 'all', { title: '¡Bravo!', body: 'Estamos orgullosos', pearls: 5000, box: true, from: 'Mamá' }));
    expect(r.ok && r.value).toHaveLength(2);
    expect(prof(h, 1).mailbox.at(-1)?.gift).toEqual({ pearls: 100, boxes: ['small'] });
    expect(h.run((s, ctx) => sendParentLetter(s, ctx, 'ghost', { title: 'x', body: 'y' }))).toEqual({ ok: false, error: 'not_found' });
    expect(h.run((s, ctx) => sendParentLetter(s, ctx, h.pid(), { title: '', body: 'y' }))).toEqual({ ok: false, error: 'invalid' });
  });

  it('bonus stars: 1–5 per grant, at most 10 per profile per day, 5 XP each', () => {
    const h = createHarness({ profiles: 2 });
    const w0 = prof(h).wallet.stars, xp0 = prof(h).xp;
    expect(h.run((s, ctx) => grantBonusStars(s, ctx, h.pid(), 0))).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => grantBonusStars(s, ctx, h.pid(), 9, 'Ayudaste mucho'))).toEqual({ ok: true, value: 5 });
    expect(h.run((s, ctx) => grantBonusStars(s, ctx, h.pid(), 4))).toEqual({ ok: true, value: 4 });
    expect(h.run((s, ctx) => grantBonusStars(s, ctx, h.pid(), 4))).toEqual({ ok: true, value: 1 });
    expect(h.run((s, ctx) => grantBonusStars(s, ctx, h.pid(), 1))).toEqual({ ok: false, error: 'limit_reached' });
    expect(prof(h).wallet.stars).toBe(w0 + 10);
    expect(prof(h).xp).toBe(xp0 + 50);
    expect(h.run((s, ctx) => bonusStarsLeft(s, ctx, h.pid(1)))).toBe(10);
    h.advanceDays(1);
    expect(h.run((s, ctx) => bonusStarsLeft(s, ctx, h.pid()))).toBe(CONFIG.parentBonus.maxPerDay);
  });
});

describe('approvals across profiles', () => {
  it('lists pending oldest first and approves all', () => {
    const h = createHarness({ profiles: 2 });
    h.run((s, ctx) => addTask(s, ctx, { title: 'Cuarto', needsApproval: true }));
    for (const i of [0, 1]) {
      const q = prof(h, i).day.quests.find((x): x is LifeQuest => x.kind === 'life')!;
      h.run((s, ctx) => completeLifeQuest(s, ctx, h.pid(i), q.id));
    }
    expect(pendingApprovals(h.save).map(a => a.profileId)).toEqual([h.pid(0), h.pid(1)]);
    const p0 = [prof(h, 0).wallet.pearls, prof(h, 1).wallet.pearls];
    expect(h.run((s, ctx) => approveAll(s, ctx))).toBe(2);
    expect(pendingApprovals(h.save)).toEqual([]);
    expect([prof(h, 0).wallet.pearls, prof(h, 1).wallet.pearls]).toEqual([p0[0] + 8, p0[1] + 8]);
  });
});

describe('profiles', () => {
  it('create gives starter pearls, welcome Cajita, starter outfit worn, home island; builds the day', () => {
    const h = createHarness();
    const r = h.run((s, ctx) => createProfile(s, ctx, { name: '  Sol  ', avatar: AVATAR }));
    if (!r.ok) throw new Error(r.error);
    const p = h.save.profiles[r.value];
    expect(p.name).toBe('Sol');
    expect(p.wallet).toEqual({ pearls: 30, stars: 0 });
    expect(p.boxes.map(b => [b.tier, b.source])).toEqual([['small', 'welcome']]);
    expect(p.outfit).toEqual({ body: 'st_shirt', feet: 'st_shoes', head: 'st_cap' });
    expect(p.islands.unlocked).toEqual(['shimu']);
    expect(p.day.day).toBe(h.ctx().day);
    expect(h.save.activeProfile).toBe(r.value);
    expect(h.run((s, ctx) => createProfile(s, ctx, { name: '', avatar: AVATAR }))).toEqual({ ok: false, error: 'invalid' });
  });

  it('rename, relook (bad colours ignored), delete cleans references', () => {
    const h = createHarness({ profiles: 2 });
    const [a, b] = [h.pid(0), h.pid(1)];
    h.run((s, ctx) => addTask(s, ctx, { title: 'Solo B', assignees: [b] }));
    expect(h.run((s, ctx) => renameProfile(s, ctx, a, 'Luna')).ok).toBe(true);
    h.run((s, ctx) => relookProfile(s, ctx, a, { ...AVATAR, fur: 'red', species: 'dragon' as never }));
    expect(prof(h, 0).avatar).toMatchObject({ fur: AVATAR.fur, species: AVATAR.species });
    h.run(s => { s.family.team.claimed[b] = ['team20']; s.activeProfile = b; });
    expect(h.run((s, ctx) => deleteProfile(s, ctx, b)).ok).toBe(true);
    expect(h.save.order).toEqual([a]);
    expect(h.save.activeProfile).toBe(a);
    expect(h.save.family.team.claimed[b]).toBeUndefined();
    expect(Object.values(h.save.family.tasks)[0]).toMatchObject({ active: false });
  });

  it('profile limit', () => {
    const h = createHarness({ profiles: CONFIG.limits.maxProfiles });
    expect(h.run((s, ctx) => createProfile(s, ctx, { name: 'Extra', avatar: AVATAR }))).toEqual({ ok: false, error: 'limit_reached' });
  });
});

describe('remote feed', () => {
  const feed: RemoteFeed = {
    updated: '2026-12-20',
    tasks: [
      { id: 'leer', title: 'Leer 15 minutos', icon: 'book', category: 'lectura', effort: 2, needsApproval: false, schedule: { kind: 'daily' } },
      { id: 'solo2', title: 'Practicar piano', icon: 'music', category: 'creatividad', effort: 2, needsApproval: true, schedule: { kind: 'daily' }, assignees: [1] },
      { id: 'nadie', title: 'Para nadie', icon: 'x', category: 'otro', effort: 1, needsApproval: false, schedule: { kind: 'daily' }, assignees: [7] },
    ],
    letters: [{ id: 'hola', from: 'Papá', title: '¡Hola!', body: 'Feliz día', gift: { pearls: 999, stars: 50 } }],
  };

  it('imports once (idempotent by id), maps numeric assignees to profile order, caps gifts', () => {
    const h = createHarness({ profiles: 2 });
    expect(h.run((s, ctx) => applyRemoteFeed(s, ctx, feed))).toEqual({ ok: true, value: { tasks: 2, letters: 1 } });
    const tasks = Object.values(h.save.family.tasks);
    expect(tasks.map(t => t.title).sort()).toEqual(['Leer 15 minutos', 'Practicar piano']);
    expect(tasks.find(t => t.title === 'Practicar piano')?.assignees).toEqual([h.pid(1)]);
    expect(tasks.every(t => t.source === 'remote')).toBe(true);
    expect(prof(h, 0).day.quests.filter(q => q.kind === 'life').map(q => q.title)).toEqual(['Leer 15 minutos']);
    expect(prof(h, 1).mailbox.at(-1)?.gift).toEqual({ pearls: 100 });
    // the same feed again: nothing new
    const snap = JSON.stringify(h.save.family.tasks);
    expect(h.run((s, ctx) => applyRemoteFeed(s, ctx, feed))).toEqual({ ok: true, value: { tasks: 0, letters: 0 } });
    expect(JSON.stringify(h.save.family.tasks)).toBe(snap);
    expect(prof(h, 0).mailbox.filter(l => l.from.kind === 'parent')).toHaveLength(1);
    // the parent deletes a remote task: it does not come back
    const id = tasks[0].id;
    h.run(s => { delete s.family.tasks[id]; });
    h.run((s, ctx) => applyRemoteFeed(s, ctx, feed));
    expect(h.save.family.tasks[id]).toBeUndefined();
  });

  it('garbage feeds are refused or skipped without throwing', () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => applyRemoteFeed(s, ctx, null))).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => applyRemoteFeed(s, ctx, { tasks: 'nope', letters: [1, null, { id: 3 }] }))).toEqual({ ok: true, value: { tasks: 0, letters: 0 } });
    expect(h.run((s, ctx) => applyRemoteFeed(s, ctx, { tasks: [{ id: 'x', title: 'y', schedule: { kind: 'weekly', weekdays: [] } }] }))).toEqual({ ok: true, value: { tasks: 0, letters: 0 } });
  });

  it('the news of the game come two a day, oldest first, each one once', () => {
    const h = createHarness({ profiles: 1 });
    const news = { tasks: [], letters: [2, 3, 4, 5, 6].map(n => ({ id: `novedades-${n}`, to: 'all', from: 'Lumi', title: `Nueva ${n}`, body: 'Hola' })) };
    const got = () => prof(h, 0).mailbox.filter(l => l.title.startsWith('Nueva')).map(l => l.title.slice(6)).join('');
    const fetch = () => h.run((s, ctx) => applyRemoteFeed(s, ctx, { ...news, letters: [...news.letters, { id: 'aviso', to: 'all', from: 'Papás', title: 'Aviso', body: 'Hoy' }] }));
    fetch(); fetch();
    expect(got()).toBe('23');
    expect(prof(h, 0).mailbox.some(l => l.title === 'Aviso')).toBe(true); // what the parents send never waits
    h.advanceDays(1); fetch();
    expect(got()).toBe('2345');
    h.advanceDays(3); fetch(); fetch();
    expect(got()).toBe('23456');
  });

  it('items for profiles that do not exist yet are retried later', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => applyRemoteFeed(s, ctx, feed));
    expect(Object.values(h.save.family.tasks).map(t => t.title)).toEqual(['Leer 15 minutos']);
    h.run((s, ctx) => createProfile(s, ctx, { name: 'Dos', avatar: AVATAR }));
    expect(h.run((s, ctx) => applyRemoteFeed(s, ctx, feed))).toEqual({ ok: true, value: { tasks: 1, letters: 0 } });
  });
});
