/**
 * The newest tab plays (src/app/tabOwner.ts): several "tabs" of one browser share one storage; an
 * older tab stops writing and sending the moment it notices a newer one.
 */
import { describe, expect, it } from 'vitest';
import { FREE_TAB, TAB_KEY, claimTab, newTabId, type TabStorage } from '../../src/app/tabOwner';

/** One browser's storage, shared by its tabs. */
function browser() {
  const data = new Map<string, string>();
  const storage: TabStorage = {
    getItem: k => (data.has(k) ? data.get(k)! : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: k => { data.delete(k); },
  };
  return { data, storage };
}

describe('the newest tab plays', () => {
  it('a single tab is the owner and writes freely', () => {
    const b = browser();
    const one = claimTab(b.storage, 'one');
    expect(b.data.get(TAB_KEY)).toBe('one');
    expect(one.mine()).toBe(true);
    const s = one.storage(b.storage);
    s.setItem('shimu.save.v1', 'A');
    expect(b.data.get('shimu.save.v1')).toBe('A');
    s.removeItem('shimu.save.v1');
    expect(b.data.has('shimu.save.v1')).toBe(false);
  });

  it('a newer tab takes over: the older one is told once and writes nothing more', () => {
    const b = browser();
    const one = claimTab(b.storage, 'one');
    const saveOne = one.storage(b.storage);
    saveOne.setItem('shimu.save.v1', 'from one');
    let told = 0;
    one.onAway(() => { told += 1; });

    const two = claimTab(b.storage, 'two');
    const saveTwo = two.storage(b.storage);
    expect(two.mine()).toBe(true);
    saveTwo.setItem('shimu.save.v1', 'from two');

    // the older tab was asleep and heard nothing: its timer fires and tries to write
    saveOne.setItem('shimu.save.v1', 'stale from one');
    saveOne.removeItem('shimu.save.v1');
    expect(b.data.get('shimu.save.v1')).toBe('from two');
    expect(told).toBe(1);
    expect(one.mine()).toBe(false);
    one.heard(TAB_KEY);
    saveOne.setItem('shimu.save.v1', 'again');
    expect(told).toBe(1);                                   // told once
    expect(b.data.get('shimu.save.v1')).toBe('from two');
    expect(saveOne.getItem('shimu.save.v1')).toBe('from two'); // reading is always allowed
    expect(two.mine()).toBe(true);                          // the newest one is not disturbed
  });

  it('the storage event tells the older tab at once', () => {
    const b = browser();
    const one = claimTab(b.storage, 'one');
    let told = 0;
    one.onAway(() => { told += 1; });
    one.heard('shimu.save.v1');                             // another key: nothing
    one.heard(TAB_KEY);                                     // our own id is still there: nothing
    expect(told).toBe(0);
    claimTab(b.storage, 'two');
    one.heard('shimu.save.v1');
    expect(told).toBe(0);                                   // only the tab key (or a look) tells
    one.heard(TAB_KEY);
    expect(told).toBe(1);
  });

  it('a listener added after the tab went away runs at once; a throwing listener does not stop the others', () => {
    const b = browser();
    const one = claimTab(b.storage, 'one');
    const calls: string[] = [];
    one.onAway(() => { calls.push('a'); throw new Error('boom'); });
    one.onAway(() => { calls.push('b'); });
    claimTab(b.storage, 'two');
    expect(one.mine()).toBe(false);
    expect(calls).toEqual(['a', 'b']);
    one.onAway(() => { calls.push('late'); });
    expect(calls).toEqual(['a', 'b', 'late']);
  });

  it('an older tab sends nothing more to the family cloud', async () => {
    const b = browser();
    const one = claimTab(b.storage, 'one');
    const sent: string[] = [];
    const send = one.fetch(async (url: string) => { sent.push(url); return 'ok'; });
    expect(await send('/api/v1/ping')).toBe('ok');
    claimTab(b.storage, 'two');
    await expect(send('/api/v1/f/x')).rejects.toThrow('tab-away');
    expect(sent).toEqual(['/api/v1/ping']);
  });

  it('"Jugar aquí" (a reload of the older tab) makes it the newest one, and the other goes away', () => {
    const b = browser();
    const one = claimTab(b.storage, 'one');
    const two = claimTab(b.storage, 'two');
    expect(one.mine()).toBe(false);
    const oneAgain = claimTab(b.storage, 'one-reloaded');
    expect(oneAgain.mine()).toBe(true);
    expect(two.mine()).toBe(false);
    const s = two.storage(b.storage);
    s.setItem('shimu.save.v1', 'stale from two');
    expect(b.data.has('shimu.save.v1')).toBe(false);
  });

  it('the site data was cleared under a running tab: it still holds the game and says so again', () => {
    const b = browser();
    const one = claimTab(b.storage, 'one');
    let told = 0;
    one.onAway(() => { told += 1; });
    b.data.clear();
    one.heard(null);
    expect(told).toBe(0);
    expect(b.data.get(TAB_KEY)).toBe('one');
    const s = one.storage(b.storage);
    b.data.clear();
    s.setItem('shimu.save.v1', 'kept');                     // the game writes its progress back
    expect(b.data.get('shimu.save.v1')).toBe('kept');
    expect(b.data.get(TAB_KEY)).toBe('one');
  });

  it('nobody is ever kept out: without storage, or with storage that refuses, the tab plays and guards nothing', async () => {
    expect(claimTab(null, 'x')).toBe(FREE_TAB);
    expect(claimTab(undefined, 'x')).toBe(FREE_TAB);
    const full: TabStorage = { getItem: () => 'someone-else', setItem: () => { throw new Error('full'); }, removeItem: () => undefined };
    const t = claimTab(full, 'x');
    expect(t).toBe(FREE_TAB);
    expect(t.mine()).toBe(true);
    const closed: TabStorage = { getItem: () => { throw new Error('closed'); }, setItem: () => { throw new Error('closed'); }, removeItem: () => undefined };
    expect(claimTab(closed, 'x').mine()).toBe(true);
    // storage that starts to throw later: nothing to guard, the game keeps running in memory
    const b = browser();
    let broken = false;
    const flaky: TabStorage = {
      getItem: k => { if (broken) throw new Error('gone'); return b.storage.getItem(k); },
      setItem: (k, v) => { if (broken) throw new Error('gone'); b.storage.setItem(k, v); },
      removeItem: k => b.storage.removeItem(k),
    };
    const one = claimTab(flaky, 'one');
    broken = true;
    expect(one.mine()).toBe(true);
    expect(await FREE_TAB.fetch(async () => 7)()).toBe(7);
    expect(FREE_TAB.storage(b.storage)).toBe(b.storage);
  });

  it('ids differ between page loads', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newTabId()));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id.length).toBeGreaterThan(8);
  });

  it('there is no lock that could be left behind: only the storage key is used', async () => {
    const source = (await import('../../src/app/tabOwner.ts?raw')).default as string;
    expect(source).not.toMatch(/navigator\.locks|BroadcastChannel|sessionStorage/);
  });
});
