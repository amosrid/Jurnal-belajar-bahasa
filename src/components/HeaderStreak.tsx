import type { ReactNode } from 'react';
import { Check, Flame, LogOut, Settings, X } from 'lucide-react';
import type { StreakSummary, WeekDayStatus } from '../types/journal';

interface HeaderStreakProps {
  streak: StreakSummary;
  weekStrip: WeekDayStatus[];
  isDemoMode: boolean;
  shelfPet?: ReactNode;
  onOpenSettings: () => void;
  onSignOut: () => void;
}

export function HeaderStreak({
  streak,
  weekStrip,
  isDemoMode,
  shelfPet,
  onOpenSettings,
  onSignOut,
}: HeaderStreakProps) {
  const remainingToday = Math.max(0, streak.daily_target - streak.today_vocab_total);
  const isLit = streak.completed_today && streak.current_streak > 0;
  const isAtRisk = !streak.completed_today && streak.current_streak > 0;

  const dayWord = streak.current_streak === 1 ? 'Day' : 'Days';
  const statusHeadline = `${streak.current_streak}-${dayWord} Streak`;
  let statusHint = `All languages combined: ${streak.today_vocab_total}/${streak.daily_target} vocab today. Log vocab to ignite your streak.`;

  if (isLit) {
    statusHint = `All languages combined: ${streak.today_vocab_total}/${streak.daily_target} vocab today. Flame is lit!`;
  } else if (isAtRisk) {
    statusHint = `Streak at risk! All languages combined: ${streak.today_vocab_total}/${streak.daily_target} today — add ${remainingToday} more to keep it alive.`;
  } else if (streak.today_vocab_total > 0) {
    statusHint = `All languages combined: ${streak.today_vocab_total}/${streak.daily_target} vocab today — ${remainingToday} more to start your streak.`;
  }

  return (
    <header className="app-header">
      <div className="header-top">
        <div>
          <h1 className="brand-title">Language Learning Journal</h1>
          <p className="brand-subtitle">
            Daily goal: {streak.daily_target} vocab (all languages combined){isDemoMode ? ' • Local Mode' : ''}
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={onOpenSettings}
            title="Open settings"
          >
            <Settings size={15} />
            Settings
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={onSignOut}
            title={isDemoMode ? 'Exit Local Mode' : 'Sign out'}
            aria-label={isDemoMode ? 'Exit Local Mode' : 'Sign out'}
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>

      <section
        className={`streak-banner ${isLit ? 'is-active' : isAtRisk ? 'is-at-risk' : ''} ${shelfPet ? 'has-shelf-pet' : ''}`}
        aria-label="Learning streak status"
      >
        {shelfPet}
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
            <span className="streak-best-label">Best Streak</span>
            <span className="streak-best-val">
              {streak.longest_streak} {streak.longest_streak === 1 ? 'day' : 'days'}
            </span>
          </div>
        </div>

        <div className="week-strip" aria-label="Last 7 days">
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
