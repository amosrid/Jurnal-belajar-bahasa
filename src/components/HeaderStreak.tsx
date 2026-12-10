import { Check, Flame, LogOut, Settings, X } from 'lucide-react';
import type { StreakSummary, WeekDayStatus } from '../types/journal';

interface HeaderStreakProps {
  streak: StreakSummary;
  weekStrip: WeekDayStatus[];
  isDemoMode: boolean;
  onOpenSettings: () => void;
  onSignOut: () => void;
}

export function HeaderStreak({
  streak,
  weekStrip,
  isDemoMode,
  onOpenSettings,
  onSignOut,
}: HeaderStreakProps) {
  const remainingToday = Math.max(0, streak.daily_target - streak.today_vocab_total);
  const isLit = streak.completed_today && streak.current_streak > 0;
  const isAtRisk = !streak.completed_today && streak.current_streak > 0;

  let statusHeadline = `${streak.current_streak} Hari Berturut-turut`;
  let statusHint = 'Mulai catat vocab hari ini untuk menyalakan api.';

  if (isLit) {
    statusHint = `Target hari ini tercapai (${streak.today_vocab_total}/${streak.daily_target} vocab). Api aman!`;
  } else if (isAtRisk) {
    statusHint = `Api hampir padam! Tambah ${remainingToday} vocab lagi hari ini agar streak tetap hidup.`;
  } else if (streak.today_vocab_total > 0) {
    statusHint = `Tambah ${remainingToday} vocab lagi hari ini untuk menyalakan api pertamamu.`;
  }

  return (
    <header className="app-header">
      <div className="header-top">
        <div>
          <h1 className="brand-title">Jurnal Belajar Bahasa</h1>
          <p className="brand-subtitle">
            Target harian: {streak.daily_target} vocab{isDemoMode ? ' • Mode Lokal' : ''}
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={onOpenSettings}
            title="Atur target vocab harian"
          >
            <Settings size={15} />
            Target
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={onSignOut}
            title={isDemoMode ? 'Keluar dari Mode Lokal' : 'Keluar akun'}
            aria-label={isDemoMode ? 'Keluar dari Mode Lokal' : 'Keluar akun'}
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>

      <section
        className={`streak-banner ${isLit ? 'is-active' : isAtRisk ? 'is-at-risk' : ''}`}
        aria-label="Status api streak belajar"
      >
        <div className="streak-main">
          <div className="streak-left">
            <div className={`flame-badge ${isLit ? 'lit' : isAtRisk ? 'risk' : ''}`}>
              <Flame size={22} fill={isLit ? 'currentColor' : 'none'} />
            </div>
            <div>
              <p className="streak-count">{statusHeadline}</p>
              <p className="streak-hint">{statusHint}</p>
            </div>
          </div>

          <div className="streak-best">
            <span className="streak-best-label">Rekor Terbaik</span>
            <span className="streak-best-val">{streak.longest_streak} hari</span>
          </div>
        </div>

        <div className="week-strip" aria-label="Riwayat 7 hari terakhir">
          {weekStrip.map((day) => (
            <div
              key={day.date}
              className={`week-day ${day.isToday ? 'is-today' : ''}`}
              title={`${day.date}`}
            >
              <span className="week-day-label">{day.shortLabel}</span>
              <span
                className={`week-dot ${
                  day.status === 'done'
                    ? 'done'
                    : day.status === 'missed'
                      ? 'missed'
                      : day.status === 'pending'
                        ? 'today-pending'
                        : ''
                }`}
              >
                {day.status === 'done' ? (
                  <Check size={13} strokeWidth={3} />
                ) : day.status === 'missed' ? (
                  <X size={12} strokeWidth={2.5} />
                ) : (
                  '·'
                )}
              </span>
            </div>
          ))}
        </div>
      </section>
    </header>
  );
}
