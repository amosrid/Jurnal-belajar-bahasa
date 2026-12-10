import { useCallback, useEffect, useState } from 'react';
import { computeLocalStreak } from '../lib/date';
import { loadLocalState, saveLocalState } from '../lib/localStore';
import { supabase } from '../lib/supabase';
import type { JournalEntry, Profile, StreakSummary } from '../types/journal';

export function useStreak(
  userId: string | null,
  isDemoMode: boolean,
  localToday: string,
  entries: JournalEntry[]
) {
  const [dailyTarget, setDailyTarget] = useState<number>(5);
  const [streak, setStreak] = useState<StreakSummary>({
    current_streak: 0,
    longest_streak: 0,
    last_completed_date: null,
    completed_today: false,
    today_vocab_total: 0,
    daily_target: 5,
  });
  const [loading, setLoading] = useState<boolean>(true);

  const syncStreak = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    if (isDemoMode || !supabase) {
      const state = loadLocalState();
      const target = state.profile.daily_vocab_target || 5;
      const computed = computeLocalStreak(state.entries, localToday, target);
      state.profile.current_streak = computed.current_streak;
      state.profile.longest_streak = computed.longest_streak;
      state.profile.last_completed_date = computed.last_completed_date;
      saveLocalState(state);
      setDailyTarget(target);
      setStreak(computed);
      setLoading(false);
      return;
    }

    // Load profile target
    const { data: profileData } = await supabase
      .from('profiles')
      .select('daily_vocab_target, current_streak, longest_streak, last_completed_date')
      .eq('id', userId)
      .maybeSingle();

    let target = (profileData as Profile | null)?.daily_vocab_target ?? 5;
    if (!profileData) {
      await supabase.from('profiles').upsert({ id: userId, daily_vocab_target: 5 });
      target = 5;
    }
    setDailyTarget(target);

    // Call PostgreSQL RPC for authoritative local-date streak calculation
    const { data: rpcData, error: rpcError } = await supabase.rpc('recalculate_user_streak', {
      p_local_today: localToday,
    });

    const todayVocabTotal = entries
      .filter((e) => e.entry_date === localToday)
      .reduce((acc, e) => acc + e.vocab_count, 0);

    if (!rpcError && rpcData) {
      const res = rpcData as {
        current_streak: number;
        longest_streak: number;
        last_completed_date: string | null;
        completed_today: boolean;
      };
      setStreak({
        current_streak: res.current_streak ?? 0,
        longest_streak: res.longest_streak ?? 0,
        last_completed_date: res.last_completed_date ?? null,
        completed_today: Boolean(res.completed_today),
        today_vocab_total: todayVocabTotal,
        daily_target: target,
      });
    } else {
      setStreak(computeLocalStreak(entries, localToday, target));
    }

    setLoading(false);
  }, [userId, isDemoMode, localToday, entries]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void syncStreak();
    });
    return () => {
      active = false;
    };
  }, [syncStreak]);

  const updateDailyTarget = useCallback(
    async (newTarget: number) => {
      if (!userId) return;
      const clamped = Math.max(1, Math.min(200, Math.round(newTarget)));

      if (isDemoMode || !supabase) {
        const state = loadLocalState();
        state.profile.daily_vocab_target = clamped;
        state.entries = state.entries.map((e) =>
          e.entry_date === localToday ? { ...e, target_snapshot: clamped } : e
        );
        saveLocalState(state);
        setDailyTarget(clamped);
        const computed = computeLocalStreak(state.entries, localToday, clamped);
        setStreak(computed);
        return;
      }

      await supabase
        .from('profiles')
        .update({ daily_vocab_target: clamped })
        .eq('id', userId);

      // Update target_snapshot only for today's entries; past entries keep their historical snapshot
      await supabase
        .from('journal_entries')
        .update({ target_snapshot: clamped })
        .eq('user_id', userId)
        .eq('entry_date', localToday);

      setDailyTarget(clamped);
    },
    [userId, isDemoMode, localToday]
  );

  return {
    dailyTarget,
    streak,
    loading,
    syncStreak,
    updateDailyTarget,
  };
}
