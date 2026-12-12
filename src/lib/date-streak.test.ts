import { describe, expect, it } from 'vitest';
import { buildTrailingWeekStrip, computeLocalStreak, formatDisplayDate, shiftIsoDate } from './date';

describe('date & Duolingo-style streak calculation', () => {
  it('formats display dates in English', () => {
    expect(formatDisplayDate('2026-12-10', '2026-12-10')).toBe('Today');
    expect(formatDisplayDate('2026-12-09', '2026-12-10')).toBe('Yesterday');
    expect(formatDisplayDate('2026-12-08', '2026-12-10')).toContain('2026');
  });

  it('shifts ISO dates cleanly across month and year boundaries', () => {
    expect(shiftIsoDate('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftIsoDate('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftIsoDate('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('counts consecutive days including today when today target is met', () => {
    const entries = [
      { entry_date: '2026-12-08', vocab_count: 5, target_snapshot: 5 },
      { entry_date: '2026-12-09', vocab_count: 3, target_snapshot: 5 },
      { entry_date: '2026-12-09', vocab_count: 2, target_snapshot: 5 },
      { entry_date: '2026-12-10', vocab_count: 6, target_snapshot: 5 },
    ];

    const summary = computeLocalStreak(entries, '2026-12-10', 5);
    expect(summary.current_streak).toBe(3);
    expect(summary.longest_streak).toBe(3);
    expect(summary.completed_today).toBe(true);
    expect(summary.today_vocab_total).toBe(6);
  });

  it('keeps streak alive (at-risk) when yesterday was met and today is still below target', () => {
    const entries = [
      { entry_date: '2026-12-08', vocab_count: 5, target_snapshot: 5 },
      { entry_date: '2026-12-09', vocab_count: 5, target_snapshot: 5 },
      { entry_date: '2026-12-10', vocab_count: 2, target_snapshot: 5 },
    ];

    const summary = computeLocalStreak(entries, '2026-12-10', 5);
    expect(summary.current_streak).toBe(2);
    expect(summary.completed_today).toBe(false);
    expect(summary.today_vocab_total).toBe(2);
  });

  it('resets current streak to 0 when yesterday was missed, while preserving longest streak', () => {
    const entries = [
      { entry_date: '2026-12-05', vocab_count: 5, target_snapshot: 5 },
      { entry_date: '2026-12-06', vocab_count: 5, target_snapshot: 5 },
      { entry_date: '2026-12-07', vocab_count: 5, target_snapshot: 5 },
      // Dec 08 missed, Dec 09 below target
      { entry_date: '2026-12-09', vocab_count: 2, target_snapshot: 5 },
    ];

    const summary = computeLocalStreak(entries, '2026-12-10', 5);
    expect(summary.current_streak).toBe(0);
    expect(summary.longest_streak).toBe(3);
    expect(summary.completed_today).toBe(false);
  });

  it('builds trailing 7-day strip with done, missed, pending, and empty states', () => {
    const entries = [
      { entry_date: '2026-12-08', vocab_count: 5, target_snapshot: 5 },
      { entry_date: '2026-12-09', vocab_count: 2, target_snapshot: 5 },
    ];

    const strip = buildTrailingWeekStrip(entries, '2026-12-10');
    expect(strip).toHaveLength(7);
    expect(strip[4].status).toBe('done'); // Dec 08
    expect(strip[5].status).toBe('missed'); // Dec 09
    expect(strip[6].status).toBe('pending'); // Dec 10 (today)
    expect(strip[6].isToday).toBe(true);
  });
});
