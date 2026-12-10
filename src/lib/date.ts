import type { JournalEntry, StreakSummary, WeekDayStatus } from '../types/journal';

/**
 * Returns today's date in YYYY-MM-DD format in the user's local timezone.
 */
export function getLocalToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Shifts a YYYY-MM-DD date string by deltaDays without UTC drift.
 */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats YYYY-MM-DD in readable Indonesian date format.
 */
export function formatIndonesianDate(isoDate: string, localToday = getLocalToday()): string {
  if (isoDate === localToday) return 'Hari Ini';
  if (isoDate === shiftIsoDate(localToday, -1)) return 'Kemarin';

  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

/**
 * Computes streak metrics from journal entries using the same rules as the Supabase RPC:
 * A date is completed when sum(vocab_count) >= max(target_snapshot) across all languages that day.
 */
export function computeLocalStreak(
  entries: Pick<JournalEntry, 'entry_date' | 'vocab_count' | 'target_snapshot'>[],
  localToday: string,
  dailyTarget: number
): StreakSummary {
  const byDate = new Map<string, { vocab: number; target: number }>();

  for (const entry of entries) {
    if (entry.entry_date > localToday) continue;
    const prev = byDate.get(entry.entry_date) ?? { vocab: 0, target: entry.target_snapshot };
    byDate.set(entry.entry_date, {
      vocab: prev.vocab + entry.vocab_count,
      target: Math.max(prev.target, entry.target_snapshot),
    });
  }

  const completedDates = new Set<string>();
  const sortedDates: string[] = [];

  for (const [date, stats] of byDate.entries()) {
    if (stats.vocab >= stats.target) {
      completedDates.add(date);
      sortedDates.push(date);
    }
  }
  sortedDates.sort();

  const lastCompleted = sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : null;
  const completedToday = completedDates.has(localToday);
  const yesterday = shiftIsoDate(localToday, -1);

  let currentStreak = 0;
  let cursor = completedToday
    ? localToday
    : completedDates.has(yesterday)
      ? yesterday
      : null;

  while (cursor && completedDates.has(cursor)) {
    currentStreak += 1;
    cursor = shiftIsoDate(cursor, -1);
  }

  let longestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;
  for (const d of sortedDates) {
    if (prevDate && shiftIsoDate(prevDate, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = d;
  }

  const todayStats = byDate.get(localToday);

  return {
    current_streak: currentStreak,
    longest_streak: longestStreak,
    last_completed_date: lastCompleted,
    completed_today: completedToday,
    today_vocab_total: todayStats?.vocab ?? 0,
    daily_target: dailyTarget,
  };
}

const SHORT_DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/**
 * Builds a 7-day trailing strip ending on localToday.
 */
export function buildTrailingWeekStrip(
  entries: Pick<JournalEntry, 'entry_date' | 'vocab_count' | 'target_snapshot'>[],
  localToday: string
): WeekDayStatus[] {
  const byDate = new Map<string, { vocab: number; target: number }>();
  for (const e of entries) {
    const prev = byDate.get(e.entry_date) ?? { vocab: 0, target: e.target_snapshot };
    byDate.set(e.entry_date, {
      vocab: prev.vocab + e.vocab_count,
      target: Math.max(prev.target, e.target_snapshot),
    });
  }

  const result: WeekDayStatus[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const date = shiftIsoDate(localToday, offset);
    const [y, m, d] = date.split('-').map(Number);
    const dayIdx = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const stats = byDate.get(date);
    const isToday = date === localToday;

    let status: WeekDayStatus['status'] = 'empty';
    if (stats) {
      if (stats.vocab >= stats.target) {
        status = 'done';
      } else if (isToday) {
        status = 'pending';
      } else {
        status = 'missed';
      }
    } else if (isToday) {
      status = 'pending';
    }

    result.push({
      date,
      shortLabel: SHORT_DAY_LABELS[dayIdx],
      isToday,
      status,
    });
  }

  return result;
}
