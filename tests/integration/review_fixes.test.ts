/**
 * Regressions for the core review findings, end to end through `createGame` with the real catalogs:
 * a clock that jumped forward and was corrected, storage that fails to read at launch, the boot
 * rollover's events, "ya terminaste por hoy", error texts, and kid-facing catalog wording.
 */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/New_York';

import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import * as sel from '../../src/core/selectors';
import { CARINITO_MESSAGES } from '../../src/core/mail';
import { CLOCK_BEHIND_FLAG } from '../../src/core/quests';
import type { GameEvent, ProfileId } from '../../src/core/types';
import { DIALOGUE } from '../../src/data/dialogue';
import { expectOk, localMs, makeGame, MemoryStorage, moveDays, type TestGame } from './helpers';

const data = CATALOGS;
const AV = { species: 'gatito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;

function oneKid(start: number, storage?: MemoryStorage): TestGame & { pid: ProfileId } {
  const t = makeGame({ start, data, ...(storage ? { storage } : {}) });
  const pid = expectOk(t.game.actions.createProfile({ name: 'Uno', avatar: AV }));
  for (let i = 0; i < 2; i++) {
    expectOk(t.game.actions.addTask({ title: `Tarea ${i + 1}`, icon: 'star', category: 'hogar', effort: 1, schedule: { kind: 'daily' } }));
  }
  return Object.assign(t, { pid });
}

const openLife = (t: TestGame, pid: ProfileId) =>
  sel.questLog(t.game.store.get(), t.game.env(), pid)!.life.filter(r => !r.carried && r.quest.status === 'open').map(r => r.quest);
const prof = (t: TestGame, pid: ProfileId) => t.game.store.get().profiles[pid];

describe('a clock that jumped forward and was corrected does not freeze the game', () => {
  it('after a short grace the game goes back to the clock day: new quests, a new gift, the streak counts again', () => {
    const t = oneKid(localMs(2026, 12, 20, 10));
    const a = t.game.actions;
    for (const q of openLife(t, t.pid)) expectOk(a.completeQuest(q.id));

    // the device clock jumps a month ahead; the kid plays that "day"
    t.clock.set(localMs(2027, 1, 20, 10));
    expect(expectOk(a.tick()).rolled).toEqual([t.pid]);
    for (const q of openLife(t, t.pid)) expectOk(a.completeQuest(q.id));
    expectOk(a.claimDailyGift());
    const wallet = prof(t, t.pid).wallet;

    // corrected: for a short while the game stays put (a glitch must not replay anything)
    t.clock.set(localMs(2026, 12, 21, 10));
    expect(expectOk(a.tick()).rolled).toEqual([]);
    expect(t.game.env().day).toBe('2027-01-20');
    expect(a.claimDailyGift()).toEqual({ ok: false, error: 'already_done' });
    t.clock.advance(CONFIG.limits.clockBackGraceMs - 60_000);
    expect(expectOk(a.tick()).rolled).toEqual([]);

    // past the grace the built day was a clock error: back to the real day
    t.clock.advance(2 * 60_000);
    expect(t.game.env().day).toBe('2026-12-21');
    t.events.length = 0;
    expect(expectOk(a.tick()).rolled).toEqual([t.pid]);
    expect(t.events.map(e => e.type)).toContain('new_day');
    const p = prof(t, t.pid);
    expect(p.day.day).toBe('2026-12-21');
    expect(p.wallet).toEqual(wallet); // nothing taken back
    expect(Object.keys(p.history).filter(d => d > '2026-12-21')).toEqual([]);
    expect(p.world.flags[CLOCK_BEHIND_FLAG]).toBeUndefined();
    expect(openLife(t, t.pid)).toHaveLength(2);
    expectOk(a.claimDailyGift());
    expectOk(a.completeQuest(openLife(t, t.pid)[0].id));
    expect(prof(t, t.pid).streak.lastDay).toBe('2026-12-21');

    // and the following real days roll normally
    for (const day of ['2026-12-22', '2026-12-23']) {
      moveDays(t.clock, 1, 10);
      expect(expectOk(a.tick()).rolled).toEqual([t.pid]);
      expect(t.game.env().day).toBe(day);
      expect(openLife(t, t.pid)).toHaveLength(2);
    }
  });

  it('within one day of the clock the built day always holds (no grace needed)', () => {
    const t = oneKid(localMs(2026, 12, 21, 10));
    t.clock.set(localMs(2026, 12, 20, 10)); // a day behind
    expectOk(t.game.actions.tick());
    t.clock.advance(5 * CONFIG.limits.clockBackGraceMs);
    expect(expectOk(t.game.actions.tick()).rolled).toEqual([]);
    expect(t.game.env().day).toBe('2026-12-21');
    expect(prof(t, t.pid).world.flags[CLOCK_BEHIND_FLAG]).toBeUndefined();
  });

  it('the app cannot set or clear the clock flag', () => {
    const t = oneKid(localMs(2026, 12, 21, 10));
    expect(t.game.actions.setFlag(CLOCK_BEHIND_FLAG, 0)).toEqual({ ok: false, error: 'not_allowed' });
  });
});

describe('storage that fails to read at launch is never written', () => {
  class FlakyStorage extends MemoryStorage {
    failReads = 1;
    override getItem(k: string): string | null {
      if (this.failReads > 0) { this.failReads--; throw new Error('SecurityError'); }
      return super.getItem(k);
    }
  }

  it("the kids' save survives a session played in memory", () => {
    const first = oneKid(localMs(2026, 12, 20, 10));
    first.game.flush();
    const disk = new FlakyStorage();
    disk.map = new Map(first.storage.map);
    const writes = disk.writes;

    const t = makeGame({ start: localMs(2026, 12, 21, 10), data, storage: disk });
    expect(t.game.status).toBe('memory');
    expect(t.game.store.get().order).toEqual([]);
    expectOk(t.game.actions.updateSettings({ sfxVolume: 0.3 }));
    t.clock.advance(CONFIG.persist.backupEveryMs + 1);
    expectOk(t.game.actions.updateSettings({ sfxVolume: 0.4 }));
    t.game.flush();
    t.game.dispose();
    expect(disk.writes).toBe(writes);

    const again = makeGame({ start: localMs(2026, 12, 21, 11), data, storage: disk });
    expect(again.game.status).toBe('loaded');
    expect(again.game.store.get().order).toEqual([first.pid]);
  });

  it('a running game never overwrites a save that another game wrote meanwhile', () => {
    const t = oneKid(localMs(2026, 12, 20, 10));
    t.game.flush();
    const other = oneKid(localMs(2026, 12, 20, 11), new MemoryStorage()); // another device id
    other.game.flush();
    t.storage.map.set(CONFIG.persist.mainKey, other.storage.map.get(CONFIG.persist.mainKey)!);
    t.events.length = 0;
    expectOk(t.game.actions.claimDailyGift());
    expect(t.events.filter(e => e.type === 'save_error')).toHaveLength(1);
    expect(JSON.parse(t.storage.getItem(CONFIG.persist.mainKey)!).deviceId).toBe(other.game.store.get().deviceId);
  });
});

describe('events of the launch rollover reach the app', () => {
  it('listeners attached right after createGame get them; listeners attached after the first action do not', () => {
    const t = oneKid(localMs(2026, 12, 20, 18));
    const tasks = Object.keys(t.game.store.get().family.tasks);
    expectOk(t.game.actions.updateTask(tasks[0], { needsApproval: true, effort: 3 }));
    const q = openLife(t, t.pid).find(x => x.taskId === tasks[0])!;
    expect(expectOk(t.game.actions.completeQuest(q.id)).status).toBe('pending');
    t.game.flush();

    const disk = t.storage.copy();
    const later = makeGame({ start: localMs(2026, 12, 24, 9), data, storage: disk });
    // makeGame attached its listener after createGame returned
    const types = later.events.map(e => e.type);
    expect(types.filter(x => x === 'new_day')).toHaveLength(1);
    const done = later.events.find((e): e is Extract<GameEvent, { type: 'quest_done' }> => e.type === 'quest_done');
    expect(done?.quest.id).toBe(q.id);
    expect(prof(later, t.pid).wallet.stars).toBeGreaterThanOrEqual(3);

    const typed: string[] = [];
    later.game.bus.onType('quest_done', e => { typed.push(e.quest.id); });
    expect(typed).toEqual([q.id]);

    expectOk(later.game.actions.claimDailyGift());
    const tooLate: GameEvent[] = [];
    later.game.bus.on(e => { tooLate.push(e); });
    expect(tooLate).toEqual([]);
  });
});

describe('"ya terminaste por hoy"', () => {
  it('follows the real-life day only: open Aventuras do not hold it back', () => {
    const t = oneKid(localMs(2026, 12, 20, 10));
    const a = t.game.actions;
    for (const q of openLife(t, t.pid)) expectOk(a.completeQuest(q.id));
    let log = sel.questLog(t.game.store.get(), t.game.env(), t.pid)!;
    expect(log.allDone).toBe(false);
    expectOk(a.claimDayComplete());
    log = sel.questLog(t.game.store.get(), t.game.env(), t.pid)!;
    expect(log.island.some(q => q.status === 'open')).toBe(true);
    expect(log.allDone).toBe(true);
  });
});

describe('Cariñito with more than two profiles', () => {
  it('one a day per pair; the picker lists who this player can still send to', () => {
    const t = makeGame({ start: localMs(2026, 12, 20, 10), data });
    const ids = ['A', 'B', 'C', 'D'].map(name => expectOk(t.game.actions.createProfile({ name, avatar: AV })));
    const [a, b, c] = ids;
    expectOk(t.game.actions.selectProfile(b));
    expectOk(t.game.actions.sendCarinito(a));
    expect(t.game.actions.sendCarinito(a)).toEqual({ ok: false, error: 'limit_reached' });
    expectOk(t.game.actions.selectProfile(c));
    expectOk(t.game.actions.sendCarinito(a));
    const info = sel.carinito(t.game.store.get(), t.game.env(), c);
    expect(info.targets.map(x => x.id)).toEqual(ids.filter(id => id !== a && id !== c));
    expect(info.all.map(x => [x.id, x.sentToday])).toEqual([[a, true], [b, false], [ids[3], false]]);
    expect(info.canSend).toBe(true);
  });
});

describe('error texts', () => {
  it('say what happened for the action, and the generic ones promise nothing about tomorrow', () => {
    expect(sel.errorText('limit_reached', 'plantSeed')).toMatch(/jardín está lleno/);
    expect(sel.errorText('limit_reached', 'saveOutfit')).toMatch(/atuendos/);
    expect(sel.errorText('limit_reached', 'buyCoupon')).toMatch(/semana/);
    expect(sel.errorText('limit_reached')).not.toMatch(/mañana/i);
    expect(sel.errorText('no_passes')).not.toMatch(/usaste/);
    expect(sel.errorText('not_found', 'plantSeed')).toBe(sel.ERROR_TEXT.not_found);
    for (const [action, texts] of Object.entries(sel.ACTION_ERROR_TEXT)) {
      expect(action in makeGame({ start: localMs(2026, 12, 20, 10), data }).game.actions).toBe(true);
      for (const text of Object.values(texts)) expect(text.length).toBeLessThan(90);
    }
  });
});

describe('kid-facing wording', () => {
  const allText = (): string[] => [
    ...Object.values(DIALOGUE).flatMap(d => [
      ...d.first, ...d.daily.flat(), ...Object.values(d.levels).flat(), ...d.giftLoved, ...d.giftLiked, ...d.thanks,
      ...d.cheerTodo, ...d.cheerDone, ...(d.fiesta ?? []).flat(),
    ]),
    ...data.questTemplates.flatMap(q => [q.title, q.subtitle ?? '']),
    ...data.itemList.flatMap(i => [i.name, i.desc ?? '']),
    ...CARINITO_MESSAGES.flatMap(m => [m.title, m.body]),
  ];

  it('titles of friends take their article in a sentence ("con el Capitán Brisa", "de la Doctora Luna")', () => {
    const bad = allText().filter(s => /\b(con|de|a|para) (Capitán Brisa|Doctora Luna)\b/.test(s) || /^(Doctora Luna|Capitán Brisa) [a-záéíóú]/.test(s));
    expect(bad).toEqual([]);
  });

  it('no line makes play wait on chores, and Nana Coco does not quiz the kid about chores', () => {
    const pressure = allText().filter(s => /Primero las tareas|Antes de volar|¿Ya hiciste tus tareas/.test(s));
    expect(pressure).toEqual([]);
    const quiz = DIALOGUE.coco.daily.flat().filter(s => /¿(Ya tendiste|Te lavaste|Leíste|Ayudaste)/.test(s));
    expect(quiz).toEqual([]);
  });

  it('find and treat names do not cross find tags ("concha" names only shells; a snail that crawls is never just "caracol")', () => {
    for (const i of data.itemList) {
      if (/^Concha/.test(i.name)) expect(i.find?.tag).toBe('concha');
      if (i.find?.tag === 'bicho' && /Caracol/.test(i.name)) expect(i.name).toMatch(/Caracol (de jardín|brillante)/);
    }
  });
});
