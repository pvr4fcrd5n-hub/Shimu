/**
 * The family cloud screens' pure part (src/ui/cloud/model.ts): the code box reading typed text, time
 * in words, the quiet status line and which blocks the parents' "Familia" page shows.
 * Fixtures use made-up codes only.
 */
import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, normalizeCode, type CloudClientStatus } from '../../src/core/cloud';
import { agoText, cloudLine, codeBoxes, familyModel, furtherAlong, namesText, progressFacts, readCode, updatedText, waitingText } from '../../src/ui/cloud/model';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const NOW = 1_800_000_000_000;
const FAKE = 'QWERTYPASD'; // made up: every letter is in the code alphabet

function status(over: Partial<CloudClientStatus> = {}, info: Partial<CloudClientStatus['info']> = {}): CloudClientStatus {
  const linked = over.linked ?? false;
  return {
    available: null, linked, state: linked ? 'ok' : 'off', problem: null, lastSyncAt: null, lastTryAt: null, lastError: null,
    ...over,
    info: {
      linked, code: linked ? FAKE : '', codeText: linked ? `${FAKE.slice(0, 5)}-${FAKE.slice(5)}` : '', problem: over.problem ?? null,
      lastSyncAt: over.lastSyncAt ?? null, waiting: 0, removing: 0, players: [], ...info,
    },
  };
}

describe('readCode (the code box)', () => {
  it('the fake code is a real-looking one (fixture sanity)', () => {
    expect(normalizeCode(FAKE)).toBe(FAKE);
  });
  it('accepts lower case, spaces and dashes, and gives the core-normalized code', () => {
    for (const typed of ['qwert-ypasd', ' QWERT YPASD ', 'qWeRtYpAsD', 'QWERT—YPASD', 'q w e r t - y p a s d']) {
      const e = readCode(typed);
      expect(e.chars).toBe(FAKE);
      expect(e.complete).toBe(true);
      expect(e.code).toBe(FAKE);
      expect(e.badAt).toEqual([]);
    }
  });
  it('partial text is not complete and has no code', () => {
    const e = readCode('qwe');
    expect(e).toEqual({ chars: 'QWE', complete: false, code: null, badAt: [] });
    expect(readCode('')).toEqual({ chars: '', complete: false, code: null, badAt: [] });
  });
  it('a pasted longer text keeps the first ten characters', () => {
    expect(readCode('QWERT-YPASD-ZZZ').chars).toBe(FAKE);
  });
  it('marks characters that never appear in a code (the core alphabet decides)', () => {
    const e = readCode('QWERTYPAS0');
    expect(e.complete).toBe(true);
    expect(e.code).toBeNull();
    expect(e.badAt).toEqual([9]);
    for (const ch of 'OIL01U') expect(CODE_ALPHABET.includes(ch)).toBe(false);
    expect(readCode('OIL').badAt).toEqual([0, 1, 2]);
  });
  it('codeBoxes: always ten boxes', () => {
    expect(codeBoxes('QWE')).toEqual(['Q', 'W', 'E', '', '', '', '', '', '', '']);
    expect(codeBoxes(FAKE).join('')).toBe(FAKE);
  });
});

describe('agoText (time in words)', () => {
  it.each([
    [0, 'hace un momento'],
    [59_000, 'hace un momento'],
    [2 * MIN, 'hace 2 min'],
    [59 * MIN, 'hace 59 min'],
    [HOUR, 'hace 1 h'],
    [3 * HOUR + 20 * MIN, 'hace 3 h'],
    [23 * HOUR, 'hace 23 h'],
    [DAY, 'ayer'],
    [47 * HOUR, 'ayer'],
    [2 * DAY, 'hace 2 días'],
    [30 * DAY, 'hace 30 días'],
    [40 * DAY, 'hace más de un mes'],
  ])('%i ms ago → %s', (ago, text) => {
    expect(agoText(NOW, NOW - ago)).toBe(text);
  });
  it('a time in the future (another clock) counts as now', () => {
    expect(agoText(NOW, NOW + 5 * HOUR)).toBe('hace un momento');
  });
  it('updatedText', () => {
    expect(updatedText(NOW, NOW - 2 * HOUR)).toBe('Actualizado hace 2 h');
  });
});

describe('cloudLine (the small cloud in the parent area)', () => {
  it('nothing when not linked', () => {
    expect(cloudLine(status({ available: true }), NOW)).toBeNull();
  });
  it('up to date with the time of the last sync', () => {
    expect(cloudLine(status({ linked: true, state: 'ok', lastSyncAt: NOW - 2 * MIN }), NOW)).toMatchObject({ kind: 'ok', text: 'Al día · hace 2 min', tone: 'leaf' });
  });
  it('linked, no round yet', () => {
    expect(cloudLine(status({ linked: true, state: 'idle' }), NOW)?.kind).toBe('connecting');
    expect(cloudLine(status({ linked: true, state: 'idle', lastSyncAt: NOW - HOUR }), NOW)?.text).toBe('Al día · hace 1 h');
  });
  it('syncing, offline, error', () => {
    expect(cloudLine(status({ linked: true, state: 'syncing' }), NOW)?.kind).toBe('syncing');
    expect(cloudLine(status({ linked: true, state: 'offline', lastError: 'offline' }), NOW)).toMatchObject({ kind: 'offline', text: 'Sin conexión. Se intenta solo.' });
    const err = cloudLine(status({ linked: true, state: 'error', lastError: 'rate_limited' }), NOW);
    expect(err?.kind).toBe('error');
    expect(err?.text).toMatch(/muchos intentos/);
  });
  it('problems win over the state', () => {
    expect(cloudLine(status({ linked: true, state: 'ok', problem: 'update', lastSyncAt: NOW }), NOW)).toMatchObject({
      kind: 'update', text: 'Actualiza Shimu en este dispositivo: ciérralo y ábrelo.',
    });
    expect(cloudLine(status({ linked: true, state: 'error', problem: 'gone' }), NOW)).toMatchObject({ kind: 'gone', text: 'Esta familia ya no está en la nube.' });
  });
});

describe('familyModel (which blocks the "Familia" page shows)', () => {
  it('not offered (ping not asked or said no) and not linked: no tab', () => {
    expect(familyModel(status({ available: null }), NOW)).toMatchObject({ tab: false, view: 'checking' });
    expect(familyModel(status({ available: false }), NOW)).toMatchObject({ tab: false, view: 'unavailable' });
  });
  it('offered, not linked: the intro, nothing about a family', () => {
    const m = familyModel(status({ available: true }), NOW);
    expect(m).toMatchObject({ tab: true, view: 'intro', line: null, showCode: false, canSync: false, showPlayers: false, showMore: false, gone: false, waiting: 0 });
  });
  it('linked (even where the ping said no): the tab and every linked block', () => {
    const m = familyModel(status({ linked: true, available: false, lastSyncAt: NOW }, { waiting: 2 }), NOW);
    expect(m).toMatchObject({ tab: true, view: 'linked', showCode: true, canSync: true, showPlayers: true, showMore: true, gone: false, canDeleteFamily: true, waiting: 2 });
    expect(m.line?.kind).toBe('ok');
  });
  it('family gone: no code, no sync, the gone card, unlink still there, no delete', () => {
    const m = familyModel(status({ linked: true, state: 'error', problem: 'gone' }), NOW);
    expect(m).toMatchObject({ view: 'linked', showCode: false, canSync: false, gone: true, showMore: true, canDeleteFamily: false });
  });
  it('update needed: still syncs (the client keeps going), the line says to reopen', () => {
    const m = familyModel(status({ linked: true, problem: 'update' }), NOW);
    expect(m).toMatchObject({ showCode: true, canSync: true, gone: false });
    expect(m.line?.kind).toBe('update');
  });
});

describe('small words', () => {
  it('waitingText', () => {
    expect(waitingText(1)).toBe('1 mensaje por entregar');
    expect(waitingText(2)).toBe('2 mensajes por entregar');
  });
  it('namesText', () => {
    expect(namesText([])).toBe('');
    expect(namesText(['Luna'])).toBe('Luna');
    expect(namesText(['Luna', 'Sol'])).toBe('Luna y Sol');
    expect(namesText(['Luna', 'Sol', 'Mar'])).toBe('Luna, Sol y Mar');
  });
});

describe('saved progress: which copy is further along', () => {
  const p = (level: number, stars: number, days: string[]) => ({ level, wallet: { pearls: 0, stars }, history: Object.fromEntries(days.map(d => [d, {}])) });
  it('reads level, lifetime stars and the last day played', () => {
    expect(progressFacts(p(4, 37, ['2026-12-01', '2026-12-18', '2026-11-30']))).toEqual({ level: 4, stars: 37, lastDay: '2026-12-18' });
    expect(progressFacts(p(1, 0, []))).toEqual({ level: 1, stars: 0, lastDay: null });
    expect(progressFacts(null)).toBeNull();
    // a partial player (only the card from another device): what it has, zero for the rest
    expect(progressFacts({ level: 3 })).toEqual({ level: 3, stars: 0, lastDay: null });
    expect(progressFacts({ level: 2, history: { nope: {}, '2026-12-05': {} } })).toEqual({ level: 2, stars: 0, lastDay: '2026-12-05' });
  });
  it('higher level wins, then more stars, then the most recent day; else the same', () => {
    const a = progressFacts(p(5, 10, ['2026-12-01']));
    const b = progressFacts(p(4, 99, ['2026-12-19']));
    expect(furtherAlong(a, b)).toBe('a');
    expect(furtherAlong(b, a)).toBe('b');
    expect(furtherAlong(progressFacts(p(4, 12, [])), progressFacts(p(4, 11, ['2026-12-19'])))).toBe('a');
    expect(furtherAlong(progressFacts(p(4, 12, ['2026-12-18'])), progressFacts(p(4, 12, ['2026-12-19'])))).toBe('b');
    expect(furtherAlong(progressFacts(p(4, 12, ['2026-12-19'])), progressFacts(p(4, 12, ['2026-12-19'])))).toBe('same');
    expect(furtherAlong(null, b)).toBe('same');
  });
});
