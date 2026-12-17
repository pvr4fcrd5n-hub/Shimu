import { describe, expect, it, vi } from 'vitest';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { uid } from '../../src/core/util/id';
import { createStore } from '../../src/core/store';
import { createBus } from '../../src/core/events';
import { createNullLearning } from '../../src/core/learning';
import { emptyLearning } from '../../src/core/save/defaults';

describe('rng', () => {
  it('is deterministic per seed and differs across seeds', () => {
    const a = createRng('2026-12-20|p1'), b = createRng('2026-12-20|p1'), c = createRng('2026-12-20|p2');
    const sa = Array.from({ length: 20 }, () => a.next());
    expect(Array.from({ length: 20 }, () => b.next())).toEqual(sa);
    expect(Array.from({ length: 20 }, () => c.next())).not.toEqual(sa);
    expect(seedFrom('find', '2026-12-20', 's1')).toBe(seedFrom('find', '2026-12-20', 's1'));
    expect(seedFrom('find', '2026-12-20', 's1')).not.toBe(seedFrom('find', '2026-12-21', 's1'));
  });

  it('int stays inclusive in range and hits both ends', () => {
    const r = createRng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const v = r.int(6, 12);
      expect(v).toBeGreaterThanOrEqual(6);
      expect(v).toBeLessThanOrEqual(12);
      seen.add(v);
    }
    expect([...seen].sort((x, y) => x - y)).toEqual([6, 7, 8, 9, 10, 11, 12]);
    expect(r.int(5, 5)).toBe(5);
  });

  it('weighted follows weights and never picks zero-weight items', () => {
    const r = createRng(99);
    const counts = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 20000; i++) counts[r.weighted(['a', 'b', 'c'] as const, k => ({ a: 72, b: 28, c: 0 })[k])]++;
    expect(counts.c).toBe(0);
    expect(counts.a / 20000).toBeGreaterThan(0.69);
    expect(counts.a / 20000).toBeLessThan(0.75);
  });

  it('shuffle is a permutation and does not mutate the input', () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = createRng(3).shuffle(src);
    expect(src).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...out].sort()).toEqual(src);
  });

  it('chance edges and pick on empty', () => {
    const r = createRng(1);
    expect(r.chance(0)).toBe(false);
    expect(r.chance(1)).toBe(true);
    expect(() => r.pick([])).toThrow();
  });

  it('uid is deterministic under a seed', () => {
    expect(uid('ltr', createRng(5))).toBe(uid('ltr', createRng(5)));
    expect(uid('ltr', createRng(5))).toMatch(/^ltr_[0-9a-z]{8}$/);
  });
});

describe('store', () => {
  it('structural sharing: untouched branches keep their identity', () => {
    const s = createStore({ a: { n: 1 }, b: { n: 2 } });
    const before = s.get();
    s.update(d => { d.a.n = 5; });
    expect(s.get().a.n).toBe(5);
    expect(s.get().b).toBe(before.b);
    expect(s.get().a).not.toBe(before.a);
    expect(before.a.n).toBe(1);
  });

  it('notifies with (state, prev) only on change; unsubscribe works', () => {
    const s = createStore({ n: 0 });
    const fn = vi.fn();
    const off = s.subscribe(fn);
    s.update(() => {});
    expect(fn).not.toHaveBeenCalled();
    const prev = s.get();
    s.update(d => { d.n = 1; });
    expect(fn).toHaveBeenCalledWith(s.get(), prev);
    off();
    s.update(d => { d.n = 2; });
    expect(fn).toHaveBeenCalledTimes(1);
    s.replace({ n: 9 });
    expect(s.get().n).toBe(9);
  });
});

describe('bus', () => {
  it('on / onType / unsubscribe', () => {
    const bus = createBus();
    const all = vi.fn(), toasts = vi.fn();
    const offAll = bus.on(all);
    bus.onType('toast', toasts);
    bus.emit({ type: 'toast', text: 'hola' });
    bus.emit({ type: 'save_error', message: 'x' });
    expect(all).toHaveBeenCalledTimes(2);
    expect(toasts).toHaveBeenCalledTimes(1);
    expect(toasts.mock.calls[0][0].text).toBe('hola');
    offAll();
    bus.emit({ type: 'toast', text: 'otra' });
    expect(all).toHaveBeenCalledTimes(2);
  });

  it('a failing listener does not stop the others', () => {
    const bus = createBus();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const ok = vi.fn();
    bus.on(() => { throw new Error('boom'); });
    bus.on(ok);
    bus.emit({ type: 'toast', text: 'x' });
    expect(ok).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('null learning', () => {
  it('plans nothing and is safe to call', () => {
    const l = createNullLearning();
    expect(l.planStudyTargets({} as never, '2026-12-20', createRng(1), 3)).toEqual([]);
    expect(l.lib.packs()).toEqual([]);
    const state = emptyLearning();
    l.recordAnswer(state, 'x/y', true, true, '2026-12-20', 0);
    l.storeResult(state, {} as never);
    expect(state).toEqual(emptyLearning());
    expect(l.parentReport({} as never, '2026-12-20').packs).toEqual([]);
  });
});
