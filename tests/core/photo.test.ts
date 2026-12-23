/** Modo foto: the money, the friends, the sticker and the Aventuras (the shelf of pictures: tests/app/photos.test.ts). */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { PHOTOS_STAT, buyPhotoFrame, photoFrameKey, photoFrames, takePhoto, type PhotoShot } from '../../src/core/photo';
import { goalsOverlap, pickIslandQuests } from '../../src/core/quests';
import { talk } from '../../src/core/friends';
import { CAMP } from '../../src/core/campaignStep';
import { migrate } from '../../src/core/save/migrations';
import { CATALOGS } from '../../src/data';
import { PHOTO_FRAMES } from '../../src/data/photo';
import type { IslandGoal, IslandQuest } from '../../src/core/types';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const make = (now = localMs(2027, 3, 1, 10)): Harness => createHarness({ profiles: 2, now, data: CATALOGS });
const SHOT: PhotoShot = { island: 'shimu', npcs: [], siblings: [], pet: false, lumi: false, hour: 11 };
const take = (h: Harness, shot: Partial<PhotoShot> = {}) => {
  const r = h.run((s, ctx) => takePhoto(s, ctx, h.pid(), { ...SHOT, ...shot }));
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const frames = (h: Harness) => photoFrames(h.save, h.ctx(), h.pid());
const frame = (h: Harness, id: string) => frames(h).find(f => f.id === id);

describe('frames', () => {
  it('are paid once, never without the pearls, and only the ones for pearls', () => {
    const h = make(), pid = h.pid();
    const buy = (id: string) => h.run((s, ctx) => buyPhotoFrame(s, ctx, pid, id));
    h.run(s => { s.profiles[pid].wallet.pearls = 59; });
    const before = JSON.stringify(h.save);
    expect(frame(h, 'pelicula')).toMatchObject({ have: false, price: 60, short: 1 });
    expect(buy('pelicula')).toMatchObject({ ok: false, error: 'not_enough_pearls' });
    expect(buy('olas')).toMatchObject({ ok: false, error: 'locked' });
    expect(buy('faro')).toMatchObject({ ok: false, error: 'locked' });
    expect(buy('navidad')).toMatchObject({ ok: false, error: 'locked' });
    expect(buy('postal')).toMatchObject({ ok: false, error: 'already_done' });
    expect(buy('nada')).toMatchObject({ ok: false, error: 'not_found' });
    expect(JSON.stringify(h.save)).toBe(before);

    h.run(s => { s.profiles[pid].wallet.pearls = 130; });
    expect(buy('pelicula')).toEqual({ ok: true, value: { id: 'pelicula', cost: 60 } });
    expect(buy('pelicula')).toMatchObject({ ok: false, error: 'already_done' });
    expect(prof(h).wallet.pearls).toBe(70);
    expect(frame(h, 'pelicula')).toEqual({ id: 'pelicula', name: 'Película', en: 'film', have: true });
    // it is still theirs after a reload, and not a sibling's
    const back = migrate(JSON.parse(JSON.stringify(h.save)), h.ctx().now) as typeof h.save;
    expect(back.profiles[pid].stats[photoFrameKey('pelicula')]).toBe(1);
    expect(photoFrames(back, h.ctx(), h.pid(1)).find(f => f.id === 'pelicula')!.have).toBe(false);
  });

  it('come in the order of the catalogue; the ones of an island, of the story and of the season open by themselves', () => {
    const h = make(), pid = h.pid();
    expect(frames(h).map(f => f.id)).toEqual(PHOTO_FRAMES.filter(f => f.from !== 'fiesta').map(f => f.id));
    expect(frame(h, 'olas')).toMatchObject({ have: false, how: 'Se abre con Cayo Coral' });
    expect(frame(h, 'faro')!.have).toBe(false);
    h.run(s => { s.profiles[pid].islands.unlocked.push('coral'); s.profiles[pid].stats[CAMP.chapter] = 7; });
    expect(frame(h, 'olas')).toEqual({ id: 'olas', name: 'Olas', en: 'waves', have: true });
    expect(frame(h, 'faro')!.have).toBe(false);
    h.run(s => { s.profiles[pid].stats[CAMP.chapter] = 8; });
    expect(frame(h, 'faro')!.have).toBe(true);
    h.at(2027, 12, 24);
    expect(frame(h, 'navidad')!.have).toBe(true);
  });
});

describe('a photo that is kept', () => {
  it('brings each friend already met closer, once a day, and says so', () => {
    const h = make(), pid = h.pid();
    h.run((s, ctx) => talk(s, ctx, pid, 'tula'));
    const points = () => prof(h).friends.tula!.points, start = points();
    expect(take(h, { npcs: ['tula', 'tula', 'castor', 'nadie'] })).toEqual({ first: true, closer: ['tula'] });
    expect(take(h, { npcs: ['tula'] })).toEqual({ first: false, closer: [] });
    expect(points()).toBe(start + CONFIG.photo.friendPoints);
    expect(prof(h).friends.castor?.points ?? 0).toBe(0);
    h.advanceDays(1);
    expect(take(h, { npcs: ['tula'] }).closer).toEqual(['tula']);
    expect(prof(h).stats[PHOTOS_STAT]).toBe(3);
  });

  it('the twentieth gives the sticker, once', () => {
    const h = make();
    for (let i = 1; i < CONFIG.photo.stickerAt; i++) take(h);
    expect(prof(h).album.stickers).not.toContain('st_fotos');
    take(h); take(h);
    expect(prof(h).album.stickers.filter(s => s === 'st_fotos')).toHaveLength(1);
    expect(prof(h).inventory.st_fotos).toBe(1);
  });

  it('an impossible one changes nothing', () => {
    const h = make(), before = JSON.stringify(h.save);
    for (const bad of [{ island: 'marte' }, { hour: NaN }]) expect(h.run((s, ctx) => takePhoto(s, ctx, h.pid(), { ...SHOT, ...bad }))).toMatchObject({ ok: false, error: 'invalid' });
    expect(JSON.stringify(h.save)).toBe(before);
  });
});

describe('Aventuras', () => {
  const T = CATALOGS.questTemplates.filter(t => t.goal.type === 'photo');
  const goal = (id: string) => T.find(t => t.id === id)!.goal;
  const only = { ...CATALOGS, questTemplates: T };

  it('are offered only when that photo can be taken, and never two on one day', () => {
    const h = make(), pid = h.pid();
    h.run(s => { s.profiles[pid].friends = {}; });
    const offered = (siblings: boolean) => {
      const ids = new Set<string>();
      for (const t of T) for (const q of pickIslandQuests({ ...h.ctx(), data: { ...only, questTemplates: [t] } }, prof(h), h.ctx().day, [], 0, { siblings })) ids.add(q.template);
      return [...ids].sort();
    };
    expect(offered(false)).toEqual(['q_photo', 'q_photo_night']);
    expect(offered(true)).toEqual(['q_photo', 'q_photo_night', 'q_photo_sibling']);
    h.run((s, ctx) => { talk(s, ctx, pid, 'tula'); talk(s, ctx, pid, 'castor'); s.profiles[pid].islands.unlocked.push('coral'); });
    expect(offered(false)).toEqual(['q_coral_photo', 'q_photo', 'q_photo_friend', 'q_photo_group', 'q_photo_night']);
    h.run(s => { s.profiles[pid].pet = { stage: 'egg' } as never; });
    expect(offered(false)).not.toContain('q_photo_pet');
    h.run(s => { s.profiles[pid].pet = { stage: 'pet' } as never; });
    expect(offered(false)).toContain('q_photo_pet');

    for (const a of T) for (const b of T) expect(goalsOverlap(a.goal, b.goal)).toBe(true);
    const full = make(), fp = full.pid();
    full.run((s, ctx) => { talk(s, ctx, fp, 'tula'); s.profiles[fp].islands.unlocked.push('coral', 'bosque', 'cumbre', 'numeros'); s.profiles[fp].level = 12; });
    let photos = 0;
    for (let d = 0; d < 120; d++) {
      const n = pickIslandQuests(full.ctx(), prof(full), full.ctx().day, [], 0, { siblings: true }).filter(q => q.goal.type === 'photo').length;
      expect(n).toBeLessThanOrEqual(1); photos += n;
      full.advanceDays(1);
    }
    expect(photos).toBeGreaterThan(0);
  });

  it('each counts its own photo and no other, is paid once and stays after a reload', () => {
    const h = make(), pid = h.pid(), sib = h.pid(1);
    const near: Record<string, Partial<PhotoShot>> = { // the photo that is almost it, and the one that is
      q_photo_friend: { siblings: [sib], pet: true, lumi: true }, q_photo_group: { npcs: ['tula'], lumi: true }, q_photo_pet: { npcs: ['tula'] },
      q_photo_sibling: { siblings: [pid, 'nadie'] }, q_photo_night: { hour: 18.7 }, q_coral_photo: { island: 'bosque' },
    };
    const right: Record<string, Partial<PhotoShot>> = {
      q_photo_friend: { npcs: ['tula'] }, q_photo_group: { npcs: ['tula'], pet: true, lumi: true }, q_photo_pet: { pet: true },
      q_photo_sibling: { siblings: [sib] }, q_photo_night: { hour: 21 }, q_coral_photo: { island: 'coral' },
    };
    const quest = (id: string): IslandQuest => ({ id, day: h.ctx().day, kind: 'island', title: id, icon: 'camera', status: 'open', reward: { pearls: 5 }, order: 90, template: id, island: 'shimu', goal: goal(id), progress: 0, target: 1 });
    h.run((s, ctx) => { takePhoto(s, ctx, pid, SHOT); });
    const status = (id: string) => prof(h).day.quests.find(q => q.id === id)!.status;
    for (const id of Object.keys(right)) {
      h.run(s => { const d = s.profiles[pid].day; d.quests = [...d.quests.filter(q => q.kind !== 'island'), quest(id)]; });
      expect(JSON.stringify(migrate(JSON.parse(JSON.stringify(h.save)), h.ctx().now)), id).toContain(`"template":"${id}"`);
      take(h, near[id]);
      expect(status(id), id).toBe('open');
      const pearls = prof(h).wallet.pearls;
      take(h, right[id]); take(h, right[id]);
      expect(status(id), id).toBe('done');
      expect(prof(h).wallet.pearls, id).toBe(pearls + 5);
    }
  });

  it('a goal this version does not know (a sibling on a newer one) is left out, and the rest of the day stays', () => {
    const h = make(), pid = h.pid();
    h.run((s, ctx) => { takePhoto(s, ctx, pid, SHOT); });
    const raw = JSON.parse(JSON.stringify(h.save)), day = raw.profiles[pid].day, n = day.quests.length;
    day.quests.push({ ...day.quests.find((q: IslandQuest) => q.kind === 'island'), id: 'x', goal: { type: 'holograma' } satisfies { type: string } as unknown as IslandGoal });
    const back = migrate(raw, h.ctx().now) as typeof h.save;
    expect(back.profiles[pid].day.quests).toHaveLength(n);
  });
});
