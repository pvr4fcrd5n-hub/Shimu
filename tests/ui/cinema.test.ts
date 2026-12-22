import { describe, expect, it } from 'vitest';
import { REST_MS, giveUpMs, holes, nextFilm, readMs, stayMs, wordCount } from '../../src/ui/screens/cinema/pace';

const LINE = 'Mira: aquí es de día. El Sol brilla y todos andan jugando.'; // 12 words
const film = (id: string, state: 'seen' | 'today' | 'later') => ({ id, title: id, english: id, cover: { color: '#3F62B8', trim: '#FFE27A', emblem: 'sun' as const }, state, times: state === 'seen' ? 1 : 0, pays: {} });

describe('the pace of a film', () => {
  it('gives four seconds at least and more to a long caption', () => {
    expect(wordCount(LINE)).toBe(12);
    expect(readMs('¡Hola!')).toBe(4000);
    expect(readMs(LINE)).toBe(12 * 420);
    expect(giveUpMs(LINE)).toBeGreaterThan(readMs(LINE) * 2);
  });
  it('rests a moment after the voice', () => { expect(stayMs(LINE, 4300, true)).toBe(REST_MS); });
  it('leaves the reading time when the voice ends at once: it never sounded', () => {
    expect(stayMs(LINE, 0, true)).toBe(readMs(LINE));
    expect(stayMs(LINE, 300, true)).toBe(readMs(LINE) - 300);
  });
  it('goes on when the reading time is over', () => { expect(stayMs(LINE, readMs(LINE), false)).toBe(0); });
});

describe('the ticket card', () => {
  const films = [film('a', 'seen'), film('b', 'seen'), film('c', 'later')];
  it('has a hole for each film and marks the one punched now', () => {
    expect(holes({ films }, 'b').map(h => h.state)).toEqual(['seen', 'new', 'later']);
    expect(holes({ films: [film('a', 'today'), film('b', 'later')] }, null).map(h => h.state)).toEqual(['today', 'later']);
  });
  it('knows what comes tomorrow', () => {
    expect(nextFilm({ films, today: null })).toBe('c');
    expect(nextFilm({ films, today: 'c' })).toBeNull();
    expect(nextFilm({ films: films.slice(0, 2), today: null })).toBeNull();
  });
});
