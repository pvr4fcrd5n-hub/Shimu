// DST rules need a zone that has them (Mexico City dropped DST in 2022). Must run before any Date use
// (imports are hoisted, but none of them touches Date at load time). Node re-reads TZ when it is set.
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/New_York';

import { describe, expect, it } from 'vitest';
import {
  addDays, dayKey, diffDays, hourOfDay, inSeason, isDayKey, isQuietHour, seasonYear, weekdayOf, weekStart,
} from '../../src/core/util/time';
import { localMs } from './fixtures';

describe('time zone setup', () => {
  it('really runs in a zone with DST (otherwise the DST tests below prove nothing)', () => {
    const winter = new Date(2026, 0, 15).getTimezoneOffset();
    const summer = new Date(2026, 6, 15).getTimezoneOffset();
    expect(winter).not.toBe(summer);
  });
});

describe('dayKey', () => {
  it('hours before dayStartHour belong to the previous day', () => {
    expect(dayKey(localMs(2026, 12, 20, 3, 59), 4)).toBe('2026-12-19');
    expect(dayKey(localMs(2026, 12, 20, 4, 0), 4)).toBe('2026-12-20');
    expect(dayKey(localMs(2026, 12, 20, 23, 59), 4)).toBe('2026-12-20');
    expect(dayKey(localMs(2026, 12, 20, 0, 30), 0)).toBe('2026-12-20');
  });

  it('rolls back across month and year ends', () => {
    expect(dayKey(localMs(2027, 1, 1, 2), 4)).toBe('2026-12-31');
    expect(dayKey(localMs(2026, 3, 1, 1), 4)).toBe('2026-02-28');
    expect(dayKey(localMs(2028, 3, 1, 1), 4)).toBe('2028-02-29');
  });

  it('is right on DST change days (23 h and 25 h days)', () => {
    // US spring forward 2026-03-08 02:00 → 03:00; fall back 2026-11-01 02:00 → 01:00
    expect(dayKey(localMs(2026, 3, 8, 3, 30), 4)).toBe('2026-03-07');
    expect(dayKey(localMs(2026, 3, 8, 4, 0), 4)).toBe('2026-03-08');
    expect(dayKey(localMs(2026, 11, 1, 1, 30), 4)).toBe('2026-10-31');
    expect(dayKey(localMs(2026, 11, 1, 4, 0), 4)).toBe('2026-11-01');
    // 24 h of ms after 2026-03-07 12:00 is 2026-03-08 13:00 local (one hour later), same game day
    const noon = localMs(2026, 3, 7, 12);
    expect(dayKey(noon + 86_400_000, 4)).toBe('2026-03-08');
    // 24 h after 2026-10-31 03:30 (still the 30th as a game day) lands on 11-01 02:30 → still 10-31
    expect(dayKey(localMs(2026, 10, 31, 3, 30) + 86_400_000, 4)).toBe('2026-10-31');
  });
});

describe('calendar arithmetic', () => {
  it('addDays / diffDays across months, leap years, DST and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-10-31', 2)).toBe('2026-11-02');
    expect(diffDays('2026-12-19', '2027-01-08')).toBe(20);
    expect(diffDays('2026-03-01', '2026-04-01')).toBe(31);
    expect(diffDays('2027-01-08', '2026-12-19')).toBe(-20);
    for (let i = -400; i <= 400; i += 37) expect(diffDays('2026-06-15', addDays('2026-06-15', i))).toBe(i);
  });

  it('weekdays and week starts', () => {
    expect(weekdayOf('2026-12-20')).toBe(0); // Sunday
    expect(weekdayOf('2026-12-21')).toBe(1);
    expect(weekdayOf('2027-01-01')).toBe(5);
    expect(weekStart('2026-12-20')).toBe('2026-12-14');
    expect(weekStart('2026-12-21')).toBe('2026-12-21');
    expect(weekStart('2027-01-03')).toBe('2026-12-28');
  });

  it('validates day keys', () => {
    expect(isDayKey('2026-02-29')).toBe(false);
    expect(isDayKey('2028-02-29')).toBe(true);
    expect(isDayKey('2026-13-01')).toBe(false);
    expect(isDayKey('2026-1-01')).toBe(false);
    expect(isDayKey(20261201)).toBe(false);
  });
});

describe('seasons', () => {
  const fiesta = { from: '12-16', to: '01-06' };
  it('wraps the year end', () => {
    expect(inSeason('2026-12-15', fiesta)).toBe(false);
    expect(inSeason('2026-12-16', fiesta)).toBe(true);
    expect(inSeason('2026-12-31', fiesta)).toBe(true);
    expect(inSeason('2027-01-01', fiesta)).toBe(true);
    expect(inSeason('2027-01-06', fiesta)).toBe(true);
    expect(inSeason('2027-01-07', fiesta)).toBe(false);
    expect(inSeason('2027-07-01', fiesta)).toBe(false);
  });
  it('plain windows', () => {
    const reyes = { from: '01-05', to: '01-06' };
    expect(inSeason('2027-01-04', reyes)).toBe(false);
    expect(inSeason('2027-01-05', reyes)).toBe(true);
    expect(inSeason('2027-01-06', reyes)).toBe(true);
    expect(inSeason('2027-12-31', reyes)).toBe(false);
  });
  it('season year is the year the season started', () => {
    expect(seasonYear('2026-12-20', fiesta)).toBe(2026);
    expect(seasonYear('2027-01-03', fiesta)).toBe(2026);
    expect(seasonYear('2027-12-17', fiesta)).toBe(2027);
  });
});

describe('hours', () => {
  it('hourOfDay is local', () => {
    expect(hourOfDay(localMs(2026, 12, 20, 18, 30))).toBe(18.5);
  });
  it('quiet hours wrap midnight and are off when disabled', () => {
    const q = { enabled: true, from: '21:00', to: '07:00' };
    expect(isQuietHour(localMs(2026, 12, 20, 20, 59), q)).toBe(false);
    expect(isQuietHour(localMs(2026, 12, 20, 21, 0), q)).toBe(true);
    expect(isQuietHour(localMs(2026, 12, 20, 2, 0), q)).toBe(true);
    expect(isQuietHour(localMs(2026, 12, 20, 7, 0), q)).toBe(false);
    expect(isQuietHour(localMs(2026, 12, 20, 2, 0), { ...q, enabled: false })).toBe(false);
    expect(isQuietHour(localMs(2026, 12, 20, 14, 0), { enabled: true, from: '13:00', to: '15:00' })).toBe(true);
    expect(isQuietHour(localMs(2026, 12, 20, 14, 0), { enabled: true, from: 'xx', to: '15:00' })).toBe(false);
  });
});
