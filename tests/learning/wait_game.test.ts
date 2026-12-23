/** A pack that waits, in the game: "Empezar ya" (action, cloud, older devices), the parents' texts, and packs the loader refuses. */
import { describe, expect, it, vi } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createContentLoader } from '../../src/app/content';
import { applyCommand, commandText, emptyCloud, parseCommandBody } from '../../src/core/cloud';
import type { Ctx } from '../../src/core/ctx';
import { createGame, createManualClock } from '../../src/core/game';
import { createLearning, startNowKey } from '../../src/core/learning';
import * as sel from '../../src/core/selectors';
import { SAVE_VERSION, type ContentPack, type SaveFile } from '../../src/core/types';
import { nextLine, reportView, startNowToast, summarizePack, waitLine, waitToast } from '../../src/ui/screens/parent/studyText';
import { expectOk, localMs, MemoryStorage } from '../integration/helpers';
import { englishPack, shippedIndex, shippedPacks, testPack } from './fixtures';
import { lessonsPack } from './lessons_en';

const AV = { species: 'gatito', fur: '#FFD9A8', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'dot' } as const;
const A = englishPack({ id: 'en-a', title: 'Inglés: repaso', default: true }), B = englishPack({ id: 'en-b', title: 'Inglés: libro nuevo', default: true, after: 'en-a' });

function rig(packs: ContentPack[] = [testPack({ default: true }), A, B]) {
  const learning = createLearning(packs), clock = createManualClock(localMs(2026, 12, 21, 9));
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 5, scheduler: null, strict: true, learning });
  const pid = expectOk(game.actions.createProfile({ name: 'Luna', avatar: AV, stage: 'peque' }), 'createProfile');
  // (the lessons of the plan alone: the "Refuerzo" has its own file, boost.test.ts)
  expectOk(game.actions.setStudyPlan(pid, { boost: 'none' }), 'boost');
  const p = () => game.store.get().profiles[pid]!;
  const cards = () => p().day.quests.flatMap(q => (q.kind === 'study' && q.status === 'open' ? [q.packId] : []));
  const ctx = (): Ctx => ({ ...game.env(), data: CATALOGS, now: clock.now() } as unknown as Ctx);
  return { learning, clock, game, pid, p, cards, ctx };
}

describe('"Empezar ya"', () => {
  it('starts the pack and lets it wait again; the lessons of today stay', () => {
    const r = rig();
    expect(r.cards()).not.toContain('en-b');
    const before = r.cards();
    expectOk(r.game.actions.setStudyPlan(r.pid, { now: { 'en-b': true } }), 'start');
    expect(r.p().stats[startNowKey('en-b')]).toBe(1);
    expect(sel.studyPlanInfo(r.game.store.get(), r.game.env(), r.pid)!.startedNow).toEqual(['en-b']);
    expect(r.learning.packWaitsFor(r.p(), 'en-b')).toBeNull();
    // the open lessons stay as they are; the day had room for one more, so it comes today
    expect(r.cards()).toEqual([...before, 'en-b']);
    expectOk(r.game.actions.setStudyPlan(r.pid, { now: { 'en-b': false } }), 'wait');
    expect(startNowKey('en-b') in r.p().stats).toBe(false);
    expect(sel.studyPlanInfo(r.game.store.get(), r.game.env(), r.pid)!.startedNow).toEqual([]);
    expect(r.learning.packWaitsFor(r.p(), 'en-b')).toBe('en-a');
    expect(r.cards()).toContain('en-b'); // the lesson dealt today stays too
  });
  it('a full day: started now, its first lesson comes with the next ones', () => {
    const r = rig([testPack({ default: true }), testPack({ id: 'esp', subject: 'espanol', default: true }), A, B]), before = r.cards();
    expect(before).toHaveLength(3);
    expectOk(r.game.actions.setStudyPlan(r.pid, { now: { 'en-b': true } }), 'start');
    expect(r.cards()).toEqual(before);
  });
  it('a bad patch is refused and changes nothing', () => {
    const r = rig(), stats = JSON.stringify(r.p().stats);
    for (const now of [3, 'x', [], {}, { 'BAD ID': true }, { 'en-b': 1 }, { 'en-b': 'true' }, null]) expect(r.game.actions.setStudyPlan(r.pid, { now } as never).ok).toBe(false);
    expect(JSON.stringify(r.p().stats)).toBe(stats);
    expect(r.game.actions.setStudyPlan('nobody', { now: { 'en-b': true } }).ok).toBe(false);
  });
  it('travels to the device of a sibling; one on the version before leaves it waiting on the server', () => {
    const body = parseCommandBody({ t: 'study', now: { 'en-b': true, 'BAD ID': true, x: 2 } });
    expect(body).toEqual({ t: 'study', now: { 'en-b': true } });
    expect(JSON.parse(commandText(body!)).v).toBe(SAVE_VERSION + 0.5); // an older build does not know `now`
    expect(JSON.parse(commandText({ t: 'study', sessionsPerDay: 2 })).v).toBe(SAVE_VERSION);
    const r = rig();
    let applied = false;
    r.game.store.update(d => {
      const s = d as SaveFile;
      s.cloud ??= emptyCloud('ABCDEFGHJK', [r.pid]);
      applied = applyCommand(s, r.ctx(), r.pid, 'c1', commandText(body!));
    });
    expect(applied).toBe(true);
    expect(r.p().stats[startNowKey('en-b')]).toBe(1);
  });
});

describe('what a parent reads', () => {
  it('a waiting subject says when it begins, and is not in "Aún sin empezar"', () => {
    const r = rig(), rep = r.learning.parentReport(r.p(), '2026-12-21');
    const v = reportView(rep);
    expect(v.notStarted).toContain('Inglés: repaso');
    expect(v.notStarted).not.toContain('Inglés: libro nuevo');
    expect(v.waiting).toEqual(['«Inglés: libro nuevo» empieza al terminar «Inglés: repaso».']);
    expect(waitLine('Inglés: repaso')).toBe('Empieza al terminar «Inglés: repaso»');
    // begun and back to waiting: "sigue"
    expect(nextLine(summarizePack(rep.packs.find(k => k.packId === 'en-b')!))).toEqual({ label: 'Sigue al terminar «Inglés: repaso».', text: '' });
    expectOk(r.game.actions.setStudyPlan(r.pid, { now: { 'en-b': true } }), 'start');
    const now = reportView(r.learning.parentReport(r.p(), '2026-12-21'));
    expect([now.waiting, now.notStarted.includes('Inglés: libro nuevo')]).toEqual([[], true]);
  });
  it('the toasts', () => {
    expect(startNowToast('Inglés', false)).toBe('Inglés: sale en las próximas lecciones');
    expect(startNowToast('Inglés', true)).toBe('Inglés: ya está en «Mi día»');
    expect(waitToast('Inglés', 'Repaso')).toBe('Inglés: espera a que termine «Repaso»');
  });
});

describe('the loader and the names of the pictures', () => {
  const load = async (pack: ContentPack) => {
    const r = rig([]), map = new Map<string, string>(), index = shippedIndex() as { packs: unknown[] };
    const files: Record<string, unknown> = Object.fromEntries(shippedPacks().map(p => [`content/packs/${p.id}.json`, p]));
    files['content/index.json'] = { ...index, packs: [...index.packs, { id: pack.id, file: `packs/${pack.id}.json`, version: 1, title: pack.title, subject: 'ingles', audience: 'peque' }] };
    files[`content/packs/${pack.id}.json`] = pack;
    const loader = createContentLoader({
      game: r.game, learning: r.learning, now: () => 1e6,
      fetch: async url => ({ ok: url in files, status: url in files ? 200 : 404, text: async () => JSON.stringify(files[url]) }),
      storage: { getItem: k => map.get(k) ?? null, setItem: (k, v) => { map.set(k, v); }, removeItem: k => { map.delete(k); } },
    });
    await loader.refresh();
    return { ids: r.learning.lib.packs().map(p => p.id), cards: r.cards() };
  };
  it('a pack with every new piece loads; one with a thing the game does not have is left out and the rest go on', async () => {
    expect((await load(lessonsPack())).ids).toContain('en-new');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bad = JSON.parse(JSON.stringify(lessonsPack()).replace('"is":"tree"', '"is":"zebra"')) as ContentPack;
    const got = await load(bad);
    expect(got.ids).toEqual(shippedPacks().map(p => p.id));
    expect(got.cards.length).toBeGreaterThan(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
